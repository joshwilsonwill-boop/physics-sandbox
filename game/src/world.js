// The world: bodies built from physics primitives, the preset tower and
// crane, the challenge rules and the score. No DOM here.
import {
  BUDGET, GROUND_Y, STAR_DOWN_Y, TOOL_ANCHOR, TOOL_BALL, TOOL_BOX,
  TOOL_ERASE, TOOL_PLANK, TOOL_ROPE, TOOL_TNT, TOOL_WHEEL, VIEW,
} from './config.js';
import {
  addConstraint, addParticle, addStatic, createPhysics, explode,
  makeConstraint, makeParticle, spawnImpactDust, stepPhysics,
} from './physics.js';

let nextBodyId = 1;

/**
 * A body groups the particles and constraints of one placed part, plus how
 * the renderer draws it. kind is one of plank, box, ball, wheel, rope, tnt,
 * star or anchor. preset bodies belong to the challenge scene; player bodies
 * count against the budget.
 */
function makeBody(kind, particles, constraints, extra) {
  return {
    id: nextBodyId, kind, particles, constraints,
    preset: false, removed: false, fuse: null, ...(extra || {}),
  };
}

export function createWorld(random) {
  const physics = createPhysics();
  const world = {
    physics,
    random,
    bodies: [],
    mode: 'build',
    tool: TOOL_PLANK,
    partsUsed: 0,
    budget: BUDGET,
    time: 0,
    result: null,
    best: 0,
    starBody: null,
    tntPending: [],
    shakeSeed: 0,
    grab: null,
    message: '',
    messageAt: 0,
  };
  buildStatics(world);
  buildPreset(world);
  return world;
}

function buildStatics(world) {
  const p = world.physics;
  // Ground, left and right walls as collision segments.
  addStatic(p, -40, GROUND_Y, VIEW.width + 40, GROUND_Y, 0.35);
  addStatic(p, 0, -40, 0, VIEW.height + 40, 0.1);
  addStatic(p, VIEW.width, -40, VIEW.width, VIEW.height + 40, 0.1);
  // The tower platform on the right and a low step on the left.
  addStatic(p, 880, 560, 1210, 560, 0.3);
  addStatic(p, 880, 560, 880, GROUND_Y, 0.3);
  addStatic(p, 1210, 560, 1210, GROUND_Y, 0.3);
  // A sloped launch ramp on the left.
  addStatic(p, 60, GROUND_Y, 330, 540, 0.15);
  addStatic(p, 330, 540, 330, GROUND_Y, 0.3);
}

function addBody(world, body) {
  body.id = nextBodyId;
  nextBodyId += 1;
  world.bodies.push(body);
  return body;
}

function tagParticles(world, body) {
  for (const index of body.particles) {
    world.physics.particles[index].group = body.id;
    world.physics.particles[index].isBox = body.kind === 'box';
  }
  for (const index of body.constraints) world.physics.constraints[index].group = body.id;
}

function spawnBoxAt(world, cx, cy, size, preset) {
  const p = world.physics;
  const h = size / 2;
  const idx = [
    addParticle(p, makeParticle(cx - h, cy - h, 7, 4, false)),
    addParticle(p, makeParticle(cx + h, cy - h, 7, 4, false)),
    addParticle(p, makeParticle(cx + h, cy + h, 7, 4, false)),
    addParticle(p, makeParticle(cx - h, cy + h, 7, 4, false)),
  ];
  const edge = size;
  const diag = size * Math.SQRT2;
  const con = [
    addConstraint(p, makeConstraint(idx[0], idx[1], edge, 1, 0.3)),
    addConstraint(p, makeConstraint(idx[1], idx[2], edge, 1, 0.3)),
    addConstraint(p, makeConstraint(idx[2], idx[3], edge, 1, 0.3)),
    addConstraint(p, makeConstraint(idx[3], idx[0], edge, 1, 0.3)),
    addConstraint(p, makeConstraint(idx[0], idx[2], diag, 1, 0.3)),
    addConstraint(p, makeConstraint(idx[1], idx[3], diag, 1, 0.3)),
  ];
  const body = makeBody('box', idx, con, { size });
  body.preset = preset;
  tagParticles(world, body);
  return addBody(world, body);
}

function spawnPlankAt(world, x1, y1, x2, y2, preset) {
  const p = world.physics;
  const len = Math.hypot(x2 - x1, y2 - y1);
  const idx = [
    addParticle(p, makeParticle(x1, y1, 6, 2.5, false)),
    addParticle(p, makeParticle(x2, y2, 6, 2.5, false)),
  ];
  const con = [addConstraint(p, makeConstraint(idx[0], idx[1], len, 1, 0.3))];
  const body = makeBody('plank', idx, con, { length: len });
  body.preset = preset;
  tagParticles(world, body);
  return addBody(world, body);
}

function spawnBallAt(world, x, y, radius, preset) {
  const p = world.physics;
  const idx = [addParticle(p, makeParticle(x, y, radius, radius * 0.35, false))];
  const body = makeBody('ball', idx, [], { radius });
  body.preset = preset;
  tagParticles(world, body);
  return addBody(world, body);
}

function spawnWheelAt(world, x, y, radius, preset) {
  const p = world.physics;
  const center = addParticle(p, makeParticle(x, y, 6, 3, false));
  const rim = [];
  const con = [];
  const spokes = 8;
  for (let i = 0; i < spokes; i += 1) {
    const a = (i / spokes) * Math.PI * 2;
    rim.push(addParticle(p, makeParticle(x + Math.cos(a) * radius, y + Math.sin(a) * radius, 5, 1.2, false)));
  }
  for (let i = 0; i < spokes; i += 1) {
    con.push(addConstraint(p, makeConstraint(rim[i], rim[(i + 1) % spokes], 2 * radius * Math.sin(Math.PI / spokes), 1, 0.1)));
    con.push(addConstraint(p, makeConstraint(center, rim[i], radius, 1, 0.1)));
  }
  const body = makeBody('wheel', [center, ...rim], con, { radius });
  body.preset = preset;
  tagParticles(world, body);
  return addBody(world, body);
}

function spawnRopeAt(world, x, y, length, preset, breakStrain) {
  const p = world.physics;
  const step = 14;
  const count = Math.max(2, Math.round(length / step));
  const idx = [addParticle(p, makeParticle(x, y, 4, 1, true))];
  for (let i = 1; i <= count; i += 1) {
    idx.push(addParticle(p, makeParticle(x, y + i * step, 4, 0.8, false)));
  }
  const con = [];
  for (let i = 0; i < idx.length - 1; i += 1) {
    con.push(addConstraint(p, makeConstraint(idx[i], idx[i + 1], step, 0.9, breakStrain ?? 0.3)));
  }
  const body = makeBody('rope', idx, con, { length: count * step });
  body.preset = preset;
  tagParticles(world, body);
  return addBody(world, body);
}

function spawnTntAt(world, x, y, preset) {
  const p = world.physics;
  const idx = [addParticle(p, makeParticle(x, y, 13, 3, false))];
  const body = makeBody('tnt', idx, [], { fuse: null });
  body.preset = preset;
  tagParticles(world, body);
  return addBody(world, body);
}

function spawnStarAt(world, x, y) {
  const p = world.physics;
  const idx = [addParticle(p, makeParticle(x, y, 15, 2, false))];
  const body = makeBody('star', idx, [], {});
  body.preset = true;
  tagParticles(world, body);
  world.starBody = addBody(world, body);
  return world.starBody;
}

/** The challenge scene: a crate tower with the gold star on top, a crane with
 * a swinging wrecking ball, and a ramp the player can roll things down. The
 * tower is stacked corner on corner, every upper corner landing on a box top
 * below, so it stands until the player breaks it. */
function buildPreset(world) {
  const size = 52;
  // Parts spawn a little above where they rest, so no corner is born
  // touching a surface: the first contact is a small fall, not a 7px shove.
  // Each level also clears the one below by a few px, or its bottom corners
  // are born exactly on the supporting edge and get shoved through it.
  const drop = 12;
  const gap = 6;
  const baseY = 560 - size / 2 - drop;
  // Base row: three crates, centres 68 apart so neighbours never touch.
  spawnBoxAt(world, 988, baseY, size, true);
  spawnBoxAt(world, 1056, baseY, size, true);
  spawnBoxAt(world, 1124, baseY, size, true);
  // Second row: two crates centred on the seams below.
  spawnBoxAt(world, 1022, baseY - size - gap, size, true);
  spawnBoxAt(world, 1090, baseY - size - gap, size, true);
  // Third row: one crate bridging the two below.
  spawnBoxAt(world, 1056, baseY - size * 2 - gap * 2, size, true);
  // The gold star sits on the top crate.
  spawnStarAt(world, 1056, baseY - size * 2 - gap * 2 - size / 2 - 15 - gap);
  // Crane arm and a wrecking ball on a rope, already swinging gently. The
  // crane cable never snaps: debris may smack the ball, but it stays hung.
  const rope = spawnRopeAt(world, 470, 120, 190, true, Infinity);
  const ropeTip = world.physics.particles[rope.particles[rope.particles.length - 1]];
  const ball = spawnBallAt(world, ropeTip.x, ropeTip.y + 28, 24, true);
  const ballIdx = ball.particles[0];
  // The cable never snaps: debris may smack the ball, but it stays on the rope.
  addConstraint(world.physics, makeConstraint(rope.particles[rope.particles.length - 1], ballIdx, 28, 1, Infinity));
  world.physics.particles[ballIdx].px -= 3;
}

export function resetWorld(world) {
  const random = world.random;
  const best = world.best;
  const fresh = createWorld(random);
  fresh.best = best;
  Object.keys(world).forEach((key) => delete world[key]);
  Object.assign(world, fresh);
}

export function clearPlayerParts(world) {
  for (const body of world.bodies) {
    if (body.preset || body.removed) continue;
    removeBody(world, body);
  }
  world.partsUsed = 0;
  world.result = null;
}

export function removeBody(world, body) {
  if (body.removed) return;
  body.removed = true;
  for (const index of body.particles) world.physics.particles[index].dead = true;
  for (const index of body.constraints) world.physics.constraints[index].broken = true;
  if (world.starBody === body) world.starBody = null;
  if (!body.preset) world.partsUsed = Math.max(0, world.partsUsed - 1);
}

export function bodyAt(world, x, y, maxDist) {
  let bestBody = null;
  let bestDist = maxDist;
  for (const body of world.bodies) {
    if (body.removed) continue;
    for (const index of body.particles) {
      const p = world.physics.particles[index];
      if (p.dead) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestDist) {
        bestDist = d;
        bestBody = body;
      }
    }
  }
  return bestBody;
}

export function particleNear(world, x, y, maxDist) {
  let best = null;
  let bestDist = maxDist;
  for (const body of world.bodies) {
    if (body.removed) continue;
    for (const index of body.particles) {
      const p = world.physics.particles[index];
      if (p.dead) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
  }
  return best;
}

/** Place one part with the current tool. Returns true when a part was made. */
export function placeWithTool(world, tool, x1, y1, x2, y2) {
  if (world.mode !== 'build') return false;
  if (tool === TOOL_ANCHOR) {
    const p = particleNear(world, x1, y1, 46);
    if (!p) return false;
    p.pinned = true;
    p.invM = 0;
    const body = makeBody('anchor', [], [], { x: p.x, y: p.y });
    body.preset = false;
    addBody(world, body);
    world.partsUsed += 1;
    return true;
  }
  if (tool === TOOL_ERASE) {
    const body = bodyAt(world, x1, y1, 40);
    if (!body || body.preset) return false;
    removeBody(world, body);
    return true;
  }
  if (world.partsUsed >= world.budget) {
    world.message = 'Budget spent. Erase a part or reset.';
    world.messageAt = world.time;
    return false;
  }
  let body = null;
  if (tool === TOOL_PLANK) {
    const len = Math.hypot(x2 - x1, y2 - y1);
    if (len < 28) return false;
    body = spawnPlankAt(world, x1, y1, x2, y2, false);
  } else if (tool === TOOL_BOX) {
    body = spawnBoxAt(world, x1, y1, 52, false);
  } else if (tool === TOOL_BALL) {
    body = spawnBallAt(world, x1, y1, 16, false);
  } else if (tool === TOOL_WHEEL) {
    body = spawnWheelAt(world, x1, y1, 26, false);
  } else if (tool === TOOL_ROPE) {
    const len = Math.hypot(x2 - x1, y2 - y1);
    if (len < 30) return false;
    body = spawnRopeAt(world, x1, y1, len, false);
  } else if (tool === TOOL_TNT) {
    body = spawnTntAt(world, x1, y1, false);
  }
  if (!body) return false;
  freezeBody(world, body);
  world.partsUsed += 1;
  return true;
}

/** In build mode parts hang frozen in the air; play mode releases them. */
export function freezeBody(world, body) {
  for (const index of body.particles) {
    const p = world.physics.particles[index];
    if (!p.pinned) {
      p.frozen = true;
      p.invM = 0;
    }
  }
}

export function unfreezeBody(world, body) {
  for (const index of body.particles) {
    const p = world.physics.particles[index];
    if (p.frozen) {
      p.frozen = false;
      p.pinned = false;
      p.invM = 1 / Math.max(pMass(p), 0.001);
      p.px = p.x;
      p.py = p.y;
    }
  }
}

function pMass(p) {
  if (p.r >= 20) return p.r * 0.35;
  if (p.r >= 13) return 3;
  if (p.r >= 7) return 4;
  if (p.r >= 6) return 2.5;
  return 1;
}

export function setMode(world, mode) {
  if (mode === world.mode) return;
  world.mode = mode;
  if (mode === 'play') {
    for (const body of world.bodies) {
      if (!body.preset && !body.removed) unfreezeBody(world, body);
    }
    for (const body of world.bodies) {
      if (body.kind === 'tnt' && !body.removed) body.fuse = 1.4;
    }
    world.time = 0;
  } else {
    for (const body of world.bodies) {
      if (body.kind === 'tnt' && !body.removed) body.fuse = null;
    }
  }
}

export function detonateTnt(world, body) {
  if (!body || body.removed || body.kind !== 'tnt') return;
  const p = world.physics.particles[body.particles[0]];
  if (!p || p.dead) return;
  explode(world.physics, p.x, p.y, 190, 26);
  removeBody(world, body);
}

/** Rebuild the transient box-edge segments from current particle positions,
 * so crates have solid tops and sides. Called once per step. */
export function rebuildEdges(world) {
  const edges = world.physics.edgeStatics;
  edges.length = 0;
  for (const body of world.bodies) {
    if (body.removed || body.kind !== 'box') continue;
    const pts = body.particles.map((i) => world.physics.particles[i]);
    if (pts.some((p) => !p || p.dead)) continue;
    for (let i = 0; i < 4; i += 1) {
      const a = pts[i];
      const b = pts[(i + 1) % 4];
      edges.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y, friction: 0.3, group: body.id });
    }
  }
}

/** Advance the world one fixed step. In build mode nothing moves. */
export function stepWorld(world, dt) {
  if (world.mode !== 'play' || world.result) return;
  world.time += dt;
  rebuildEdges(world);
  for (const body of world.bodies) {
    if (body.kind === 'tnt' && !body.removed && body.fuse !== null) {
      body.fuse -= dt;
      if (body.fuse <= 0) detonateTnt(world, body);
    }
  }
  const before = new Map();
  for (const body of world.bodies) {
    if (body.removed || body.kind === 'star') continue;
    for (const index of body.particles) {
      const p = world.physics.particles[index];
      if (!p.dead) before.set(index, p.y - p.py);
    }
  }
  stepPhysics(world.physics, dt);
  for (const [index, vy] of before) {
    const p = world.physics.particles[index];
    // vy is px per step here; 8 px/step is about 480 px/s of falling speed.
    if (!p.dead && p.y >= GROUND_Y - p.r - 1 && vy > 8) {
      spawnImpactDust(world.physics, p.x, GROUND_Y, vy * 60);
    }
  }
  // Grabbed particle follows the mouse.
  if (world.grab) {
    const p = world.grab.particle;
    if (!p.dead) {
      p.x += (world.grab.x - p.x) * 0.35;
      p.y += (world.grab.y - p.y) * 0.35;
      p.px = p.x;
      p.py = p.y;
    } else {
      world.grab = null;
    }
  }
  checkStar(world);
}

function checkStar(world) {
  const star = world.starBody;
  if (!star || star.removed || world.result) return;
  const p = world.physics.particles[star.particles[0]];
  if (!p || p.dead) return;
  if (p.y > STAR_DOWN_Y) {
    const time = Math.max(1, Math.round(world.time));
    const partsBonus = Math.max(0, world.budget - world.partsUsed) * 15;
    const timePenalty = time * 8;
    const score = Math.max(100, 1000 + partsBonus - timePenalty);
    world.result = {
      won: true,
      title: 'STAR DOWN!',
      score,
      time,
      partsUsed: world.partsUsed,
      broken: world.physics.brokenCount,
    };
    if (score > world.best) world.best = score;
  }
}

export function scoreParts(world) {
  return { used: world.partsUsed, budget: world.budget };
}
