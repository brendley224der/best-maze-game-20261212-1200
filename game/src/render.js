// Rendering: a lantern-lit maze on the left, and on the right the chart
// that fills as you explore, the clock, the step counter and the tools.
import { PALETTE, TILE, LEVELS } from './config.js';
import { DIRS, canGo, cellIndex } from './maze.js';

export function computeLayout(w, h) {
  const side = w >= 1080 ? 348 : 292;
  return { w, h, side, viewW: w - side, viewH: h, sideX: w - side };
}

function hash2(x, y) {
  let n = (x * 374761393 + y * 668265263) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

export function formatTime(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = 'left', weight = '700') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px Georgia, 'Times New Roman', serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

export function cameraFor(g, layout) {
  const mazeW = g.maze.cols * TILE, mazeH = g.maze.rows * TILE;
  const cx = g.player.px - layout.viewW / 2;
  const cy = g.player.py - layout.viewH / 2;
  return {
    x: mazeW <= layout.viewW ? (mazeW - layout.viewW) / 2 : Math.max(0, Math.min(mazeW - layout.viewW, cx)),
    y: mazeH <= layout.viewH ? (mazeH - layout.viewH) / 2 : Math.max(0, Math.min(mazeH - layout.viewH, cy)),
  };
}

function drawFloorAndWalls(ctx, g, cam, layout, now) {
  const { maze } = g;
  const x0 = Math.max(0, Math.floor(cam.x / TILE) - 1);
  const y0 = Math.max(0, Math.floor(cam.y / TILE) - 1);
  const x1 = Math.min(maze.cols - 1, Math.ceil((cam.x + layout.viewW) / TILE) + 1);
  const y1 = Math.min(maze.rows - 1, Math.ceil((cam.y + layout.viewH) / TILE) + 1);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const sx = x * TILE - cam.x, sy = y * TILE - cam.y;
    ctx.fillStyle = (x + y) % 2 ? PALETTE.floor : PALETTE.floorAlt;
    ctx.fillRect(sx, sy, TILE, TILE);
    if (hash2(x, y) > 0.72) {
      ctx.strokeStyle = 'rgba(10,14,26,0.35)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(sx + 8 + hash2(y, x) * 20, sy + TILE - 6);
      ctx.lineTo(sx + 16 + hash2(x, x) * 18, sy + 12);
      ctx.stroke();
    }
    if (g.chalk.has(cellIndex(maze, x, y))) drawChalk(ctx, sx, sy);
  }
  // Walls as raised stone: dark body, lit top edge, so corridors read instantly.
  ctx.lineCap = 'round';
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const sx = x * TILE - cam.x, sy = y * TILE - cam.y;
    for (const d of DIRS) {
      if (canGo(maze, x, y, d)) continue;
      const horiz = d.dy !== 0;
      const wx = horiz ? sx : sx + (d.dx > 0 ? TILE : 0);
      const wy = horiz ? sy + (d.dy > 0 ? TILE : 0) : sy;
      ctx.strokeStyle = PALETTE.wallDark;
      ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.lineTo(horiz ? wx + TILE : wx, horiz ? wy : wy + TILE);
      ctx.stroke();
      ctx.strokeStyle = PALETTE.wall;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(wx, wy - 1);
      ctx.lineTo(horiz ? wx + TILE : wx, horiz ? wy - 1 : wy + TILE);
      ctx.stroke();
      ctx.strokeStyle = PALETTE.wallTop;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(wx, wy - 4);
      ctx.lineTo(horiz ? wx + TILE : wx, horiz ? wy - 4 : wy + TILE);
      ctx.stroke();
    }
  }
  drawHintPath(ctx, g, cam, now);
}

function drawChalk(ctx, sx, sy) {
  ctx.strokeStyle = PALETTE.chalk;
  ctx.lineWidth = 3;
  ctx.globalAlpha = 0.85;
  ctx.beginPath();
  ctx.moveTo(sx + 13, sy + 13); ctx.lineTo(sx + TILE - 13, sy + TILE - 13);
  ctx.moveTo(sx + TILE - 13, sy + 13); ctx.lineTo(sx + 13, sy + TILE - 13);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function drawHintPath(ctx, g, cam, now) {
  if (!g.hintPath.length || now > g.hintUntil) return;
  const pulse = 0.65 + 0.35 * Math.sin(now / 160);
  ctx.fillStyle = PALETTE.gold;
  for (const c of g.hintPath) {
    const sx = c.x * TILE + TILE / 2 - cam.x;
    const sy = c.y * TILE + TILE / 2 - cam.y;
    ctx.globalAlpha = pulse;
    ctx.beginPath(); ctx.arc(sx, sy, 5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawKey(ctx, sx, sy, now, scale = 1) {
  ctx.save();
  ctx.translate(sx, sy + Math.sin(now / 300 + sx) * 2);
  ctx.scale(scale, scale);
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(-6, 0, 7, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(15, 0); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(10, 7); ctx.moveTo(15, 0); ctx.lineTo(15, 8); ctx.stroke();
  ctx.restore();
}

function drawGem(ctx, sx, sy, now) {
  const bob = Math.sin(now / 260 + sx * 0.1) * 2.5;
  ctx.save();
  ctx.translate(sx, sy + bob);
  ctx.fillStyle = PALETTE.teal;
  ctx.beginPath();
  ctx.moveTo(0, -11); ctx.lineTo(8, -2); ctx.lineTo(0, 12); ctx.lineTo(-8, -2);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.moveTo(0, -11); ctx.lineTo(4, -3); ctx.lineTo(0, 2); ctx.lineTo(-4, -3);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawOil(ctx, sx, sy, now) {
  ctx.save();
  ctx.translate(sx, sy + Math.sin(now / 320 + sy) * 1.5);
  ctx.fillStyle = PALETTE.ember;
  roundRect(ctx, -6, -4, 12, 15, 4); ctx.fill();
  ctx.fillStyle = PALETTE.parchment;
  ctx.fillRect(-3, -10, 6, 6);
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath(); ctx.arc(0, 4, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawExitGate(ctx, g, cam, now) {
  const { exit } = g.maze;
  const sx = exit.x * TILE - cam.x, sy = exit.y * TILE - cam.y;
  const cx = sx + TILE / 2;
  const glow = ctx.createRadialGradient(cx, sy + TILE / 2, 4, cx, sy + TILE / 2, 62);
  glow.addColorStop(0, 'rgba(125,255,176,0.55)');
  glow.addColorStop(1, 'rgba(125,255,176,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - 62, sy + TILE / 2 - 62, 124, 124);
  // Stone arch with a swirling green doorway: the way out, unmistakable.
  ctx.fillStyle = '#2c4a3a';
  roundRect(ctx, sx + 4, sy + 2, TILE - 8, TILE - 2, 16); ctx.fill();
  const swirl = ctx.createLinearGradient(sx, sy, sx, sy + TILE);
  swirl.addColorStop(0, '#baffd2'); swirl.addColorStop(0.55, PALETTE.exit); swirl.addColorStop(1, '#1d9e63');
  ctx.fillStyle = swirl;
  roundRect(ctx, sx + 10, sy + 8, TILE - 20, TILE - 10, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(cx, sy + TILE / 2 + 2, 8 + Math.sin(now / 240) * 2, now / 500, now / 500 + 4.2);
  ctx.stroke();
  const locksLeft = g.maze.keys.length - g.keysGot;
  text(ctx, locksLeft > 0 ? `EXIT · ${locksLeft} LOCK${locksLeft > 1 ? 'S' : ''}` : 'EXIT — OPEN!', cx, sy - 12, 14, PALETTE.exit, 'center', '900');
  for (let i = 0; i < locksLeft; i++) drawKey(ctx, cx - (locksLeft - 1) * 11 + i * 22, sy + TILE / 2 + 4, now, 0.62);
}

function drawKeeper(ctx, g, cam, now) {
  const sx = g.player.px - cam.x, sy = g.player.py - cam.y;
  const bob = g.moving ? Math.abs(Math.sin(now / 70)) * 2.4 : Math.sin(now / 480) * 0.8;
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.ellipse(sx, sy + 15, 13, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#14665e';
  ctx.beginPath();
  ctx.moveTo(sx - 12, sy + 15 - bob);
  ctx.quadraticCurveTo(sx - 13, sy - 8 - bob, sx, sy - 15 - bob);
  ctx.quadraticCurveTo(sx + 13, sy - 8 - bob, sx + 12, sy + 15 - bob);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f2c99a';
  ctx.beginPath(); ctx.arc(sx, sy - 7 - bob, 7.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#0d4a44';
  ctx.beginPath(); ctx.arc(sx, sy - 10 - bob, 8.5, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillRect(sx - 9, sy - 11 - bob, 18, 3.5);
  const lx = sx + g.player.face * 15, ly = sy + 3 - bob;
  ctx.strokeStyle = PALETTE.brass; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(sx + g.player.face * 8, sy - 2 - bob); ctx.lineTo(lx, ly - 7); ctx.stroke();
  ctx.fillStyle = '#3a2a12';
  roundRect(ctx, lx - 5, ly - 7, 10, 13, 2); ctx.fill();
  ctx.fillStyle = '#ffd97a';
  ctx.beginPath(); ctx.arc(lx, ly, 3.6 + Math.sin(now / 90) * 0.5, 0, Math.PI * 2); ctx.fill();
}

function drawShade(ctx, shade, cam, now) {
  const sx = shade.px - cam.x, sy = shade.py - cam.y;
  const wob = Math.sin(now / 200 + shade.seed) * 3;
  ctx.fillStyle = 'rgba(139,92,246,0.28)';
  ctx.beginPath(); ctx.arc(sx, sy + wob, 24, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#4c2a85';
  ctx.beginPath();
  ctx.arc(sx, sy - 4 + wob, 13, Math.PI, 0);
  ctx.lineTo(sx + 13, sy + 13 + wob);
  for (let i = 0; i < 4; i++) ctx.lineTo(sx + 7 - i * 6.5, sy + 8 + wob + (i % 2) * 5);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e9d5ff';
  ctx.beginPath(); ctx.arc(sx - 5, sy - 5 + wob, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(sx + 5, sy - 5 + wob, 2.6, 0, Math.PI * 2); ctx.fill();
}

function drawLanternDark(ctx, g, cam, layout, now) {
  const sx = g.player.px - cam.x, sy = g.player.py - cam.y;
  const flicker = Math.sin(now / 110) * 8 + Math.sin(now / 47) * 4;
  const radius = 310 + flicker + Math.min(60, g.oilLeft * 0.25);
  const grad = ctx.createRadialGradient(sx, sy, radius * 0.32, sx, sy, radius * 1.55);
  grad.addColorStop(0, 'rgba(4,6,14,0)');
  grad.addColorStop(0.62, 'rgba(4,6,14,0.20)');
  grad.addColorStop(1, 'rgba(3,5,12,0.52)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, layout.viewW, layout.viewH);
  const warm = ctx.createRadialGradient(sx, sy, 6, sx, sy, radius * 0.8);
  warm.addColorStop(0, 'rgba(255,196,86,0.20)');
  warm.addColorStop(1, 'rgba(255,196,86,0)');
  ctx.fillStyle = warm;
  ctx.fillRect(0, 0, layout.viewW, layout.viewH);
}

function drawExitCompass(ctx, g, cam, layout) {
  const ex = g.maze.exit.x * TILE + TILE / 2 - cam.x;
  const ey = g.maze.exit.y * TILE + TILE / 2 - cam.y;
  if (ex > 30 && ex < layout.viewW - 30 && ey > 30 && ey < layout.viewH - 30) return;
  const px = g.player.px - cam.x, py = g.player.py - cam.y;
  const ang = Math.atan2(ey - py, ex - px);
  const ax = Math.max(34, Math.min(layout.viewW - 34, px + Math.cos(ang) * 150));
  const ay = Math.max(34, Math.min(layout.viewH - 34, py + Math.sin(ang) * 150));
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(ang);
  ctx.fillStyle = PALETTE.exit;
  ctx.beginPath();
  ctx.moveTo(16, 0); ctx.lineTo(-8, -9); ctx.lineTo(-3, 0); ctx.lineTo(-8, 9);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  const cells = Math.abs(g.maze.exit.x - g.player.x) + Math.abs(g.maze.exit.y - g.player.y);
  text(ctx, `EXIT ${cells}`, ax, ay + 24, 12, PALETTE.exit, 'center', '900');
}

function drawMinimap(ctx, g, x, y, w, h, now) {
  const { maze } = g;
  ctx.fillStyle = '#0d1526';
  roundRect(ctx, x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 10); ctx.stroke();
  const cw = w / maze.cols, ch = h / maze.rows;
  for (let cy = 0; cy < maze.rows; cy++) for (let cx = 0; cx < maze.cols; cx++) {
    if (!g.explored.has(cellIndex(maze, cx, cy))) continue;
    ctx.fillStyle = '#33507f';
    ctx.fillRect(x + cx * cw + 0.5, y + cy * ch + 0.5, cw - 1, ch - 1);
  }
  ctx.strokeStyle = '#16233f';
  ctx.lineWidth = Math.max(1.4, cw * 0.24);
  for (let cy = 0; cy < maze.rows; cy++) for (let cx = 0; cx < maze.cols; cx++) {
    if (!g.explored.has(cellIndex(maze, cx, cy))) continue;
    for (const d of DIRS) {
      if (canGo(maze, cx, cy, d)) continue;
      ctx.beginPath();
      ctx.moveTo(x + cx * cw + (d.dx > 0 ? cw : 0), y + cy * ch + (d.dy > 0 ? ch : 0));
      ctx.lineTo(x + cx * cw + (d.dy !== 0 ? cw : d.dx > 0 ? cw : 0), y + cy * ch + (d.dx !== 0 ? ch : d.dy > 0 ? ch : 0));
      ctx.stroke();
    }
  }
  const dot = (cx, cy, color, r) => {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(x + (cx + 0.5) * cw, y + (cy + 0.5) * ch, r, 0, Math.PI * 2); ctx.fill();
  };
  for (const k of maze.keys) if (!k.taken && g.explored.has(cellIndex(maze, k.x, k.y))) dot(k.x, k.y, PALETTE.gold, 3.4);
  for (const gem of maze.gems) if (!gem.taken && g.explored.has(cellIndex(maze, gem.x, gem.y))) dot(gem.x, gem.y, PALETTE.teal, 2.2);
  if (g.explored.has(cellIndex(maze, maze.exit.x, maze.exit.y))) {
    const pulse = 4.6 + Math.sin(now / 200) * 1.4;
    dot(maze.exit.x, maze.exit.y, PALETTE.exit, pulse);
    text(ctx, 'EXIT', x + (maze.exit.x + 0.5) * cw, y + maze.exit.y * ch - 7, 10, PALETTE.exit, 'center', '900');
  }
  dot(g.player.x, g.player.y, '#ffffff', 4);
  dot(g.player.x, g.player.y, PALETTE.gold, 2.6);
  const pct = Math.round((g.explored.size / (maze.cols * maze.rows)) * 100);
  text(ctx, `CHART ${pct}% FILLED`, x + w / 2, y + h + 15, 13, PALETTE.parchment, 'center', '900');
}

function drawButton(ctx, g, id, x, y, w, h, label, accent) {
  ctx.fillStyle = accent ? '#274b3f' : '#1a2745';
  roundRect(ctx, x, y, w, h, 9); ctx.fill();
  ctx.strokeStyle = accent ? PALETTE.exit : PALETTE.panelEdge;
  ctx.lineWidth = 1.6;
  roundRect(ctx, x, y, w, h, 9); ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, 14.5, PALETTE.parchment, 'center', '800');
  g.buttons.push({ id, x, y, w, h });
}

function drawSidebar(ctx, g, layout, now) {
  const x = layout.sideX, w = layout.side;
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(x, 0, w, layout.h);
  ctx.fillStyle = PALETTE.gold;
  ctx.fillRect(x, 0, 3, layout.h);
  const pad = 20, inner = w - pad * 2;
  text(ctx, 'LANTERNDEEP', x + pad, 34, 27, PALETTE.gold, 'left', '900');
  text(ctx, LEVELS[g.levelIdx].name, x + pad, 62, 15.5, PALETTE.parchment, 'left', '700');
  // Timed and counted: the run's two numbers, big enough to read at a glance.
  ctx.fillStyle = '#0d1526';
  roundRect(ctx, x + pad, 80, inner, 88, 12); ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge; roundRect(ctx, x + pad, 80, inner, 88, 12); ctx.stroke();
  text(ctx, 'TIME', x + pad + 16, 99, 12, PALETTE.dim, 'left', '900');
  text(ctx, formatTime(g.timeMs), x + pad + 16, 126, 34, '#ffffff', 'left', '900');
  text(ctx, 'STEPS', x + pad + inner / 2 + 8, 99, 12, PALETTE.dim, 'left', '900');
  text(ctx, String(g.steps), x + pad + inner / 2 + 8, 126, 34, '#ffffff', 'left', '900');
  const best = g.best[g.levelIdx];
  text(ctx, best ? `BEST ${formatTime(best.time)} · ${best.steps} steps` : 'BEST — not charted yet', x + pad + 16, 155, 12.5, PALETTE.dim, 'left', '700');
  // Lantern oil: the cost of a wrong turn.
  text(ctx, 'LANTERN OIL', x + pad, 186, 12, PALETTE.dim, 'left', '900');
  text(ctx, `${Math.ceil(g.oilLeft)}s`, x + pad + inner, 186, 13, g.oilLeft < 25 ? PALETTE.danger : PALETTE.gold, 'right', '900');
  ctx.fillStyle = '#0d1526';
  roundRect(ctx, x + pad, 198, inner, 14, 7); ctx.fill();
  const frac = Math.max(0, Math.min(1, g.oilLeft / LEVELS[g.levelIdx].oil));
  ctx.fillStyle = g.oilLeft < 25 ? PALETTE.danger : PALETTE.ember;
  if (frac > 0.01) { roundRect(ctx, x + pad + 2, 200, (inner - 4) * frac, 10, 5); ctx.fill(); }
  // Keys and gems.
  let kx = x + pad + 14;
  text(ctx, 'KEYS', x + pad, 236, 12, PALETTE.dim, 'left', '900');
  for (let i = 0; i < g.maze.keys.length; i++) {
    ctx.globalAlpha = i < g.keysGot ? 1 : 0.28;
    drawKey(ctx, kx + 52 + i * 34, 236, now, 0.85);
    ctx.globalAlpha = 1;
  }
  text(ctx, `${g.keysGot}/${g.maze.keys.length}`, kx + 52 + g.maze.keys.length * 34 + 6, 236, 16, PALETTE.gold, 'left', '900');
  text(ctx, `GEMS  ◆ ${g.gemsGot}/${g.maze.gems.length}`, x + pad + inner, 236, 15, PALETTE.teal, 'right', '900');
  const mapH = Math.min(228, inner * g.maze.rows / g.maze.cols);
  drawMinimap(ctx, g, x + pad, 256, inner, mapH, now);
  const by = 256 + mapH + 32;
  const bw = (inner - 10) / 2;
  drawButton(ctx, g, 'hint', x + pad, by, bw, 40, `Compass H · ${g.hintsLeft}`, g.hintsLeft > 0);
  drawButton(ctx, g, 'chalk', x + pad + bw + 10, by, bw, 40, 'Chalk X · C', false);
  drawButton(ctx, g, 'restart', x + pad, by + 50, bw, 40, 'Restart · R', false);
  drawButton(ctx, g, 'pause', x + pad + bw + 10, by + 50, bw, 40, g.mode === 'pause' ? 'Resume · P' : 'Pause · P', false);
  const helpY = by + 112;
  const lines = [
    'WASD / arrows — walk (Shift sprints)',
    'Click a corridor — walk there',
    'Find every brass key, then the EXIT gate.',
    'A shade touch costs 12s of oil.',
    'M sound · N new maze · 1–5 depth',
  ];
  lines.forEach((line, i) => text(ctx, line, x + pad, helpY + i * 21, 13.5, PALETTE.dim, 'left', '600'));
  if (g.message && now < g.messageUntil) {
    ctx.fillStyle = 'rgba(13,21,38,0.94)';
    roundRect(ctx, x + pad, layout.h - 58, inner, 42, 10); ctx.fill();
    ctx.strokeStyle = PALETTE.gold; roundRect(ctx, x + pad, layout.h - 58, inner, 42, 10); ctx.stroke();
    text(ctx, g.message, x + w / 2, layout.h - 36, 14.5, PALETTE.parchment, 'center', '800');
  }
}

function drawOverlayPanel(ctx, layout, title, titleColor) {
  ctx.fillStyle = 'rgba(5,8,16,0.72)';
  ctx.fillRect(0, 0, layout.viewW, layout.viewH);
  const pw = Math.min(620, layout.viewW - 60), ph = Math.min(520, layout.viewH - 70);
  const px = (layout.viewW - pw) / 2, py = (layout.viewH - ph) / 2;
  ctx.fillStyle = 'rgba(18,26,46,0.97)';
  roundRect(ctx, px, py, pw, ph, 20); ctx.fill();
  ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = 2.5;
  roundRect(ctx, px, py, pw, ph, 20); ctx.stroke();
  text(ctx, title, layout.viewW / 2, py + 52, 42, titleColor, 'center', '900');
  return { px, py, pw, ph, cx: layout.viewW / 2 };
}

function drawTitle(ctx, g, layout) {
  const p = drawOverlayPanel(ctx, layout, 'LANTERNDEEP', PALETTE.gold);
  text(ctx, 'Chart the maze. Find the keys. Reach the gate.', p.cx, p.py + 92, 18, PALETTE.parchment, 'center', '700');
  const rows = [
    '🗺  Your chart fills in as you explore — fog lifts cell by cell.',
    '🗝  Brass keys hide in dead ends; the EXIT gate needs every one.',
    '⏱  Every run is timed and step-counted. Beat your best.',
    '🕯  Lantern oil burns down; flasks and gems reward detours.',
    '👻  Shades patrol the deep — a touch costs 12 seconds of oil.',
  ];
  rows.forEach((row, i) => text(ctx, row, p.px + 42, p.py + 140 + i * 34, 16.5, PALETTE.dim, 'left', '600'));
  text(ctx, 'Choose a depth (or press Enter):', p.cx, p.py + 330, 15, PALETTE.parchment, 'center', '800');
  const bw = (p.pw - 80 - 32) / 5;
  for (let i = 0; i < LEVELS.length; i++) {
    drawButton(ctx, g, `level${i}`, p.px + 40 + i * (bw + 8), p.py + 352, bw, 52, `${i + 1}`, i === g.levelIdx);
    text(ctx, ['Steps', 'Moss', 'Brass', 'Vaults', 'Atlas'][i], p.px + 40 + i * (bw + 8) + bw / 2, p.py + 392, 12, PALETTE.dim, 'center', '700');
  }
  drawButton(ctx, g, 'start', p.cx - 150, p.py + 428, 300, 54, '▶  Begin the descent', true);
  text(ctx, 'WASD / arrows walk · click a corridor to walk there · H compass · C chalk', p.cx, p.py + 502, 13, PALETTE.dim, 'center', '600');
}

function drawEndPanel(ctx, g, layout, now) {
  const won = g.mode === 'complete' || g.mode === 'campaign';
  const title = g.mode === 'campaign' ? 'THE ATLAS IS YOURS' : won ? 'GATE REACHED!' : g.mode === 'pause' ? 'PAUSED' : 'THE LANTERN DIES';
  const p = drawOverlayPanel(ctx, layout, title, won ? PALETTE.exit : g.mode === 'pause' ? PALETTE.parchment : PALETTE.danger);
  if (g.mode === 'pause') {
    text(ctx, 'The maze waits. Your chart, clock and steps are kept.', p.cx, p.py + 110, 17, PALETTE.dim, 'center', '600');
    drawButton(ctx, g, 'resume', p.cx - 140, p.py + 170, 280, 54, 'Resume · P', true);
    drawButton(ctx, g, 'restart', p.cx - 140, p.py + 240, 280, 54, 'Restart depth · R', false);
    drawButton(ctx, g, 'title', p.cx - 140, p.py + 310, 280, 54, 'Title screen', false);
    return;
  }
  const stats = [
    ['Time', formatTime(g.timeMs)],
    ['Steps taken', String(g.steps)],
    ['Backtracks', String(g.backtracks)],
    ['Chart filled', `${Math.round((g.explored.size / (g.maze.cols * g.maze.rows)) * 100)}%`],
    ['Gems', `${g.gemsGot} / ${g.maze.gems.length}`],
    ['Oil to spare', `${Math.max(0, Math.ceil(g.oilLeft))}s`],
    ['Score', String(g.score)],
  ];
  stats.forEach(([label, value], i) => {
    text(ctx, label, p.cx - 170, p.py + 118 + i * 36, 17, PALETTE.dim, 'left', '700');
    text(ctx, value, p.cx + 170, p.py + 118 + i * 36, 19, '#ffffff', 'right', '900');
  });
  if (g.newBest) text(ctx, '★ NEW BEST FOR THIS DEPTH ★', p.cx, p.py + 118 + stats.length * 36 + 8, 17, PALETTE.gold, 'center', '900');
  const by = p.py + p.ph - 78;
  if (won && g.levelIdx < LEVELS.length - 1) {
    drawButton(ctx, g, 'next', p.cx - 310, by, 300, 54, 'Descend deeper ▶', true);
    drawButton(ctx, g, 'restart', p.cx + 10, by, 300, 54, 'Replay depth · R', false);
  } else {
    drawButton(ctx, g, 'restart', p.cx - 310, by, 300, 54, won ? 'Play again · R' : 'Try again · R', true);
    drawButton(ctx, g, 'title', p.cx + 10, by, 300, 54, 'Title screen', false);
  }
  void now;
}

export function drawGame(ctx, g, layout, now) {
  g.buttons = [];
  ctx.fillStyle = PALETTE.ink;
  ctx.fillRect(0, 0, layout.w, layout.h);
  const cam = cameraFor(g, layout);
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, layout.viewW, layout.viewH); ctx.clip();
  if (g.shakeUntil > now) ctx.translate((Math.random() - 0.5) * 7, (Math.random() - 0.5) * 7);
  drawFloorAndWalls(ctx, g, cam, layout, now);
  for (const gem of g.maze.gems) if (!gem.taken) drawGem(ctx, gem.x * TILE + TILE / 2 - cam.x, gem.y * TILE + TILE / 2 - cam.y, now);
  for (const oil of g.maze.oils) if (!oil.taken) drawOil(ctx, oil.x * TILE + TILE / 2 - cam.x, oil.y * TILE + TILE / 2 - cam.y, now);
  for (const key of g.maze.keys) if (!key.taken) drawKey(ctx, key.x * TILE + TILE / 2 - cam.x, key.y * TILE + TILE / 2 - cam.y, now, 1.15);
  drawExitGate(ctx, g, cam, now);
  for (const shade of g.shades) drawShade(ctx, shade, cam, now);
  drawKeeper(ctx, g, cam, now);
  drawLanternDark(ctx, g, cam, layout, now);
  drawExitCompass(ctx, g, cam, layout);
  ctx.restore();
  drawSidebar(ctx, g, layout, now);
  if (g.mode === 'title') drawTitle(ctx, g, layout);
  else if (g.mode !== 'play') drawEndPanel(ctx, g, layout, now);
  if (g.flashUntil > now) {
    ctx.fillStyle = `rgba(255,93,115,${0.24 * (g.flashUntil - now) / 350})`;
    ctx.fillRect(0, 0, layout.viewW, layout.viewH);
  }
}
