// Lanterndeep level table and palette: five depths, each larger, darker
// and more locked than the last, so difficulty grows for a reason.
export const LEVELS = [
  { name: 'Depth I — The Drowned Steps', cols: 21, rows: 15, keys: 1, gems: 6, shades: 0, oil: 150, loops: 6, hint: 3 },
  { name: 'Depth II — Moss & Mortar', cols: 25, rows: 17, keys: 1, gems: 8, shades: 1, oil: 175, loops: 8, hint: 3 },
  { name: 'Depth III — The Brass Warren', cols: 29, rows: 19, keys: 2, gems: 10, shades: 1, oil: 200, loops: 10, hint: 3 },
  { name: 'Depth IV — Flooded Vaults', cols: 33, rows: 21, keys: 2, gems: 12, shades: 2, oil: 230, loops: 12, hint: 2 },
  { name: 'Depth V — The Sunken Atlas', cols: 37, rows: 23, keys: 3, gems: 14, shades: 2, oil: 270, loops: 14, hint: 2 },
];

export const PALETTE = {
  ink: '#0a0e1a', panel: '#121a2e', panelEdge: '#2a3a5f',
  floor: '#2a3d63', floorAlt: '#324977', wall: '#5b7fae', wallTop: '#93b4dd',
  wallDark: '#24365c', gold: '#ffc857', brass: '#e8a33d', ember: '#ff7b4a',
  teal: '#3fd9c0', exit: '#7dffb0', parchment: '#f3e5c3', dim: '#93a7cc',
  shade: '#8b5cf6', danger: '#ff5d73', chalk: '#e8f2ff',
};

export const TILE = 44;          // world pixels per maze cell
export const VIEW_COLS = 15;     // camera window, in cells
export const VIEW_ROWS = 13;
export const STEP_MS = 118;      // one cell of walking
export const SPRINT_MS = 72;
