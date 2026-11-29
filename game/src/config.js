// Wreckyard — a 2D physics sandbox. Shared constants, tool list and challenge metadata.
// All values are in world pixels; the world is 1280 x 720 and the canvas scales to fit.
export const WORLD_WIDTH = 1280;
export const WORLD_HEIGHT = 720;
export const GROUND_Y = 640;
export const GRAVITY = 1500;
export const DT = 1 / 60;
export const SUBSTEPS = 2;
export const CONSTRAINT_ITERATIONS = 6;
export const DAMPING = 0.999;
export const MAX_PARTS = 220;

// Cost in scrap of one placed part (challenges give a scrap budget; sandbox is free).
export const PART_COST = { beam: 3, plank: 4, ball: 2, wheel: 4, rope: 2, anchor: 1, bomb: 0 };
export const MAX_SCRAP = 120;

// Tools in toolbar order. `key` selects the tool, `verb` is the hint shown in the HUD.
export const TOOLS = [
  { id: 'beam', key: '1', label: 'Beam', verb: 'Drag to lay a beam — ends snap to nearby joints' },
  { id: 'plank', key: '2', label: 'Plank', verb: 'Drag to lay a stiff plank' },
  { id: 'ball', key: '3', label: 'Ball', verb: 'Click to drop a bouncy ball' },
  { id: 'wheel', key: '4', label: 'Wheel', verb: 'Click to drop a rolling wheel' },
  { id: 'rope', key: '5', label: 'Rope', verb: 'Drag between two points to hang a rope' },
  { id: 'anchor', key: '6', label: 'Pin', verb: 'Click a joint to pin it to the sky' },
  { id: 'bomb', key: '7', label: 'Bomb', verb: 'Click to set off a blast' },
  { id: 'grab', key: '8', label: 'Grab', verb: 'Drag parts around with your mouse' },
  { id: 'erase', key: '9', label: 'Erase', verb: 'Click a part to remove it' },
];

// The three goal challenges plus the free sandbox. `stars` gives the parts limit per star tier.
export const CHALLENGES = [
  {
    id: 'bridge',
    name: 'Gap Bridge',
    goal: 'Bridge the gap so the cart ball rolls to the flag.',
    hint: 'Beams snap to joints. Pin the ends to the cliffs, then test with the ball.',
    budget: 60,
    stars: [10, 16, 24],
  },
  {
    id: 'topple',
    name: 'Topple the Tower',
    goal: 'Knock the gold crown off its pedestal.',
    hint: 'Grab the wrecking ball, pull it back, let go — or build a launcher.',
    budget: 40,
    stars: [4, 8, 14],
  },
  {
    id: 'tower',
    name: 'Reach the Star',
    goal: 'Build a tower that touches the star.',
    hint: 'Triangles are strong. Brace every level and pin the base.',
    budget: 80,
    stars: [14, 22, 32],
  },
  {
    id: 'sandbox',
    name: 'Free Sandbox',
    goal: 'Build anything. Blow it up. Build it better.',
    hint: 'No budget, no timer — just you, gravity and scrap.',
    budget: Infinity,
    stars: null,
  },
];

export const COLORS = {
  skyTop: '#7ec8f2',
  skyBottom: '#dff3ff',
  hillFar: '#9ccb8f',
  hillNear: '#7fb877',
  ground: '#8a6b46',
  groundTop: '#5da24a',
  wood: '#b07a3f',
  woodDark: '#8a5a28',
  woodLight: '#d29a5b',
  metal: '#7d8aa0',
  metalDark: '#55627a',
  rope: '#e8dcc0',
  ball: '#e4572e',
  wheel: '#2e4057',
  crown: '#f5c542',
  flag: '#e4572e',
  star: '#ffd94a',
  ui: '#22303e',
};
