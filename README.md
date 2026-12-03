[![bounty](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/tqphuong/best-racing-game-20261202-2000/rank.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/tqphuong/best-racing-game-20261202-2000/reward.svg)](https://make.fun/c/best-racing-game-20261202-2000)

# Copperline Rush

A desert grand prix for the [best racing game bounty](https://make.fun/c/best-racing-game-20261202-2000): race 3 laps of the Copper Canyon Circuit against three rivals, in a top-down 2D canvas game that runs entirely offline from static files.

**Play it:** serve `game/` with any static server (`node serve.ts`, then http://localhost:8080) and drive with arrow keys or WASD — Space to drift, P to pause, R to restart, M to mute.

**The game:** a closed-loop canyon circuit with a long main straight, a tight hairpin that punishes late braking, a fast top bowl and a pair of S-curves. Four cars with different silhouettes and pace — you in the gold wedge against Mara Voss, Jin Park and Tessa Lark, with rubber-band AI that keeps the field close to the flag. Drift through corners and the tail steps out with smoke and skid marks; run wide and the dirt scrubs your speed; scrape the wall and you throw sparks.

**What you see:** a lap counter, a big speed readout in km/h, live position, a minimap, last/best lap times, a 3-light countdown start and a chequered-flag results table.

**Tech:** plain ES modules, no library, no build step, no network request. All art is drawn in code and all sound is synthesised with WebAudio — nothing is copied from any commercial game.

- `game/src/track.js` — the circuit: control points, Catmull-Rom centreline, lap position
- `game/src/car.js` — arcade physics with drift, off-track grip and wall scrapes
- `game/src/ai.js` — rival drivers with braking nerve and rubber-banding
- `game/src/race.js` — laps, checkpoints, timing and standings
- `game/src/render.js` — canyon, asphalt, curbs, cars and particles
- `game/src/hud.js` — lap counter, speed, minimap, menus and results
- `game/src/audio.js` — synthesised engine, skid and countdown sounds
- `game/src/shots.js` — deterministic screenshot poses (`?shot=start|race|finish`)
- `game/src/main.js` — the game loop and state machine

Built with [make.fun](https://make.fun/r/3ccwy03x).
