// Wreckyard physics: verlet point masses, distance constraints and static segments.
// A part (beam, plank, ball, wheel, rope) is a small set of particles tied by constraints;
// the renderer draws each part from its particles, so anything the player builds is one
// connected body that bends, sags and breaks like the real thing.
import { WORLD_WIDTH, WORLD_HEIGHT, GROUND_Y, GRAVITY, DT, SUBSTEPS, CONSTRAINT_ITERATIONS, DAMPING } from './config.js';

let nextParticleId = 1;
let nextConstraintId = 1;

export function makeParticle(x, y, radius, options = {}) {
  return {
    id: nextParticleId++,
    x, y, px: x, py: y,
    r: radius,
    invMass: options.pinned ? 0 : 1 / (options.mass ?? 1),
    pinned: !!options.pinned,
    friction: options.friction ?? 0.4,
    bounce: options.bounce ?? 0.25,
    kind: options.kind ?? 'point',
    material: options.material ?? 'wood',
    spin: 0,
  };
}

export function makeConstraint(a, b, options = {}) {
  const rest = options.rest ?? Math.hypot(b.x - a.x, b.y - a.y);
  return {
    id: nextConstraintId++,
    a, b, rest,
    stiffness: options.stiffness ?? 1,
    kind: options.kind ?? 'beam',
    // A rope only pulls when taut; a beam pushes and pulls. `slack` marks rope links.
    slack: !!options.slack,
    // Strain past this snaps the link (0.22 = 22% stretch). Infinity never snaps.
    breakAt: options.breakAt ?? 0.22,
    broken: false,
    strain: 0,
  };
}

export class World {
  constructor() {
    this.particles = [];
    this.constraints = [];
    // Static segments the particles collide with: {x1,y1,x2,y2, oneWay}
    this.segments = [];
    // Parts are the player's buildable objects, for drawing and removal.
    this.parts = [];
    // Transient visual effects: {kind,x,y,vx,vy,life,maxLife,size,color}
    this.effects = [];
    this.shake = 0;
    this.time = 0;
    // Impact events the audio layer reads each frame: {power, x, y}
    this.impacts = [];
    this.brokenThisStep = [];
    this.brokenCount = 0;
  }

  addParticle(p) {
    this.particles.push(p);
    return p;
  }

  addConstraint(c) {
    this.constraints.push(c);
    return c;
  }

  addSegment(x1, y1, x2, y2, options = {}) {
    const seg = { x1, y1, x2, y2, oneWay: !!options.oneWay, kind: options.kind ?? 'ground' };
    this.segments.push(seg);
    return seg;
  }

  addPart(part) {
    part.id = this.parts.length + 1;
    this.parts.push(part);
    return part;
  }

  removePart(part) {
    const kill = new Set(part.particles.map((p) => p.id));
    this.particles = this.particles.filter((p) => !kill.has(p.id));
    this.constraints = this.constraints.filter((c) => !kill.has(c.a.id) && !kill.has(c.b.id));
    this.parts = this.parts.filter((p) => p !== part);
  }

  clearParts() {
    // Keep pinned world anchors (particles with no part) and drop every built part.
    const keep = new Set();
    for (const part of this.parts) for (const p of part.particles) keep.add(p.id);
    this.particles = this.particles.filter((p) => !keep.has(p.id));
    this.constraints = this.constraints.filter((c) => !keep.has(c.a.id) && !keep.has(c.b.id));
    this.parts = [];
  }

  particleAt(x, y, radius) {
    let best = null;
    let bestDist = radius;
    for (const p of this.particles) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestDist + p.r) {
        best = p;
        bestDist = d;
      }
    }
    return best;
  }

  partAt(x, y) {
    let best = null;
    let bestDist = Infinity;
    for (const part of this.parts) {
      for (const p of part.particles) {
        const d = Math.hypot(p.x - x, p.y - y) - p.r;
        if (d < bestDist) {
          bestDist = d;
          best = part;
        }
      }
      // A beam's middle counts too, not just its joints.
      if (part.kind === 'beam' || part.kind === 'plank') {
        const [a, b] = part.particles;
        const d = distanceToSegment(x, y, a.x, a.y, b.x, b.y);
        if (d < bestDist) {
          bestDist = d;
          best = part;
        }
      }
    }
    return bestDist < 26 ? best : null;
  }

  // Radial blast: shove particles, snap weak links, kick dust and shake the camera.
  explode(x, y, radius = 190, power = 2600) {
    this.shake = Math.max(this.shake, 14);
    this.effects.push({ kind: 'flash', x, y, life: 0.22, maxLife: 0.22, size: radius });
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 120 + Math.random() * 420;
      this.effects.push({
        kind: 'dust', x, y,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 120,
        life: 0.5 + Math.random() * 0.5, maxLife: 1,
        size: 3 + Math.random() * 6, color: i % 3 === 0 ? '#ffb347' : '#8a6b46',
      });
    }
    for (const p of this.particles) {
      if (p.pinned) continue;
      const dx = p.x - x;
      const dy = p.y - y;
      const d = Math.hypot(dx, dy);
      if (d < radius && d > 1) {
        const fall = 1 - d / radius;
        const push = power * fall;
        p.px -= (dx / d) * push * DT;
        p.py -= (dy / d) * push * DT - push * DT * 0.35;
      }
    }
    for (const c of this.constraints) {
      if (c.broken) continue;
      const mx = (c.a.x + c.b.x) / 2;
      const my = (c.a.y + c.b.y) / 2;
      if (Math.hypot(mx - x, my - y) < radius * 0.7) this.breakConstraint(c, true);
    }
  }

  breakConstraint(c, silent = false) {
    if (c.broken) return;
    c.broken = true;
    this.brokenThisStep.push(c);
    if (!silent) {
      const mx = (c.a.x + c.b.x) / 2;
      const my = (c.a.y + c.b.y) / 2;
      this.effects.push({ kind: 'dust', x: mx, y: my, vx: 0, vy: -30, life: 0.4, maxLife: 0.4, size: 5, color: '#d29a5b' });
    }
  }

  step() {
    this.impacts = [];
    const h = DT / SUBSTEPS;
    for (let s = 0; s < SUBSTEPS; s++) {
      this.integrate(h);
      for (let i = 0; i < CONSTRAINT_ITERATIONS; i++) this.solveConstraints();
      this.collide();
    }
    this.time += DT;
    this.updateEffects(DT);
    if (this.shake > 0) this.shake = Math.max(0, this.shake - DT * 30);
    // Prune broken links so the arrays stay short.
    if (this.brokenThisStep.length > 0) {
      this.brokenCount = this.brokenThisStep.length;
      this.constraints = this.constraints.filter((c) => !c.broken);
      this.brokenThisStep = [];
    } else {
      this.brokenCount = 0;
    }
  }

  integrate(h) {
    const gx = 0;
    const gy = GRAVITY;
    for (const p of this.particles) {
      if (p.pinned) continue;
      const vx = (p.x - p.px) * DAMPING;
      const vy = (p.y - p.py) * DAMPING;
      const nx = p.x + vx + gx * h * h;
      const ny = p.y + vy + gy * h * h;
      p.px = p.x;
      p.py = p.y;
      p.x = nx;
      p.y = ny;
      // A wheel's spin follows how fast it rolls along the ground.
      if (p.kind === 'wheel') p.spin += vx / Math.max(p.r, 1);
    }
  }

  solveConstraints() {
    for (const c of this.constraints) {
      if (c.broken) continue;
      const dx = c.b.x - c.a.x;
      const dy = c.b.y - c.a.y;
      const dist = Math.hypot(dx, dy);
      if (dist === 0) continue;
      // A slack rope only corrects when stretched past its rest length.
      if (c.slack && dist <= c.rest) {
        c.strain = 0;
        continue;
      }
      const strain = (dist - c.rest) / c.rest;
      c.strain = strain;
      if (c.breakAt !== Infinity && Math.abs(strain) > c.breakAt) {
        this.breakConstraint(c);
        continue;
      }
      const diff = (dist - c.rest) / dist;
      const w1 = c.a.invMass;
      const w2 = c.b.invMass;
      const sum = w1 + w2;
      if (sum === 0) continue;
      const k = c.stiffness;
      const ox = dx * diff * k;
      const oy = dy * diff * k;
      c.a.x += ox * (w1 / sum);
      c.a.y += oy * (w1 / sum);
      c.b.x -= ox * (w2 / sum);
      c.b.y -= oy * (w2 / sum);
    }
  }

  collide() {
    // Walls, ceiling and floor.
    for (const p of this.particles) {
      if (p.pinned) continue;
      if (p.x - p.r < 0) { p.x = p.r; p.px = p.x + (p.x - p.px) * -0.3; }
      if (p.x + p.r > WORLD_WIDTH) { p.x = WORLD_WIDTH - p.r; p.px = p.x + (p.x - p.px) * -0.3; }
      if (p.y - p.r < 0) { p.y = p.r; p.py = p.y + (p.y - p.py) * -0.3; }
      if (p.y + p.r > WORLD_HEIGHT) {
        const impact = Math.abs(p.y - p.py);
        if (impact > 6) this.registerImpact(p.x, WORLD_HEIGHT, impact);
        p.y = WORLD_HEIGHT - p.r;
        p.py = p.y + (p.y - p.py) * -p.bounce;
        p.px = p.x - (p.x - p.px) * (1 - p.friction);
      }
    }
    // Static segments (ground slabs, platforms, ramps).
    for (const p of this.particles) {
      if (p.pinned) continue;
      for (const s of this.segments) {
        const { cx, cy } = closestOnSegment(p.x, p.y, s.x1, s.y1, s.x2, s.y2);
        let dx = p.x - cx;
        let dy = p.y - cy;
        let d = Math.hypot(dx, dy);
        let nx;
        let ny;
        if (d < 0.001) {
          // Dead centre on the segment: pick the segment's normal on the side the
          // particle came from, so it is pushed out instead of teleporting nowhere.
          const len = Math.hypot(s.x2 - s.x1, s.y2 - s.y1) || 1;
          nx = -(s.y2 - s.y1) / len;
          ny = (s.x2 - s.x1) / len;
          if ((p.px - cx) * nx + (p.py - cy) * ny < 0) {
            nx = -nx;
            ny = -ny;
          }
          d = 0;
        } else {
          nx = dx / d;
          ny = dy / d;
        }
        if (d < p.r) {
          const impact = Math.abs((p.y - p.py) * ny + (p.x - p.px) * nx);
          if (impact > 7) this.registerImpact(p.x, p.y, impact);
          p.x = cx + nx * p.r;
          p.y = cy + ny * p.r;
          // Kill the velocity component into the surface, keep the slide.
          const vx = p.x - p.px;
          const vy = p.y - p.py;
          const vn = vx * nx + vy * ny;
          if (vn < 0) {
            p.px = p.x - (vx - vn * nx * (1 + p.bounce)) * (1 - p.friction * 0.5);
            p.py = p.y - (vy - vn * ny * (1 + p.bounce));
          }
        }
      }
    }
    // Circle against circle.
    const ps = this.particles;
    for (let i = 0; i < ps.length; i++) {
      for (let j = i + 1; j < ps.length; j++) {
        const a = ps[i];
        const b = ps[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const min = a.r + b.r;
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min || d2 === 0) continue;
        const d = Math.sqrt(d2);
        const nx = dx / d;
        const ny = dy / d;
        const overlap = min - d;
        const w1 = a.invMass;
        const w2 = b.invMass;
        const sum = w1 + w2;
        if (sum === 0) continue;
        a.x -= nx * overlap * (w1 / sum);
        a.y -= ny * overlap * (w1 / sum);
        b.x += nx * overlap * (w2 / sum);
        b.y += ny * overlap * (w2 / sum);
      }
    }
  }

  registerImpact(x, y, power) {
    if (this.impacts.length < 8) this.impacts.push({ x, y, power });
    if (power > 9 && this.effects.length < 120) {
      this.effects.push({
        kind: 'dust', x, y: y + 4,
        vx: (Math.random() - 0.5) * 90, vy: -40 - Math.random() * 60,
        life: 0.45, maxLife: 0.45, size: 3 + power * 0.25, color: '#cbb98f',
      });
    }
  }

  updateEffects(dt) {
    for (const e of this.effects) {
      e.life -= dt;
      if (e.kind === 'dust') {
        e.x += (e.vx ?? 0) * dt;
        e.y += (e.vy ?? 0) * dt;
        e.vy = (e.vy ?? 0) + 300 * dt;
      }
    }
    this.effects = this.effects.filter((e) => e.life > 0);
  }
}

export function closestOnSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((px - x1) * dx + (py - y1) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return { cx: x1 + dx * t, cy: y1 + dy * t, t };
}

export function distanceToSegment(px, py, x1, y1, x2, y2) {
  const { cx, cy } = closestOnSegment(px, py, x1, y1, x2, y2);
  return Math.hypot(px - cx, py - cy);
}
