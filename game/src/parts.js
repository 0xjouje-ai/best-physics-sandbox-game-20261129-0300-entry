// Part factories: every buildable object is particles + constraints in the world.
// Joints snap: a new beam's end reuses a nearby particle so structures connect.
import { makeParticle, makeConstraint } from './physics.js';

const SNAP_RADIUS = 20;

/** Find an existing joint near (x, y), or null when nothing is close enough to join. */
export function findJoint(world, x, y, radius = SNAP_RADIUS) {
  let best = null;
  let bestDist = radius;
  for (const p of world.particles) {
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestDist) {
      best = p;
      bestDist = d;
    }
  }
  return best;
}

function jointOrNew(world, x, y, radius = 6, snap = SNAP_RADIUS) {
  return findJoint(world, x, y, snap) ?? world.addParticle(makeParticle(x, y, radius, { kind: 'joint', mass: 1.2 }));
}

export function addBeam(world, x1, y1, x2, y2, material = 'wood') {
  const a = jointOrNew(world, x1, y1);
  const b = jointOrNew(world, x2, y2);
  if (a === b) return null;
  const c = world.addConstraint(makeConstraint(a, b, { kind: 'beam', stiffness: 1, breakAt: 0.16 }));
  const part = { kind: 'beam', material, particles: [a, b], constraints: [c], cost: 3 };
  return world.addPart(part);
}

export function addPlank(world, x1, y1, x2, y2) {
  const a = jointOrNew(world, x1, y1);
  const b = jointOrNew(world, x2, y2);
  if (a === b) return null;
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  // The middle joint snaps to a nearby one (a stacked crate's middle) so stacked
  // planks share it instead of overlapping and shoving each other apart.
  const m = jointOrNew(world, mx, my, 5, 8);
  const c1 = world.addConstraint(makeConstraint(a, m, { kind: 'plank', stiffness: 1, breakAt: 0.14 }));
  const c2 = world.addConstraint(makeConstraint(m, b, { kind: 'plank', stiffness: 1, breakAt: 0.14 }));
  const c3 = world.addConstraint(makeConstraint(a, b, { kind: 'plank', stiffness: 1, breakAt: 0.2 }));
  const part = { kind: 'plank', material: 'wood', particles: [a, m, b], constraints: [c1, c2, c3], cost: 4 };
  return world.addPart(part);
}

export function addBall(world, x, y, radius = 17) {
  const p = world.addParticle(makeParticle(x, y, radius, {
    kind: 'ball', mass: 1.6, bounce: 0.55, friction: 0.25, material: 'rubber',
  }));
  const part = { kind: 'ball', material: 'rubber', particles: [p], constraints: [], cost: 2 };
  return world.addPart(part);
}

export function addWheel(world, x, y, radius = 24) {
  const p = world.addParticle(makeParticle(x, y, radius, {
    kind: 'wheel', mass: 2.2, bounce: 0.2, friction: 0.15, material: 'metal',
  }));
  const part = { kind: 'wheel', material: 'metal', particles: [p], constraints: [], cost: 4 };
  return world.addPart(part);
}

export function addRope(world, x1, y1, x2, y2) {
  const a = jointOrNew(world, x1, y1, 5);
  const b = jointOrNew(world, x2, y2, 5);
  if (a === b) return null;
  const dist = Math.hypot(b.x - a.x, b.y - a.y);
  const links = Math.max(2, Math.min(9, Math.round(dist / 34)));
  const particles = [a];
  const constraints = [];
  let prev = a;
  for (let i = 1; i < links; i++) {
    const t = i / links;
    const p = world.addParticle(makeParticle(
      a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t,
      4, { kind: 'rope', mass: 0.25, material: 'rope' },
    ));
    particles.push(p);
    constraints.push(world.addConstraint(makeConstraint(prev, p, {
      kind: 'rope', slack: true, stiffness: 1, breakAt: 0.35,
    })));
    prev = p;
  }
  constraints.push(world.addConstraint(makeConstraint(prev, b, {
    kind: 'rope', slack: true, stiffness: 1, breakAt: 0.35,
  })));
  particles.push(b);
  const part = { kind: 'rope', material: 'rope', particles, constraints, cost: 2 };
  return world.addPart(part);
}

/** Pin a joint in place (an anchor bolt into the sky). Returns the pinned particle. */
export function addAnchor(world, x, y) {
  const p = world.particleAt(x, y, 30);
  if (!p) return null;
  p.pinned = true;
  p.invMass = 0;
  p.px = p.x;
  p.py = p.y;
  const part = { kind: 'anchor', material: 'metal', particles: [p], constraints: [], cost: 1, anchorOf: p };
  return world.addPart(part);
}

/** Build a small cart: two wheels joined by a beam chassis, with a ball rider on top. */
export function addCart(world, x, y) {
  const w1 = addWheel(world, x - 26, y, 22);
  const w2 = addWheel(world, x + 26, y, 22);
  const a = w1.particles[0];
  const b = w2.particles[0];
  const c = world.addConstraint(makeConstraint(a, b, { kind: 'beam', stiffness: 1, breakAt: 0.6 }));
  const chassis = { kind: 'beam', material: 'metal', particles: [a, b], constraints: [c], cost: 0 };
  world.addPart(chassis);
  const rider = addBall(world, x, y - 34, 15);
  return { wheels: [w1, w2], chassis, rider };
}

/** Turn a rope's end joint into a heavy ball that hangs from it (wrecker, crane load). */
export function attachBallToRopeEnd(world, rope, radius, kind = 'ball', material = 'metal') {
  const end = rope.particles[rope.particles.length - 1];
  end.r = radius;
  end.kind = kind;
  end.material = material;
  end.invMass = 1 / 3;
  end.bounce = 0.2;
  const part = { kind, material, particles: [end], constraints: [], cost: 0 };
  return world.addPart(part);
}

/** Pin a rope's top joint to the world (tied to a crane arm), so it hangs instead of sinking. */
export function pinRopeTop(rope) {
  const top = rope.particles[0];
  top.pinned = true;
  top.invMass = 0;
  top.px = top.x;
  top.py = top.y;
}

/**
 * Lay a rope out straight from its (pinned) top joint to a new end point and give the
 * whole rope a uniform velocity — a pulled-back pendulum release, with no link stretched.
 */
export function repositionRope(world, rope, endX, endY, vx = 0, vy = 0) {
  const top = rope.particles[0];
  const n = rope.particles.length;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const p = rope.particles[i];
    p.x = top.x + (endX - top.x) * t;
    p.y = top.y + (endY - top.y) * t;
    p.px = p.x - vx;
    p.py = p.y - vy;
  }
}

/** A stack of crates (planks) forming a tower, topped with a gold crown block. */
export function addCrateTower(world, baseX, groundY, levels) {
  const crates = [];
  let prevTop = null;
  for (let level = 0; level < levels; level++) {
    const y = groundY - 14 - level * 34;
    const bottom = addPlank(world, baseX - 34, y, baseX + 34, y);
    const top = addPlank(world, baseX - 34, y - 30, baseX + 34, y - 30);
    // Crate sides: vertical links between the two planks' ends.
    for (const [a, b] of [[bottom.particles[0], top.particles[0]], [bottom.particles[2], top.particles[2]]]) {
      const c = world.addConstraint(makeConstraint(a, b, { kind: 'beam', stiffness: 1, breakAt: 0.2 }));
      world.addPart({ kind: 'beam', material: 'wood', particles: [a, b], constraints: [c], cost: 0 });
    }
    // Diagonal brace: without it a pin-jointed rectangle is a mechanism that racks
    // sideways and pancakes under its own weight; the brace makes the crate rigid.
    const diag = world.addConstraint(makeConstraint(bottom.particles[0], top.particles[2], { kind: 'beam', stiffness: 1, breakAt: 0.2 }));
    world.addPart({ kind: 'beam', material: 'wood', particles: [bottom.particles[0], top.particles[2]], constraints: [diag], cost: 0 });
    // Tie this level to the one below at the middle, so the tower stands as one frame.
    if (prevTop && prevTop.particles[1] !== bottom.particles[1]) {
      const c = world.addConstraint(makeConstraint(prevTop.particles[1], bottom.particles[1], { kind: 'beam', stiffness: 1, breakAt: 0.2 }));
      world.addPart({ kind: 'beam', material: 'wood', particles: [prevTop.particles[1], bottom.particles[1]], constraints: [c], cost: 0 });
    }
    prevTop = top;
    crates.push(bottom, top);
  }
  const crownY = groundY - 14 - levels * 34 - 22;
  const crown = addBall(world, baseX, crownY, 20);
  crown.kind = 'crown';
  crown.material = 'crown';
  return { crates, crown };
}
