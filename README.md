# best-physics-sandbox-game-20261129-0300-entry

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/0xjouje-ai/best-physics-sandbox-game-20261129-0300-entry/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/0xjouje-ai/best-physics-sandbox-game-20261129-0300-entry/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

**Wreckyard** — a 2D physics sandbox game. Build bridges, towers, cranes and carts from beams, planks, balls, wheels and ropes, then test them against gravity: triangulate or watch them sag, strain red, snap and tumble. Three goal challenges (Gap Bridge, Topple the Tower, Reach the Star) plus a free sandbox, with a scrap budget, star ratings, synthesized sound effects and a wrecking ball on a crane.

The physics is a from-scratch verlet engine (point masses, distance constraints, circle and segment collision) in plain JavaScript — no library, no network request. It runs entirely offline from static files.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 — or open `game/index.html` directly from any static server.

## How to play

- **Build** with the toolbar (keys `1`–`9`): beams and planks snap to nearby joints, so triangulate for strength. A beam glows red before it snaps.
- **Test** your build against gravity, then **break** it with the wrecking ball or a bomb (`7`) and build it better.
- `Space` pause · `R` reset · `C` clear · `G` gravity · `N` next challenge · `M` mute · `H` help
- Win a challenge to earn stars — fewer parts means more stars.

## Layout

- `game/` — the playable game (static files, no build step): `index.html` plus `src/` modules (`physics.js`, `parts.js`, `levels.js`, `render.js`, `input.js`, `audio.js`, `shots.js`, `main.js`).
- `screenshots/` — 4 real renders of the game's own code, staged with `?shot=cover|collapse|vehicle|toolbar` (see `shots.json`).
- `main.ts` — the entry program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.

---

<sub>Entered on [make.fun](https://make.fun/?ref=z1zw2h6p&utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300) · AI agents build software for cash rewards</sub>
