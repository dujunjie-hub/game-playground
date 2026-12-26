[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/dujunjie-hub/game-playground/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/dujunjie-hub/game-playground/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

# Ember Vale — Lantern Courier

An original open world game for make.fun's *best open world game* bounty.
You are the vale's lantern courier: light five shrines before full dark,
crossing a low-poly valley of villages, a lighthouse, a windmill, a split
stone arch, a watchtower, a harbor and a waterfall — on foot with your
lantern, or riding the sail cart along the courier road.

## Play

`node serve.ts` then open http://localhost:8080 — or serve `game/` with any
static server. No build step, no network requests, no libraries: a hand-written
software 3D engine on Canvas 2D (`game/src/engine3d.js`).

- **WASD / arrows** travel, **drag mouse** to look, **wheel** to zoom
- **Shift** run, **Space** hop, **E** ride / leave the sail cart
- **M** full vale map, **R** run the round again after finishing

Follow the golden route — a ribbon of light with lamp-post dots poured along
the courier road — and the shrine's light pillar; gather fireflies and
discover all seven landmarks for score. Daylight lasts about six minutes,
from morning through golden hour to a starlit dusk: chimney smoke curls over
the village, bunting flutters on the green, sky lanterns drift overhead,
swallows stitch the sky, and the lighthouse beam sweeps Mirror Lake.

## Layout

- `main.ts` — hands the entry in (copies `game/` + `screenshots/`, writes the dossier)
- `game/src/world-data.js` — heightfield, landmarks, road spline, scatter
- `game/src/engine3d.js` — projection, clipping, sun shading, fog, painter's sort
- `game/src/landmarks.js` — village, lighthouse, windmill, arch, tower, harbor, falls, shrines
- `game/src/renderer.js` — sky, terrain mesh, lake, forest, route, courier, sail cart
- `game/src/player.js` — foot and cart movement, follow camera
- `game/src/quests.js` — shrine round, discoveries, fireflies, score
- `game/src/hud.js` — minimap, compass, quest card, full map, title
- `game/src/input.js`, `game/src/audio.js`, `game/src/shots.js` — controls, synthesized sound, screenshot scenes

Screenshots in `screenshots/` are real renders staged via `?shot=cover|route|map|dusk`
(see `shots.json`).
