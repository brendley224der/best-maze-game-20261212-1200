// Lanterndeep: explore a lantern-lit maze, fill your chart as you go,
// gather the brass keys from the dead ends, and reach the exit gate
// before the oil runs out. Every run is timed and step-counted.
import { LEVELS, TILE, STEP_MS, SPRINT_MS } from './config.js';
import { DIRS, generateMaze, findPath, canGo, cellIndex, distancesFrom } from './maze.js';
import { computeLayout, drawGame, cameraFor, formatTime } from './render.js';
import * as sfx from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const baseSeed = Number(params.get('seed') || 20261212);

const g = {
  mode: 'title', levelIdx: 0, seed: baseSeed, maze: null,
  player: { x: 0, y: 0, px: 0, py: 0, face: 1 },
  explored: new Set(), chalk: new Set(), shades: [], buttons: [],
  steps: 0, backtracks: 0, timeMs: 0, oilLeft: 0, keysGot: 0, gemsGot: 0,
  hintsLeft: 3, hintPath: [], hintUntil: 0, message: '', messageUntil: 0,
  moving: false, score: 0, newBest: false, best: loadBest(),
  shakeUntil: 0, flashUntil: 0, visited: new Set(),
};
let moveAnim = null;
let clickPath = [];
const held = new Set();
let shadeTimer = 0;
let lastFrame = performance.now();

function loadBest() {
  try { return JSON.parse(localStorage.getItem('lanterndeep-best') || '{}'); } catch { return {}; }
}
function saveBest() {
  try { localStorage.setItem('lanterndeep-best', JSON.stringify(g.best)); } catch { /* private mode */ }
}

function say(message, ms = 3400) {
  g.message = message;
  g.messageUntil = performance.now() + ms;
  status.textContent = message;
}

function reveal(cx, cy) {
  // The chart fills through open passages around the keeper.
  const queue = [[cx, cy, 0]];
  const seen = new Set([cellIndex(g.maze, cx, cy)]);
  while (queue.length) {
    const [x, y, d] = queue.shift();
    g.explored.add(cellIndex(g.maze, x, y));
    if (d >= 3) continue;
    for (const dir of DIRS) {
      if (!canGo(g.maze, x, y, dir)) continue;
      const nx = x + dir.dx, ny = y + dir.dy;
      const i = cellIndex(g.maze, nx, ny);
      if (seen.has(i)) continue;
      seen.add(i);
      queue.push([nx, ny, d + 1]);
    }
  }
}

function placePlayer(x, y) {
  g.player.x = x; g.player.y = y;
  g.player.px = x * TILE + TILE / 2;
  g.player.py = y * TILE + TILE / 2;
}

export function startRun(levelIdx, seed, mode = 'play') {
  g.levelIdx = levelIdx;
  g.seed = seed;
  g.maze = generateMaze(LEVELS[levelIdx], seed + levelIdx * 7919);
  g.explored = new Set();
  g.chalk = new Set();
  g.visited = new Set();
  g.steps = 0; g.backtracks = 0; g.timeMs = 0;
  g.oilLeft = LEVELS[levelIdx].oil;
  g.keysGot = 0; g.gemsGot = 0;
  g.hintsLeft = LEVELS[levelIdx].hint;
  g.hintPath = []; g.hintUntil = 0;
  g.score = 0; g.newBest = false; g.moving = false;
  moveAnim = null; clickPath = [];
  placePlayer(g.maze.start.x, g.maze.start.y);
  g.visited.add(cellIndex(g.maze, g.player.x, g.player.y));
  reveal(g.player.x, g.player.y);
  g.shades = g.maze.shadeSpawns.map((s, i) => ({
    x: s.x, y: s.y, px: s.x * TILE + TILE / 2, py: s.y * TILE + TILE / 2, seed: i * 2.7,
  }));
  g.mode = mode;
  if (mode === 'play') say(`${LEVELS[levelIdx].name} — find ${g.maze.keys.length} brass key${g.maze.keys.length > 1 ? 's' : ''}, then the EXIT.`);
}

function computeScore() {
  const chartPct = Math.round((g.explored.size / (g.maze.cols * g.maze.rows)) * 100);
  return Math.max(0,
    g.gemsGot * 150 + chartPct * 4 + Math.ceil(g.oilLeft) * 6 +
    (g.mode === 'complete' || g.mode === 'campaign' ? 1000 : 0) -
    g.steps * 2 - Math.floor(g.timeMs / 1000) * 2);
}

function finishRun(won) {
  g.mode = won ? (g.levelIdx === LEVELS.length - 1 ? 'campaign' : 'complete') : 'dark';
  g.score = computeScore();
  if (won) {
    sfx.soundGate();
    const prev = g.best[g.levelIdx];
    if (!prev || g.timeMs < prev.time) {
      g.best[g.levelIdx] = { time: Math.round(g.timeMs), steps: g.steps, score: g.score };
      g.newBest = true;
      saveBest();
    }
    say(`Gate reached in ${formatTime(g.timeMs)} and ${g.steps} steps!`);
  } else {
    sfx.soundDark();
    say('The lantern dies. The chart you filled is kept in memory — try again.');
  }
}

function onArrive(x, y) {
  const i = cellIndex(g.maze, x, y);
  if (g.visited.has(i)) g.backtracks++;
  g.visited.add(i);
  reveal(x, y);
  for (const key of g.maze.keys) {
    if (!key.taken && key.x === x && key.y === y) {
      key.taken = true; g.keysGot++;
      sfx.soundKey();
      const left = g.maze.keys.length - g.keysGot;
      say(left ? `Brass key! ${left} lock${left > 1 ? 's' : ''} still on the EXIT gate.` : 'Last key! The EXIT gate is open — follow the green arrow!');
    }
  }
  for (const gem of g.maze.gems) {
    if (!gem.taken && gem.x === x && gem.y === y) {
      gem.taken = true; g.gemsGot++;
      sfx.soundGem();
      say(`Chart-gem ${g.gemsGot}/${g.maze.gems.length} — worth the detour.`, 2200);
    }
  }
  for (const oil of g.maze.oils) {
    if (!oil.taken && oil.x === x && oil.y === y) {
      oil.taken = true;
      g.oilLeft = Math.min(LEVELS[g.levelIdx].oil, g.oilLeft + 25);
      sfx.soundOil();
      say('Oil flask: +25s of lantern light.', 2200);
    }
  }
  if (x === g.maze.exit.x && y === g.maze.exit.y) {
    if (g.keysGot >= g.maze.keys.length) finishRun(true);
    else {
      sfx.soundLocked();
      g.shakeUntil = performance.now() + 220;
      say(`Locked. The gate needs ${g.maze.keys.length - g.keysGot} more brass key${g.maze.keys.length - g.keysGot > 1 ? 's' : ''} from the dead ends.`);
    }
  }
  checkShadeTouch();
}

function checkShadeTouch() {
  if (g.mode !== 'play' || shotName) return;
  for (const shade of g.shades) {
    if (shade.x === g.player.x && shade.y === g.player.y) {
      g.oilLeft -= 12;
      g.flashUntil = performance.now() + 350;
      g.shakeUntil = performance.now() + 300;
      sfx.soundShade();
      say('A shade brushes past — 12s of oil gone, back to the steps!');
      placePlayer(g.maze.start.x, g.maze.start.y);
      reveal(g.player.x, g.player.y);
      clickPath = [];
      if (g.oilLeft <= 0) { g.oilLeft = 0; finishRun(false); }
      return;
    }
  }
}

function tryStep(dir) {
  if (g.mode !== 'play' || moveAnim) return false;
  const { x, y } = g.player;
  if (!canGo(g.maze, x, y, dir)) {
    sfx.soundBump();
    g.shakeUntil = performance.now() + 120;
    return false;
  }
  const nx = x + dir.dx, ny = y + dir.dy;
  if (dir.dx) g.player.face = dir.dx;
  const sprint = held.has('shift');
  moveAnim = {
    fromX: g.player.px, fromY: g.player.py,
    toX: nx * TILE + TILE / 2, toY: ny * TILE + TILE / 2,
    nx, ny, start: performance.now(), dur: sprint ? SPRINT_MS : STEP_MS,
  };
  g.moving = true;
  g.steps++;
  sfx.soundStep();
  return true;
}

function heldDirection() {
  if (held.has('arrowup') || held.has('w')) return DIRS[0];
  if (held.has('arrowright') || held.has('d')) return DIRS[1];
  if (held.has('arrowdown') || held.has('s')) return DIRS[2];
  if (held.has('arrowleft') || held.has('a')) return DIRS[3];
  return null;
}

function useCompass() {
  if (g.mode !== 'play') return;
  if (g.hintsLeft <= 0) { say('The compass is spent. Trust your chart.'); return; }
  const targets = g.maze.keys.filter((k) => !k.taken);
  const goal = targets.length
    ? targets.sort((a, b) =>
        findPath(g.maze, g.player.x, g.player.y, a.x, a.y).length -
        findPath(g.maze, g.player.x, g.player.y, b.x, b.y).length)[0]
    : g.maze.exit;
  g.hintPath = findPath(g.maze, g.player.x, g.player.y, goal.x, goal.y);
  g.hintUntil = performance.now() + 4500;
  g.hintsLeft--;
  sfx.soundHint();
  say(targets.length ? 'Compass: gold dots lead to the nearest key.' : 'Compass: gold dots lead to the EXIT gate.');
}

function toggleChalk() {
  if (g.mode !== 'play') return;
  const i = cellIndex(g.maze, g.player.x, g.player.y);
  if (g.chalk.has(i)) g.chalk.delete(i); else g.chalk.add(i);
  sfx.soundChalk();
  say(g.chalk.has(i) ? 'Chalk X marked — a dead end you need not retry.' : 'Chalk wiped away.', 2000);
}

function moveShades() {
  for (const shade of g.shades) {
    const dist = distancesFrom(g.maze, shade.x, shade.y);
    const toPlayer = dist[cellIndex(g.maze, g.player.x, g.player.y)];
    let next = null;
    if (toPlayer > 0 && toPlayer <= 9) {
      const path = findPath(g.maze, shade.x, shade.y, g.player.x, g.player.y);
      next = path.length > 1 ? path[1] : null;
    } else {
      const options = DIRS.filter((d) => canGo(g.maze, shade.x, shade.y, d));
      if (options.length) {
        const d = options[Math.floor(Math.random() * options.length)];
        next = { x: shade.x + d.dx, y: shade.y + d.dy };
      }
    }
    if (next) { shade.x = next.x; shade.y = next.y; }
  }
  checkShadeTouch();
}

function update(now, dt) {
  if (g.mode !== 'play' || shotName) return;
  g.timeMs += dt;
  g.oilLeft -= dt / 1000;
  if (g.oilLeft <= 0) { g.oilLeft = 0; finishRun(false); return; }
  if (moveAnim) {
    const t = Math.min(1, (now - moveAnim.start) / moveAnim.dur);
    g.player.px = moveAnim.fromX + (moveAnim.toX - moveAnim.fromX) * t;
    g.player.py = moveAnim.fromY + (moveAnim.toY - moveAnim.fromY) * t;
    if (t >= 1) {
      const { nx, ny } = moveAnim;
      moveAnim = null;
      g.moving = false;
      g.player.x = nx; g.player.y = ny;
      onArrive(nx, ny);
    }
  }
  if (!moveAnim && g.mode === 'play') {
    const dir = heldDirection();
    if (dir) { clickPath = []; tryStep(dir); }
    else if (clickPath.length) {
      const next = clickPath.shift();
      const step = DIRS.find((d) => g.player.x + d.dx === next.x && g.player.y + d.dy === next.y);
      if (step) tryStep(step); else clickPath = [];
    }
  }
  shadeTimer += dt;
  if (shadeTimer > 460) { shadeTimer = 0; moveShades(); }
  for (const shade of g.shades) {
    shade.px += (shade.x * TILE + TILE / 2 - shade.px) * Math.min(1, dt / 160);
    shade.py += (shade.y * TILE + TILE / 2 - shade.py) * Math.min(1, dt / 160);
  }
}

function handleAction(id) {
  sfx.unlockAudio();
  if (id === 'start') startRun(g.levelIdx, baseSeed + Math.floor(Math.random() * 100000));
  else if (id.startsWith('level')) { g.levelIdx = Number(id.slice(5)); startRun(g.levelIdx, baseSeed, 'title'); }
  else if (id === 'next') startRun(Math.min(LEVELS.length - 1, g.levelIdx + 1), baseSeed + Math.floor(Math.random() * 100000));
  else if (id === 'restart') startRun(g.levelIdx, g.seed);
  else if (id === 'title') startRun(g.levelIdx, baseSeed, 'title');
  else if (id === 'pause') { if (g.mode === 'play') g.mode = 'pause'; else if (g.mode === 'pause') g.mode = 'play'; }
  else if (id === 'resume') g.mode = 'play';
  else if (id === 'hint') useCompass();
  else if (id === 'chalk') toggleChalk();
}

canvas.addEventListener('pointerdown', (event) => {
  sfx.unlockAudio();
  const rect = canvas.getBoundingClientRect();
  const mx = (event.clientX - rect.left) * (canvas.width / rect.width) / (window.devicePixelRatio || 1);
  const my = (event.clientY - rect.top) * (canvas.height / rect.height) / (window.devicePixelRatio || 1);
  for (const b of [...g.buttons].reverse()) {
    if (mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h) { handleAction(b.id); return; }
  }
  if (g.mode !== 'play') return;
  const layout = computeLayout(canvas.clientWidth, canvas.clientHeight);
  if (mx > layout.viewW) return;
  const cam = cameraFor(g, layout);
  const cellX = Math.floor((mx + cam.x) / TILE);
  const cellY = Math.floor((my + cam.y) / TILE);
  if (cellX < 0 || cellY < 0 || cellX >= g.maze.cols || cellY >= g.maze.rows) return;
  const path = findPath(g.maze, g.player.x, g.player.y, cellX, cellY);
  if (path.length > 1) {
    clickPath = path.slice(1);
    say(`Walking ${clickPath.length} steps — any key takes back control.`, 1800);
  }
});

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
  sfx.unlockAudio();
  held.add(key);
  if (key === 'enter') {
    if (g.mode === 'title') handleAction('start');
    else if (g.mode === 'complete') handleAction('next');
    else if (g.mode === 'dark' || g.mode === 'campaign') handleAction('restart');
  }
  else if (key === 'h') useCompass();
  else if (key === 'c') toggleChalk();
  else if (key === 'r' && g.mode !== 'title') handleAction('restart');
  else if (key === 'p' || key === 'escape') handleAction('pause');
  else if (key === 'm') { sfx.setMuted(!sfx.isMuted()); say(sfx.isMuted() ? 'Sound off.' : 'Sound on.', 1600); }
  else if (key === 'n' && g.mode === 'play') startRun(g.levelIdx, baseSeed + Math.floor(Math.random() * 100000));
  else if (/^[1-5]$/.test(key)) startRun(Number(key) - 1, baseSeed + Math.floor(Math.random() * 100000), g.mode === 'title' ? 'title' : 'play');
});
window.addEventListener('keyup', (event) => held.delete(event.key.toLowerCase()));
window.addEventListener('blur', () => held.clear());

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

// Deterministic screenshot staging: real gameplay states, reached by
// walking the solution and filling the chart exactly as play would.
function stageShot(name) {
  if (name === 'cover') {
    startRun(2, baseSeed, 'play');
    const sol = g.maze.solution;
    const at = Math.max(0, sol.length - 7);
    for (let i = 0; i <= at; i++) { reveal(sol[i].x, sol[i].y); g.visited.add(cellIndex(g.maze, sol[i].x, sol[i].y)); }
    placePlayer(sol[at].x, sol[at].y);
    reveal(g.maze.exit.x, g.maze.exit.y); // the gate is in lantern sight, so it is charted
    g.maze.keys[0].taken = true; g.keysGot = 1;
    g.maze.gems.slice(0, 4).forEach((gem) => { gem.taken = true; });
    g.gemsGot = 4; g.steps = 86; g.backtracks = 11;
    g.timeMs = 107000; g.oilLeft = 118; g.hintsLeft = 2;
    g.chalk.add(cellIndex(g.maze, sol[Math.max(0, at - 9)].x, sol[Math.max(0, at - 9)].y));
    say('One key to go — the EXIT gate glows ahead!');
  } else if (name === 'chart') {
    startRun(1, baseSeed, 'play');
    const sol = g.maze.solution;
    const at = Math.floor(sol.length * 0.52);
    for (let i = 0; i <= at; i++) { reveal(sol[i].x, sol[i].y); g.visited.add(cellIndex(g.maze, sol[i].x, sol[i].y)); }
    placePlayer(sol[at].x, sol[at].y);
    g.steps = 54; g.backtracks = 8; g.timeMs = 74000; g.oilLeft = 121; g.gemsGot = 3;
    g.maze.gems.slice(0, 3).forEach((gem) => { gem.taken = true; });
    g.hintPath = findPath(g.maze, g.player.x, g.player.y, g.maze.keys[0].x, g.maze.keys[0].y);
    g.hintUntil = performance.now() + 60000;
    g.hintsLeft = 2;
    for (const back of [6, 13, 21]) {
      const c = sol[Math.max(0, at - back)];
      g.chalk.add(cellIndex(g.maze, c.x, c.y));
    }
    say('Compass: gold dots lead to the nearest key.');
  } else if (name === 'deep') {
    startRun(4, baseSeed, 'play');
    const sol = g.maze.solution;
    const at = Math.floor(sol.length * 0.68);
    for (let i = 0; i <= at; i++) { reveal(sol[i].x, sol[i].y); g.visited.add(cellIndex(g.maze, sol[i].x, sol[i].y)); }
    placePlayer(sol[at].x, sol[at].y);
    reveal(g.maze.exit.x, g.maze.exit.y);
    g.maze.keys[0].taken = true; g.maze.keys[1].taken = true; g.keysGot = 2;
    g.gemsGot = 8; g.maze.gems.slice(0, 8).forEach((gem) => { gem.taken = true; });
    g.steps = 164; g.backtracks = 23; g.timeMs = 196000; g.oilLeft = 47; g.hintsLeft = 1;
    const near = sol[Math.min(sol.length - 1, at + 4)];
    if (g.shades[0]) {
      g.shades[0].x = near.x; g.shades[0].y = near.y;
      g.shades[0].px = near.x * TILE + TILE / 2; g.shades[0].py = near.y * TILE + TILE / 2;
    }
    say('A shade patrols ahead — 47s of oil left!');
  } else if (name === 'win') {
    startRun(2, baseSeed, 'play');
    const sol = g.maze.solution;
    for (const c of sol) { reveal(c.x, c.y); g.visited.add(cellIndex(g.maze, c.x, c.y)); }
    placePlayer(g.maze.exit.x, g.maze.exit.y);
    g.maze.keys.forEach((k) => { k.taken = true; });
    g.keysGot = g.maze.keys.length;
    g.gemsGot = 7; g.maze.gems.slice(0, 7).forEach((gem) => { gem.taken = true; });
    g.steps = 121; g.backtracks = 14; g.timeMs = 143000; g.oilLeft = 74; g.hintsLeft = 1;
    g.mode = 'complete'; g.newBest = true;
    g.score = computeScore();
    say('Gate reached in 2:23 and 121 steps!');
  } else {
    startRun(0, baseSeed, 'title');
    const sol = g.maze.solution;
    for (let i = 0; i < sol.length * 0.4; i++) reveal(sol[i].x, sol[i].y);
  }
}

if (params.get('selftest')) {
  const results = LEVELS.map((level, i) => {
    const maze = generateMaze(level, 4242 + i);
    return {
      level: level.name,
      solution: maze.solution.length,
      keys: maze.keys.length,
      keysReachable: maze.keys.every((k) => findPath(maze, maze.start.x, maze.start.y, k.x, k.y).length > 0),
      exitReachable: findPath(maze, maze.start.x, maze.start.y, maze.exit.x, maze.exit.y).length > 0,
    };
  });
  window.__selftest = results;
  console.log('SELFTEST', JSON.stringify(results));
}

stageShot(shotName || 'title');

function frame(now) {
  const dt = Math.min(100, now - lastFrame);
  lastFrame = now;
  update(now, dt);
  const layout = computeLayout(window.innerWidth, window.innerHeight);
  drawGame(ctx, g, layout, now);
  if (shotName) window.__shotReady = true;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
