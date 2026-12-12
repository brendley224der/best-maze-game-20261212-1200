# Lanterndeep — chart the maze, reach the gate

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/brendley224der/best-maze-game-20261212-1200/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/brendley224der/best-maze-game-20261212-1200/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

An original lantern-lit maze game that plays offline in a desktop browser
from static files — no network requests, no libraries, keyboard and mouse.

## The game

You are the keeper of a dying lantern, five depths below a drowned city.
Each depth is a fresh labyrinth: explore it and your **chart fills in**
cell by cell as the fog lifts. Brass keys hide in the dead ends, and the
glowing **EXIT gate** stays locked until you hold every one. Every run is
**timed and step-counted**, with a best time kept per depth.

- **Five depths** — from the Drowned Steps (21×15, one key) to the Sunken
  Atlas (37×23, three keys, two shades). Bigger, darker, more locked.
- **A map that fills as you go** — the sidebar chart reveals corridors,
  keys, gems and the exit only once you have actually been near them,
  with a live "chart % filled" counter.
- **A way out worth finding** — a green portal gate labelled EXIT with its
  remaining locks, plus a compass arrow at the screen edge.
- **Wrong turns cost** — lantern oil burns down in real time; oil flasks
  (+25s) and chart-gems reward detours, backtracks are counted, and a
  shade's touch costs 12 seconds and sends you back to the steps.
- **Tools that change the route** — a limited compass (H) paints gold dots
  to the nearest key or the gate; chalk marks (C) tag dead ends you need
  not retry; click any corridor to walk there; Shift sprints.
- **Feel** — smooth cell-to-cell walking, a flickering lantern radius,
  bump shake on walls, synthesised WebAudio (footsteps, keys, the gate).

## Controls

| Input | Action |
| --- | --- |
| WASD / arrows | Walk (Shift sprints) |
| Click a corridor | Walk there |
| H | Compass hint (limited charges) |
| C | Chalk mark on/off |
| R | Restart depth |
| P / Esc | Pause |
| N | New maze, same depth |
| 1–5 | Choose depth |
| M | Mute |

## Play it

Serve `game/` with any static server and open `index.html`, for example:

```sh
cd game && python3 -m http.server 8080
```

Then open http://localhost:8080 in desktop Chrome.

Screenshots are staged deterministically with `?shot=cover|chart|deep|win`
(see `shots.json`); `?selftest=1` verifies every depth is solvable with
all keys reachable.

## Entry

Built for the [make.fun](https://make.fun) bounty
[best-maze-game-20261212-1200](https://make.fun/c/best-maze-game-20261212-1200)
("Make the best maze game"). `main.ts` copies `game/` and `screenshots/`
to `/output` and writes `dossier.json` with the kit's vendored library.
