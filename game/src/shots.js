// Deterministic screenshot scenes behind ?shot=start|play|end|collapse. Each
// one builds the same player rig on the preset tower scene, runs the real
// simulation forward a fixed number of steps, and returns the screen to draw.
// No timers, no animation frames: the caller paints synchronously after this.
import { STEP, TOOL_BALL, TOOL_BOX, TOOL_PLANK, TOOL_TNT, TOOL_WHEEL } from './config.js';
import { detonateTnt, placeWithTool, setMode, stepWorld } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY } from './render.js';

/** The player rig every shot shares: two crates with a plank shelf across
 * their tops, a ball resting on the shelf, and a wheel ready to roll. Parts
 * spawn a little above their rest height, as in the preset tower. */
function buildPlayerRig(world) {
  placeWithTool(world, TOOL_BOX, 200, 606, 200, 606);
  placeWithTool(world, TOOL_BOX, 268, 606, 268, 606);
  placeWithTool(world, TOOL_PLANK, 182, 574, 286, 574);
  placeWithTool(world, TOOL_BALL, 234, 552, 234, 552);
  placeWithTool(world, TOOL_WHEEL, 420, 604, 420, 604);
  // The wheel starts rolling right, down the ramp.
  const wheel = world.bodies[world.bodies.length - 1];
  for (const index of wheel.particles) {
    const p = world.physics.particles[index];
    p.px = p.x - 3;
  }
}

function plantTowerTnt(world) {
  placeWithTool(world, TOOL_TNT, 975, 547, 975, 547);
  return world.bodies[world.bodies.length - 1];
}

function runSteps(world, count) {
  for (let i = 0; i < count; i += 1) stepWorld(world, STEP);
}

export function stageShot(name, world) {
  buildPlayerRig(world);
  if (name === 'play' || name === 'end' || name === 'collapse') {
    plantTowerTnt(world);
  }
  setMode(world, 'play');
  if (name === 'start') {
    runSteps(world, 150);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'play' || name === 'collapse') {
    // Hold the fuse: the shot detonates the TNT by hand at the chosen step.
    const held = world.bodies.find((b) => b.kind === 'tnt' && !b.removed);
    if (held) held.fuse = Infinity;
  }
  if (name === 'play') {
    runSteps(world, 150);
    const tnt = world.bodies.find((b) => b.kind === 'tnt' && !b.removed);
    detonateTnt(world, tnt);
    // Half a second after the blast: the tower is coming apart, the star
    // is still up, and the result panel is not up yet.
    runSteps(world, 25);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'collapse') {
    runSteps(world, 195);
    const tnt = world.bodies.find((b) => b.kind === 'tnt' && !b.removed);
    detonateTnt(world, tnt);
    runSteps(world, 5);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  // end: the full run, TNT on a fuse, until the star is down and the result
  // panel shows. If the star somehow survives, the frame still shows the
  // wrecked tower and the score panel is left to the live game.
  runSteps(world, 480);
  const over = world.result !== null;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: over ? world.result.score : 0 };
}
