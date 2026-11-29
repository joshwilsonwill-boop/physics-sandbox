// Shared constants for Wreck Yard: sizes, physics tuning, colours and the
// challenge rules. Nothing here touches the DOM, so the simulation can be
// stepped headless for testing.
export const VIEW = { width: 1280, height: 720 };
export const GROUND_Y = 640;
export const GRAVITY = 1500;
export const STEP = 1 / 60;
export const SUBSTEPS = 3;
export const ITERATIONS = 4;
export const DAMPING = 0.995;
export const BUDGET = 40;
export const BEST_KEY = 'wreck-yard-best';

// The challenge: knock the gold star off the top of the tower so it drops
// below the tower's top rows. The star counts as down once its centre drops
// below this line.
export const STAR_DOWN_Y = 520;

// Tool ids, in toolbar order. Keys 1-8 select them.
export const TOOL_PLANK = 'plank';
export const TOOL_BOX = 'box';
export const TOOL_BALL = 'ball';
export const TOOL_WHEEL = 'wheel';
export const TOOL_ROPE = 'rope';
export const TOOL_TNT = 'tnt';
export const TOOL_ANCHOR = 'anchor';
export const TOOL_ERASE = 'erase';
export const TOOLS = [
  TOOL_PLANK,
  TOOL_BOX,
  TOOL_BALL,
  TOOL_WHEEL,
  TOOL_ROPE,
  TOOL_TNT,
  TOOL_ANCHOR,
  TOOL_ERASE,
];

export const TOOL_LABEL = {
  [TOOL_PLANK]: 'Plank',
  [TOOL_BOX]: 'Box',
  [TOOL_BALL]: 'Ball',
  [TOOL_WHEEL]: 'Wheel',
  [TOOL_ROPE]: 'Rope',
  [TOOL_TNT]: 'TNT',
  [TOOL_ANCHOR]: 'Anchor',
  [TOOL_ERASE]: 'Erase',
};

export const TOOL_HINT = {
  [TOOL_PLANK]: 'drag to lay a beam',
  [TOOL_BOX]: 'click to drop a crate',
  [TOOL_BALL]: 'click to drop a ball',
  [TOOL_WHEEL]: 'click to drop a wheel',
  [TOOL_ROPE]: 'drag down to hang a rope',
  [TOOL_TNT]: 'click to plant TNT',
  [TOOL_ANCHOR]: 'click a part to pin it',
  [TOOL_ERASE]: 'click a part to remove it',
};

// Material colours, drawn procedurally in render.js.
export const COLORS = {
  skyTop: '#7ec8e3',
  skyMid: '#a8d8ea',
  skyBottom: '#f2e3b6',
  hillFar: '#8fb573',
  hillNear: '#6da055',
  dirt: '#8a5a33',
  dirtDark: '#6f4525',
  grass: '#5da244',
  grassLight: '#7cbf5e',
  wood: '#b07a3e',
  woodDark: '#8a5c28',
  woodLight: '#d09a58',
  crate: '#c98f4a',
  crateDark: '#a06c2e',
  metal: '#7d8a99',
  metalDark: '#5a6673',
  metalLight: '#a9b6c2',
  ball: '#e4572e',
  wheel: '#2b2f36',
  wheelHub: '#d8d8d8',
  rope: '#c9a86a',
  tnt: '#c22e2e',
  tntDark: '#8f1d1d',
  star: '#f7c948',
  starDark: '#d9a521',
  panel: '#1d2733',
  panelEdge: '#3a4a5c',
  text: '#f4f1e6',
  textDim: '#b8c2cc',
  accent: '#f7c948',
  danger: '#e4572e',
  ok: '#7cbf5e',
};
