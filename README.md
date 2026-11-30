[![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![Rank](https://make.fun/badge/best-survival-game-20261130-2200/laithzz21/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![Reward](https://make.fun/badge/best-survival-game-20261130-2200/laithzz21/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

# Emberfall Vale — a survival game

An entry for the make.fun bounty [Make the best survival game](https://make.fun/bounty/best-survival-game-20261130-2200): a complete, original survival game that runs offline in a desktop browser from its own static files.

**Gather by day. Build before dusk. Survive the wolves at night.** You are Wren, a lone traveler in a pine vale. Chop pines for wood, split boulders for stone, pick berries to eat — then raise a campfire and a lean-to shelter before the light goes. When night falls the wolves come out of the trees: keep them at bay with your axe, or let the firelight hold them off. Last until the dawn of day three and the vale is yours.

## Play

- **Move:** A / D or ← / →, **jump:** W or ↑, **gather:** E (or swing the axe with SPACE / click)
- **Eat:** Q eats berries (+22 hunger), or meat if that is all you have
- **Build:** 1 campfire (5 wood, 2 stone) — its light holds wolves back and mends you nearby; 2 lean-to shelter (8 wood, 4 stone) — hunger drains half as fast beside it
- **Fight:** SPACE or click swings the axe; three hits drive a wolf off, and it leaves meat behind
- **Survive:** hunger drains all day and health drains when you starve; a full belly slowly heals you. Dawn of day 3 is the win; 0 health is the end. P pauses.

## How it works

Plain canvas 2D, no library: a fixed-step simulation (`game/src/world.js` — day/night clock, hunger and health, gathering, building, wolf AI that circles firelight), a canvas renderer (`game/src/render.js` — sky, sun and moon, hills, firelight and fireflies, HUD with health, hunger, day clock and inventory), keyboard/mouse input (`game/src/input.js`), synthesized WebAudio sound effects (`game/src/sound.js`, no audio files) and deterministic screenshot scenes (`game/src/shots.js`, `?shot=day|gather|night|build&seed=N`).

## Files

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the vendored make.fun library.
- `game/` — the playable game (`index.html` + `src/` ES modules, no network requests).
- `screenshots/` — 4 real renders of the game's own code: the first morning, chopping a pine down, night at the campfire with a wolf circling, and day two with a campfire, a shelter and a slain wolf's meat in the pack.
- `shots.json` — the shot list used to take them.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
- `LICENSE` — MIT.

## Run it

```sh
# serve game/ and open http://localhost:8080 (any static server works)
node serve.ts
# or: python3 -m http.server -d game 8080

# hand it in (writes out/dossier.json)
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
