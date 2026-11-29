// The physics engine: verlet particles joined by distance constraints, with
// circle collision against static segments, other particles and the walls.
// No DOM here, so the same step function runs in the browser and in a headless
// test. Bodies are built in world.js out of these primitives.
import { DAMPING, GRAVITY, ITERATIONS, SUBSTEPS, VIEW } from './config.js';

/** A point mass. px/py hold the previous position, so velocity is implicit. */
export function makeParticle(x, y, radius, mass, pinned) {
  return {
    x, y, px: x, py: y, r: radius,
    invM: pinned ? 0 : 1 / Math.max(mass, 0.001),
    pinned: Boolean(pinned),
    dead: false,
    group: -1,
    // Set by world.js when the particle belongs to a box body: box corners
    // never collide with each other, the boxes meet through their edges.
    isBox: false,
  };
}

/**
 * A distance constraint between two particles. stiff 1 is rigid, lower values
 * sag. breakStrain is the fractional stretch past rest length that snaps it;
 * Infinity never breaks.
 */
export function makeConstraint(a, b, rest, stiff, breakStrain) {
  return { a, b, rest, stiff, breakStrain, broken: false, group: -1 };
}

export function createPhysics() {
  return {
    particles: [],
    constraints: [],
    statics: [],
    // Transient segments rebuilt each step from box bodies, so crates have
    // solid tops and sides instead of only corner points.
    edgeStatics: [],
    effects: [],
    shake: 0,
    time: 0,
    brokenCount: 0,
  };
}

/** A static collision segment, with an optional friction value. */
export function addStatic(physics, x1, y1, x2, y2, friction) {
  physics.statics.push({ x1, y1, x2, y2, friction: friction ?? 0.25 });
}

export function addParticle(physics, particle) {
  physics.particles.push(particle);
  return physics.particles.length - 1;
}

export function addConstraint(physics, constraint) {
  physics.constraints.push(constraint);
  return physics.constraints.length - 1;
}

function integrate(physics, dt) {
  const accel = GRAVITY * dt * dt;
  for (const p of physics.particles) {
    if (p.pinned || p.dead || p.frozen) continue;
    const vx = (p.x - p.px) * DAMPING;
    const vy = (p.y - p.py) * DAMPING;
    p.px = p.x;
    p.py = p.y;
    p.x += vx;
    p.y += vy + accel;
  }
}

function satisfyConstraints(physics) {
  for (const c of physics.constraints) {
    if (c.broken) continue;
    const a = physics.particles[c.a];
    const b = physics.particles[c.b];
    if (!a || !b || a.dead || b.dead) continue;
    let dx = b.x - a.x;
    let dy = b.y - a.y;
    const dist = Math.hypot(dx, dy) || 0.0001;
    const strain = (dist - c.rest) / c.rest;
    if (c.breakStrain !== Infinity && Math.abs(strain) > c.breakStrain) {
      c.broken = true;
      physics.brokenCount += 1;
      spawnBreakDust(physics, (a.x + b.x) / 2, (a.y + b.y) / 2);
      continue;
    }
    const diff = (dist - c.rest) / dist;
    const w = a.invM + b.invM;
    if (w === 0) continue;
    const k = c.stiff * diff;
    const ax = (dx * k * a.invM) / w;
    const ay = (dy * k * a.invM) / w;
    const bx = (dx * k * b.invM) / w;
    const by = (dy * k * b.invM) / w;
    a.x += ax;
    a.y += ay;
    b.x -= bx;
    b.y -= by;
  }
}

function collideParticleStatic(physics, p) {
  collideSegments(p, physics.statics);
  for (const s of physics.edgeStatics) {
    // A box never collides with its own edges.
    if (p.group !== -1 && p.group === s.group) continue;
    collideSegments(p, [s]);
  }
}

function collideSegments(p, segments) {
  for (const s of segments) {
    const dx = s.x2 - s.x1;
    const dy = s.y2 - s.y1;
    const lenSq = dx * dx + dy * dy || 0.0001;
    let t = ((p.x - s.x1) * dx + (p.y - s.y1) * dy) / lenSq;
    t = Math.max(0, Math.min(1, t));
    const cx = s.x1 + dx * t;
    const cy = s.y1 + dy * t;
    let nx = p.x - cx;
    let ny = p.y - cy;
    const dist = Math.hypot(nx, ny);
    if (dist >= p.r || dist === 0) continue;
    nx /= dist;
    ny /= dist;
    // A segment is thin: a particle resting on it sits a hair below the line
    // after gravity, so the raw normal would shove it through. Push it back
    // to the side it was on before this substep: the previous position is
    // the side it came from, and unlike velocity it is not polluted by the
    // constraint solver's corrections.
    const segLen = Math.hypot(dx, dy) || 0.0001;
    const sideNow = ((p.x - s.x1) * dy - (p.y - s.y1) * dx) / segLen;
    const sidePrev = ((p.px - s.x1) * dy - (p.py - s.y1) * dx) / segLen;
    if (sidePrev !== 0 && Math.sign(sidePrev) !== Math.sign(sideNow)) {
      nx = -nx;
      ny = -ny;
    } else if (sidePrev === 0) {
      // Born exactly on the line: fall back to the velocity test, or the
      // raw normal shoves the particle a full radius to the wrong side.
      const mvx = p.x - p.px;
      const mvy = p.y - p.py;
      if (mvx * nx + mvy * ny > 0) {
        nx = -nx;
        ny = -ny;
      }
    }
    const push = p.r - dist;
    p.x += nx * push;
    p.y += ny * push;
    // Move the previous position with the push, or the correction itself
    // becomes velocity and the particle launches off the surface.
    p.px += nx * push;
    p.py += ny * push;
    // Friction and a small bounce: pull the previous position toward the
    // contact so the next step loses tangential speed and keeps some normal.
    const vx = p.x - p.px;
    const vy = p.y - p.py;
    const vn = vx * nx + vy * ny;
    if (vn < 0) {
      const tx = -ny;
      const ty = nx;
      const vt = vx * tx + vy * ty;
      const kept = vt * (1 - s.friction);
      p.px = p.x - (nx * vn * -0.25 + tx * kept);
      p.py = p.y - (ny * vn * -0.25 + ty * kept);
    }
  }
}

function collideParticles(physics) {
  const list = physics.particles;
  for (let i = 0; i < list.length; i += 1) {
    const a = list[i];
    if (a.dead || a.pinned) continue;
    for (let j = i + 1; j < list.length; j += 1) {
      const b = list[j];
      if (b.dead) continue;
      // Two box corners never push each other: boxes meet through their edge
      // segments, and corner-on-corner contact is what makes a stack roll
      // off. Every other pair still collides as circles.
      if (a.isBox && b.isBox) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const min = a.r + b.r;
      const distSq = dx * dx + dy * dy;
      if (distSq >= min * min || distSq === 0) continue;
      const dist = Math.sqrt(distSq);
      const nx = dx / dist;
      const ny = dy / dist;
      const overlap = min - dist;
      const w = a.invM + b.invM;
      if (w === 0) continue;
      const pa = (overlap * a.invM) / w;
      const pb = (overlap * b.invM) / w;
      a.x -= nx * pa;
      a.y -= ny * pa;
      a.px -= nx * pa;
      a.py -= ny * pa;
      b.x += nx * pb;
      b.y += ny * pb;
      b.px += nx * pb;
      b.py += ny * pb;
    }
  }
}

function collideWalls(physics) {
  for (const p of physics.particles) {
    if (p.dead || p.pinned) continue;
    // Clamp and kill the velocity into the wall, or the clamp itself becomes
    // velocity and the particle jitters against the wall.
    if (p.x < p.r) { p.x = p.r; p.px = p.x; }
    if (p.x > VIEW.width - p.r) { p.x = VIEW.width - p.r; p.px = p.x; }
    if (p.y > VIEW.height - p.r) { p.y = VIEW.height - p.r; p.py = p.y; }
    if (p.y < p.r) { p.y = p.r; p.py = p.y; }
  }
}

/** One fixed step of dt seconds, split into substeps for stability. */
export function stepPhysics(physics, dt) {
  const sub = dt / SUBSTEPS;
  for (let s = 0; s < SUBSTEPS; s += 1) {
    integrate(physics, sub);
    for (let i = 0; i < ITERATIONS; i += 1) satisfyConstraints(physics);
    for (const p of physics.particles) {
      if (!p.dead && !p.pinned && !p.frozen) collideParticleStatic(physics, p);
    }
    collideParticles(physics);
    collideWalls(physics);
  }
  physics.time += dt;
  physics.shake = Math.max(0, physics.shake - dt * 26);
  updateEffects(physics, dt);
}

/**
 * A radial blast: pushes particles away, snaps constraints near the centre,
 * and spawns the flash, smoke and debris the renderer draws. Returns how many
 * constraints it broke.
 */
export function explode(physics, x, y, radius, power) {
  let broke = 0;
  for (const p of physics.particles) {
    if (p.dead || p.pinned) continue;
    const dx = p.x - x;
    const dy = p.y - y;
    const dist = Math.hypot(dx, dy);
    if (dist > radius || dist < 0.001) continue;
    const fall = 1 - dist / radius;
    const force = power * fall;
    const nx = dx / dist;
    const ny = dy / dist;
    p.px -= nx * force;
    p.py -= ny * force;
  }
  for (const c of physics.constraints) {
    if (c.broken) continue;
    const a = physics.particles[c.a];
    const b = physics.particles[c.b];
    if (!a || !b) continue;
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    const dist = Math.hypot(mx - x, my - y);
    if (dist < radius * 0.85) {
      c.broken = true;
      broke += 1;
      physics.brokenCount += 1;
    }
  }
  physics.effects.push({ type: 'flash', x, y, life: 0, max: 0.22, size: radius });
  physics.effects.push({ type: 'ring', x, y, life: 0, max: 0.45, size: radius });
  for (let i = 0; i < 14; i += 1) {
    const angle = (i / 14) * Math.PI * 2 + 0.2;
    physics.effects.push({
      type: 'debris', x, y,
      vx: Math.cos(angle) * (180 + (i % 5) * 60),
      vy: Math.sin(angle) * (180 + (i % 3) * 70) - 120,
      life: 0, max: 0.7 + (i % 4) * 0.12, size: 3 + (i % 3) * 2, rot: angle, vr: (i % 2 ? 6 : -6),
    });
  }
  for (let i = 0; i < 10; i += 1) {
    const angle = (i / 10) * Math.PI * 2;
    physics.effects.push({
      type: 'smoke', x: x + Math.cos(angle) * 20, y: y + Math.sin(angle) * 20,
      vx: Math.cos(angle) * 40, vy: -30 - (i % 3) * 15,
      life: 0, max: 0.9 + (i % 3) * 0.25, size: 10 + (i % 4) * 5,
    });
  }
  physics.shake = Math.min(18, physics.shake + 12);
  return broke;
}

/** A small dust puff where a constraint snapped or a hard impact landed. */
export function spawnBreakDust(physics, x, y) {
  for (let i = 0; i < 4; i += 1) {
    physics.effects.push({
      type: 'dust', x, y,
      vx: (i - 1.5) * 30, vy: -20 - i * 8,
      life: 0, max: 0.5, size: 4 + i,
    });
  }
}

/** Dust at a hard landing, called by world.js when a body hits the ground. */
export function spawnImpactDust(physics, x, y, strength) {
  const count = Math.min(8, 2 + Math.floor(strength / 60));
  for (let i = 0; i < count; i += 1) {
    physics.effects.push({
      type: 'dust', x: x + (i - count / 2) * 6, y,
      vx: (i - count / 2) * 24, vy: -14 - (i % 3) * 10,
      life: 0, max: 0.45, size: 4 + (i % 3) * 2,
    });
  }
}

function updateEffects(physics, dt) {
  for (const e of physics.effects) {
    e.life += dt;
    if (e.type === 'debris' || e.type === 'dust' || e.type === 'smoke') {
      e.x += (e.vx || 0) * dt;
      e.y += (e.vy || 0) * dt;
      if (e.type === 'debris') {
        e.vy += GRAVITY * 0.55 * dt;
        e.rot += (e.vr || 0) * dt;
      }
      if (e.type === 'smoke') e.vy -= 20 * dt;
    }
  }
  physics.effects = physics.effects.filter((e) => e.life < e.max);
}
