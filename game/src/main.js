// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps, and the renderer paints what is there. The game moves
// between title, play and result screens.
// ?seed=N fixes the random decor. ?shot=start|play|end|collapse (with
// &seed=N) stages that scene instead of running the loop, paints it
// synchronously and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, stepWorld } from './world.js';
import { ACTION_CONFIRM, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  try {
    const scene = stageShot(name, world);
    world.best = Math.max(world.best, scene.best || 0);
    renderer.draw(world, scene.screen, null);
    window.__shotReady = true;
  } catch (err) {
    window.__shotError = String(err && err.message ? err.message : err);
  }
}

function runGame() {
  let screen = SCREEN_TITLE;
  let best = readBest();
  let ghost = null;
  let accumulator = 0;
  let last = performance.now();
  world.best = best;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    screen = SCREEN_PLAY;
    announce('Building. Place parts, then press Space to play.');
  }

  const input = createInput(canvas, world, {
    screen() {
      return screen;
    },
    onGhost(next) {
      ghost = next;
    },
    onAction(action) {
      if (action === ACTION_CONFIRM) {
        if (screen === SCREEN_TITLE) startGame();
      } else if (action === 'reset') {
        screen = SCREEN_PLAY;
        world.best = best;
        announce('Reset. Build again.');
      } else {
        announce(world.mode === 'play' ? 'Playing.' : 'Build mode.');
      }
    },
  });
  void input;

  function frame(now) {
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    if (screen !== SCREEN_TITLE) {
      accumulator += elapsed;
      while (accumulator >= STEP) {
        stepWorld(world, STEP);
        accumulator -= STEP;
      }
      if (world.result && world.result.score > best) {
        best = world.result.score;
        world.best = best;
        saveBest(best);
      }
    }
    renderer.draw(world, screen, ghost);
    requestAnimationFrame(frame);
  }

  announce('Wreck Yard. Press Space or click to start building.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
