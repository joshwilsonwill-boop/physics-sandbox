// Mouse and keyboard input: tool selection, drag-to-place, grab in play mode,
// and the toolbar buttons drawn at the bottom of the screen.
import {
  TOOL_ANCHOR, TOOL_BALL, TOOL_BOX, TOOL_ERASE, TOOL_PLANK, TOOL_ROPE,
  TOOL_TNT, TOOL_WHEEL, TOOLS, VIEW,
} from './config.js';
import {
  bodyAt, clearPlayerParts, detonateTnt, particleNear, placeWithTool,
  resetWorld, setMode,
} from './world.js';

export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';

const TOOLBAR_Y = 648;
const BUTTON_W = 96;
const BUTTON_GAP = 8;
const BUTTON_X0 = 16;

function toGame(canvas, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((clientX - rect.left) / rect.width) * VIEW.width,
    y: ((clientY - rect.top) / rect.height) * VIEW.height,
  };
}

function toolbarHit(x, y) {
  if (y < TOOLBAR_Y + 8 || y > TOOLBAR_Y + 56) return null;
  for (let i = 0; i < TOOLS.length; i += 1) {
    const bx = BUTTON_X0 + i * (BUTTON_W + BUTTON_GAP);
    if (x >= bx && x <= bx + BUTTON_W) return { type: 'tool', tool: TOOLS[i] };
  }
  const px = BUTTON_X0 + TOOLS.length * (BUTTON_W + BUTTON_GAP) + 8;
  if (x >= px && x <= px + 110) return { type: 'play' };
  if (x >= px + 118 && x <= px + 208) return { type: 'reset' };
  return null;
}

export function createInput(canvas, world, hooks) {
  let dragging = null;
  let downAt = null;

  function togglePlay() {
    setMode(world, world.mode === 'play' ? 'build' : 'play');
    hooks.onAction(ACTION_PAUSE);
  }

  function onDown(event) {
    const pos = toGame(canvas, event.clientX, event.clientY);
    downAt = pos;
    const hit = toolbarHit(pos.x, pos.y);
    if (hit) {
      if (hit.type === 'tool') world.tool = hit.tool;
      else if (hit.type === 'play') togglePlay();
      else if (hit.type === 'reset') {
        resetWorld(world);
        hooks.onAction('reset');
      }
      return;
    }
    if (hooks.screen() === 'title') {
      hooks.onAction(ACTION_CONFIRM);
      return;
    }
    if (world.mode === 'play') {
      const tnt = bodyAt(world, pos.x, pos.y, 30);
      if (tnt && tnt.kind === 'tnt') {
        detonateTnt(world, tnt);
        return;
      }
      const p = particleNear(world, pos.x, pos.y, 46);
      if (p && !p.pinned) world.grab = { particle: p, x: pos.x, y: pos.y };
      return;
    }
    dragging = { tool: world.tool, x1: pos.x, y1: pos.y, x2: pos.x, y2: pos.y };
    hooks.onGhost(dragging);
  }

  function onMove(event) {
    const pos = toGame(canvas, event.clientX, event.clientY);
    if (world.grab) {
      world.grab.x = pos.x;
      world.grab.y = pos.y;
    }
    if (dragging) {
      dragging.x2 = pos.x;
      dragging.y2 = pos.y;
      hooks.onGhost(dragging);
    }
  }

  function onUp(event) {
    const pos = toGame(canvas, event.clientX, event.clientY);
    if (world.grab) {
      world.grab = null;
      return;
    }
    if (!dragging) return;
    const d = dragging;
    dragging = null;
    hooks.onGhost(null);
    const tool = d.tool;
    if (tool === TOOL_PLANK || tool === TOOL_ROPE) {
      placeWithTool(world, tool, d.x1, d.y1, pos.x, pos.y);
    } else if (tool === TOOL_ANCHOR || tool === TOOL_ERASE) {
      placeWithTool(world, tool, pos.x, pos.y, pos.x, pos.y);
    } else {
      placeWithTool(world, tool, pos.x, pos.y, pos.x, pos.y);
    }
  }

  function onKey(event) {
    const key = event.key.toLowerCase();
    if (key >= '1' && key <= '8') {
      world.tool = TOOLS[Number(key) - 1];
      return;
    }
    if (key === ' ') {
      event.preventDefault();
      if (hooks.screen() === 'title') hooks.onAction(ACTION_CONFIRM);
      else togglePlay();
    } else if (key === 'r') {
      resetWorld(world);
      hooks.onAction('reset');
    } else if (key === 'c') {
      clearPlayerParts(world);
    } else if (key === 'enter') {
      if (hooks.screen() === 'title') hooks.onAction(ACTION_CONFIRM);
    }
  }

  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('keydown', onKey);

  return {
    setTool(tool) {
      world.tool = tool;
    },
  };
}
