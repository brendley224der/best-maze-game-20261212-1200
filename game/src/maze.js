// Maze generation and route-finding: a carved labyrinth with braided
// loops, a far exit gate, brass keys in dead ends, gems worth detouring
// for, and oil flasks that buy lantern time.
import { makeRng, shuffle } from './random.js';

export const DIRS = [
  { dx: 0, dy: -1, bit: 1, opp: 4, name: 'north' },
  { dx: 1, dy: 0, bit: 2, opp: 8, name: 'east' },
  { dx: 0, dy: 1, bit: 4, opp: 1, name: 'south' },
  { dx: -1, dy: 0, bit: 8, opp: 2, name: 'west' },
];

export function cellIndex(maze, x, y) { return y * maze.cols + x; }
export function inBounds(maze, x, y) { return x >= 0 && y >= 0 && x < maze.cols && y < maze.rows; }
export function canGo(maze, x, y, dir) { return (maze.walls[cellIndex(maze, x, y)] & dir.bit) === 0; }

export function generateMaze(level, seed) {
  const rng = makeRng(seed);
  const { cols, rows } = level;
  const walls = new Uint8Array(cols * rows).fill(15);
  const seen = new Uint8Array(cols * rows);
  const stack = [[0, rows - 1]];
  seen[cellIndex({ cols }, 0, rows - 1)] = 1;
  while (stack.length) {
    const [x, y] = stack[stack.length - 1];
    const options = DIRS.filter((d) => {
      const nx = x + d.dx, ny = y + d.dy;
      return nx >= 0 && ny >= 0 && nx < cols && ny < rows && !seen[ny * cols + nx];
    });
    if (!options.length) { stack.pop(); continue; }
    const d = options[Math.floor(rng() * options.length)];
    const nx = x + d.dx, ny = y + d.dy;
    walls[y * cols + x] &= ~d.bit;
    walls[ny * cols + nx] &= ~d.opp;
    seen[ny * cols + nx] = 1;
    stack.push([nx, ny]);
  }
  // Braid: knock extra walls through so routes loop and a shade can be dodged.
  let braided = 0, guard = 0;
  while (braided < level.loops && guard++ < 4000) {
    const x = Math.floor(rng() * cols), y = Math.floor(rng() * rows);
    const d = DIRS[Math.floor(rng() * 4)];
    const nx = x + d.dx, ny = y + d.dy;
    if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
    if ((walls[y * cols + x] & d.bit) === 0) continue;
    walls[y * cols + x] &= ~d.bit;
    walls[ny * cols + nx] &= ~d.opp;
    braided++;
  }
  const maze = { cols, rows, walls, start: { x: 0, y: rows - 1 } };
  const dist = distancesFrom(maze, maze.start.x, maze.start.y);
  let exit = { x: cols - 1, y: 0 }, best = -1;
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    if (dist[y * cols + x] > best) { best = dist[y * cols + x]; exit = { x, y }; }
  }
  maze.exit = exit;
  maze.solution = findPath(maze, maze.start.x, maze.start.y, exit.x, exit.y);
  placeItems(maze, level, rng, dist);
  return maze;
}

function placeItems(maze, level, rng, dist) {
  const taken = new Set([cellIndex(maze, maze.start.x, maze.start.y), cellIndex(maze, maze.exit.x, maze.exit.y)]);
  const deadEnds = [], open = [];
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    const i = cellIndex(maze, x, y);
    if (taken.has(i) || dist[i] < 6) continue;
    const openSides = DIRS.filter((d) => canGo(maze, x, y, d)).length;
    (openSides === 1 ? deadEnds : open).push({ x, y, d: dist[i] });
  }
  shuffle(rng, deadEnds); shuffle(rng, open);
  deadEnds.sort((a, b) => b.d - a.d);
  const claim = (pool) => {
    while (pool.length) {
      const c = pool.pop();
      const i = cellIndex(maze, c.x, c.y);
      if (!taken.has(i)) { taken.add(i); return { x: c.x, y: c.y }; }
    }
    return null;
  };
  // Keys hide in the farthest dead ends: a wrong turn that pays off.
  maze.keys = [];
  for (let k = 0; k < level.keys; k++) {
    const spot = claim(deadEnds) || claim(open);
    if (spot) maze.keys.push({ ...spot, taken: false });
  }
  maze.gems = [];
  for (let g = 0; g < level.gems; g++) {
    const spot = claim(g % 2 ? open : deadEnds) || claim(open) || claim(deadEnds);
    if (spot) maze.gems.push({ ...spot, taken: false });
  }
  maze.oils = [];
  for (let o = 0; o < 3; o++) {
    const spot = claim(open) || claim(deadEnds);
    if (spot) maze.oils.push({ ...spot, taken: false });
  }
  maze.shadeSpawns = [];
  const far = open.filter((c) => c.d > 14);
  for (let s = 0; s < level.shades; s++) {
    const spot = claim(far.length ? far : open);
    if (spot) maze.shadeSpawns.push(spot);
  }
}

export function distancesFrom(maze, sx, sy) {
  const dist = new Int32Array(maze.cols * maze.rows).fill(-1);
  const queue = [[sx, sy]];
  dist[sy * maze.cols + sx] = 0;
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    for (const d of DIRS) {
      if (!canGo(maze, x, y, d)) continue;
      const nx = x + d.dx, ny = y + d.dy;
      if (!inBounds(maze, nx, ny) || dist[ny * maze.cols + nx] !== -1) continue;
      dist[ny * maze.cols + nx] = dist[y * maze.cols + x] + 1;
      queue.push([nx, ny]);
    }
  }
  return dist;
}

export function findPath(maze, sx, sy, tx, ty) {
  const prev = new Int32Array(maze.cols * maze.rows).fill(-2);
  const queue = [[sx, sy]];
  prev[sy * maze.cols + sx] = -1;
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    if (x === tx && y === ty) break;
    for (const d of DIRS) {
      if (!canGo(maze, x, y, d)) continue;
      const nx = x + d.dx, ny = y + d.dy;
      if (!inBounds(maze, nx, ny) || prev[ny * maze.cols + nx] !== -2) continue;
      prev[ny * maze.cols + nx] = y * maze.cols + x;
      queue.push([nx, ny]);
    }
  }
  if (prev[ty * maze.cols + tx] === -2) return [];
  const path = [];
  let cur = ty * maze.cols + tx;
  while (cur !== -1) {
    path.push({ x: cur % maze.cols, y: Math.floor(cur / maze.cols) });
    cur = prev[cur];
  }
  return path.reverse();
}

export function nextStepToward(maze, from, to) {
  const path = findPath(maze, from.x, from.y, to.x, to.y);
  return path.length > 1 ? path[1] : null;
}
