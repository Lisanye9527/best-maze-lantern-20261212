# Lantern Deep

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) [![rank](https://make.fun/badge/best-maze-game-20261212-1200/Lisanye9527/best-maze-lantern-20261212/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) [![reward](https://make.fun/badge/best-maze-game-20261212-1200/Lisanye9527/best-maze-lantern-20261212/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

A maze game for make.fun: carry a lantern into a dark, shifting labyrinth,
find the keys that unseal the glowing way out, and get there before your
oil runs dry. The map on the right fills in as you explore — fog hides
everything your lantern has not touched.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any
static server). No network, no build step.

- **Move:** WASD or arrow keys. Hold **Shift** to dash (burns oil faster).
- **Mouse:** click a corridor to plant a waypoint flag; click near
  yourself to drop a chalk mark so dead ends stay marked.
- **Space / C:** chalk mark under your feet.
- **Q:** compass pulse — a ring of light briefly reveals the exit beacon
  and nearby keys on the map. Costs a little oil.
- **M:** mute. **R:** restart the level. **Enter:** start / next level.

## The descent

Each level is a fresh maze, larger and meaner than the last:

- Sealed exits need every brass key, hidden in dead ends.
- Oil is your clock: it drains as you walk, faster when you dash.
  Oil flasks refill it; gems are pure score.
- From level 2, wraith guards patrol the corridors. If one touches you
  it snuffs your lantern — you lose oil and wake at the entrance.
- From level 3, spike traps bite for oil and time.
- Every run is timed and counted: seconds, steps, keys, gems and a
  letter grade on the clear screen.

## Layout

- `main.ts` — Node 22 program: copies `game/` and `screenshots/` to the
  output directory (`MAKEFUN_OUTPUT_DIR` or `/output`) and writes
  `dossier.json` via `vendor/makefun-game.ts`.
- `game/` — the static game. Source is split by job under `game/src/`:
  `state.js` (game state and levels), `maze-gen.js` (seeded maze
  generation), `render.js` (canvas scene), `minimap.js` (fog-of-war
  map), `input.js` (keyboard and mouse), `audio.js` (synthesized
  WebAudio sounds), `main.js` (loop and wiring).
- `screenshots/` — real renders of the game (`?shot=1` … `?shot=4`
  deterministic demo scenes).

## License

MIT — see `LICENSE`.
