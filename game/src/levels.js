// Challenge setups and win checks. Each setup clears the world, lays the static ground
// and places the challenge's props; `checkWin` reads the world each frame.
import { WORLD_WIDTH, GROUND_Y } from './config.js';
import { addBall, addCart, addCrateTower, addPlank, addBeam, addRope, addWheel, attachBallToRopeEnd, pinRopeTop, repositionRope } from './parts.js';
import { makeRng, range } from './rng.js';

export function groundSegments(world, gaps = []) {
  // Ground slabs with optional gaps, plus a left and right wall base.
  let x = 0;
  const cuts = [...gaps].sort((a, b) => a[0] - b[0]);
  for (const [gx1, gx2] of cuts) {
    if (gx1 > x) world.addSegment(x, GROUND_Y, gx1, GROUND_Y);
    x = gx2;
  }
  if (x < WORLD_WIDTH) world.addSegment(x, GROUND_Y, WORLD_WIDTH, GROUND_Y);
}

export function setupChallenge(world, challengeId) {
  world.clearParts();
  world.segments = [];
  world.effects = [];
  world.time = 0;
  const refs = {};
  if (challengeId === 'bridge') {
    groundSegments(world, [[520, 780]]);
    // The cart ball waits on the left cliff; the flag stands on the right.
    refs.ball = addBall(world, 300, GROUND_Y - 60, 18);
    refs.ball.kind = 'cart';
    refs.flag = { x: 1080, y: GROUND_Y - 90, w: 70, h: 90 };
    refs.start = { x: 300, y: GROUND_Y - 60 };
  } else if (challengeId === 'topple') {
    groundSegments(world);
    // A crane arm on the left holds the wrecking ball on a rope. The post stands clear
    // of the ball's swing arc, so the ball never starts on top of the post segment.
    world.addSegment(620, GROUND_Y - 260, 880, GROUND_Y - 260, { kind: 'beam' });
    world.addSegment(620, GROUND_Y, 620, GROUND_Y - 260, { kind: 'beam' });
    const rope = addRope(world, 880, GROUND_Y - 260, 880, GROUND_Y - 60);
    if (rope) {
      pinRopeTop(rope);
      refs.rope = rope;
    }
    refs.wrecker = rope ? attachBallToRopeEnd(world, rope, 30, 'wrecker', 'metal') : null;
    refs.tower = addCrateTower(world, 1000, GROUND_Y, 4);
    refs.pedestal = { x: 1000, y: GROUND_Y - 14 - 4 * 34 - 40, r: 60 };
  } else if (challengeId === 'tower') {
    groundSegments(world);
    refs.star = { x: 640, y: 150, r: 34 };
    refs.base = { x: 640, y: GROUND_Y };
  } else {
    // Sandbox: open ground, a ramp on the left and a few starter props.
    groundSegments(world);
    world.addSegment(80, GROUND_Y, 320, GROUND_Y - 150, { kind: 'ramp' });
    refs.rampTop = { x: 320, y: GROUND_Y - 150 };
  }
  return refs;
}

export function checkWin(world, challengeId, refs) {
  if (challengeId === 'bridge' && refs.flag) {
    const ball = refs.ball?.particles[0];
    if (!ball) return false;
    return ball.x > refs.flag.x - refs.flag.w / 2 && ball.x < refs.flag.x + refs.flag.w / 2
      && ball.y > refs.flag.y - 20 && ball.y < GROUND_Y;
  }
  if (challengeId === 'topple' && refs.tower) {
    const crown = refs.tower.crown.particles[0];
    if (!crown) return false;
    // The crown wins when it has fallen off the pedestal and rests low.
    return crown.y > GROUND_Y - 70 && Math.abs(crown.x - 1000) > 90;
  }
  if (challengeId === 'tower' && refs.star) {
    for (const p of world.particles) {
      if (Math.hypot(p.x - refs.star.x, p.y - refs.star.y) < refs.star.r + p.r) return true;
    }
    return false;
  }
  return false;
}

/** A ready-made bridge scene for the cover screenshot: bridge built, cart mid-gap. */
export function buildBridgeScene(world) {
  const refs = setupChallenge(world, 'bridge');
  const rng = makeRng(7);
  // Triangulated bridge: two chords with diagonal braces across the gap.
  const y0 = GROUND_Y - 8;
  const points = [];
  for (let i = 0; i <= 6; i++) points.push([520 + i * (260 / 6), y0]);
  for (let i = 0; i < 6; i++) {
    addBeam(world, points[i][0], points[i][1], points[i + 1][0], points[i + 1][1]);
    addBeam(world, points[i][0], points[i][1], points[i + 1][0], points[i + 1][1] - 42);
  }
  for (let i = 0; i < 6; i++) addBeam(world, points[i][0], points[i][1] - 42, points[i + 1][0], points[i + 1][1] - 42);
  addBeam(world, 520, y0, 563, y0 - 42);
  addBeam(world, 780, y0, 737, y0 - 42);
  // Pin both ends to the cliffs.
  const left = world.particleAt(520, y0, 24);
  const right = world.particleAt(780, y0, 24);
  if (left) { left.pinned = true; left.invMass = 0; }
  if (right) { right.pinned = true; right.invMass = 0; }
  // Cart ball rolling across the deck (on top of it, not wedged between the chords).
  const ball = refs.ball.particles[0];
  ball.x = 640;
  ball.y = y0 - 20;
  ball.px = 636;
  ball.py = y0 - 20;
  // A ball dropping onto the left cliff, one resting beside the tower there.
  addBall(world, 250 + range(rng, -15, 15), GROUND_Y - 120, 15);
  addBall(world, 180, GROUND_Y - 19, 19);
  // A crate tower on the left cliff and one behind the flag fill the frame.
  addCrateTower(world, 340, GROUND_Y, 2);
  addCrateTower(world, 1180, GROUND_Y, 2);
  return refs;
}

/** Tower mid-collapse: the wrecking ball has just smashed the second level. */
export function buildCollapseScene(world) {
  const refs = setupChallenge(world, 'topple');
  // Pre-damage: snap two braces at the tower's base on the impact side, so the
  // ball's hit racks the frame and the tower topples instead of just shuddering.
  let broken = 0;
  for (const c of [...world.constraints]) {
    if (broken >= 2) break;
    const mx = (c.a.x + c.b.x) / 2;
    const my = (c.a.y + c.b.y) / 2;
    if (c.kind === 'beam' && mx >= 960 && mx <= 1010 && my > 590 && my < 630) {
      world.breakConstraint(c, true);
      broken++;
    }
  }
  // Pull the whole rope back and release it: a clean pendulum swing into the tower.
  if (refs.rope) repositionRope(world, refs.rope, 700, 400, 2, 0);
  return refs;
}

/** A wheeled cart mid-flight off the ramp, with a crane structure behind it. */
export function buildVehicleScene(world) {
  const refs = setupChallenge(world, 'sandbox');
  // A crane on the right: two legs, a jib, a rope with a hanging ball.
  addBeam(world, 950, GROUND_Y, 1010, GROUND_Y - 260);
  addBeam(world, 1080, GROUND_Y, 1010, GROUND_Y - 260);
  addBeam(world, 1010, GROUND_Y - 260, 1180, GROUND_Y - 300);
  addBeam(world, 950, GROUND_Y, 1080, GROUND_Y);
  const hang = addRope(world, 1160, GROUND_Y - 296, 1160, GROUND_Y - 180);
  if (hang) {
    pinRopeTop(hang);
    attachBallToRopeEnd(world, hang, 16, 'ball', 'rubber');
  }
  // The cart, rolling up the ramp with speed, about to launch off its top.
  // No rider: the bare two-wheel chassis reads clearly mid-flight.
  const cart = addCart(world, 170, GROUND_Y - 78);
  world.removePart(cart.rider);
  for (const p of cart.wheels[0].particles.concat(cart.wheels[1].particles)) {
    p.px = p.x - 6;
    p.py = p.y;
  }
  // A small plank stack on the left of the crane, mid-wobble.
  addPlank(world, 820, GROUND_Y - 10, 900, GROUND_Y - 10);
  addPlank(world, 820, GROUND_Y - 44, 900, GROUND_Y - 44);
  addBall(world, 860, GROUND_Y - 76, 14);
  return refs;
}

/** A half-built crane with the toolbar front and centre (toolbar is DOM, always visible). */
export function buildToolbarScene(world) {
  const refs = setupChallenge(world, 'sandbox');
  // A crane skeleton, one beam short of finished, plus scattered parts.
  addBeam(world, 420, GROUND_Y, 480, GROUND_Y - 280);
  addBeam(world, 560, GROUND_Y, 480, GROUND_Y - 280);
  addBeam(world, 480, GROUND_Y - 280, 700, GROUND_Y - 320);
  addBeam(world, 420, GROUND_Y, 560, GROUND_Y);
  addBeam(world, 480, GROUND_Y - 280, 480, GROUND_Y - 160);
  const hang = addRope(world, 680, GROUND_Y - 316, 680, GROUND_Y - 200);
  if (hang) {
    pinRopeTop(hang);
    attachBallToRopeEnd(world, hang, 16, 'ball', 'rubber');
  }
  addBall(world, 300, GROUND_Y - 120, 17);
  addWheel(world, 900, GROUND_Y - 24, 24);
  addWheel(world, 960, GROUND_Y - 24, 24);
  addPlank(world, 880, GROUND_Y - 60, 980, GROUND_Y - 60);
  return refs;
}
