# EMBERFALL: Seven Nights on the Ashen Coast

[![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/Agus12341/survival-game/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/Agus12341/survival-game/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

A complete, original survival game built for the [make.fun best survival game bounty](https://make.fun/bounty/best-survival-game-20261130-2200). It plays offline in a desktop browser from its own files - no network, no libraries, no build step.

## The game

You are Mara, a shipwrecked keeper on a volcanic ash island. Survive **7 nights**: gather by day, build by dusk, and hold the fire through the night.

- **Day/night cycle** - 90-second days, 60-second nights. Days are golden and safe-ish; nights are dark blue, lit only by firelight, and the ash-wolves come out.
- **Gathering** - wood from ash-pines, stone from boulders, fiber from ash-grass, berries from bushes. Nodes deplete and regrow.
- **Crafting** - campfire (light + a safety radius wolves will not cross), shelter (heal at dawn, +25 max health), spear (fight back), torch (portable light), snare (passive food every dawn). Every craft spends one resource to save another: wood for fire vs wood for shelter is the choice the game turns on.
- **Hunger and health** - hunger drains faster at night; eat berries raw or cook them at the fire for a proper meal. Wolves bite, starvation drains health, shelter and cooked food restore it.
- **Threats** - ash-wolves with ember eyes spawn at dusk, chase, and circle the fire; a lone ember-bear hunts from night 4. A howl warns you before they arrive. Pale deer roam by day - food, if you can land a spear thrust.
- **Weather** - drifting ashfall, wind-shifted embers, fog at dawn. Synthesized WebAudio: fire crackle, wolf howls, gather thunks, craft chimes, a dawn chord.

Win by surviving night 7. Lose when your health reaches zero.

## Controls

WASD / arrows to move, mouse to aim, click or E to gather, Q for the craft menu (1-5 to build), F to eat a berry, C to cook at a lit campfire, Space to thrust the spear, P to pause, M to mute, R to restart.

## Play it

Serve `game/` with any static server and open `game/index.html`, or open the file directly:

```sh
cd game && python3 -m http.server 8080
# open http://localhost:8080
```

## Screenshots

Real renders of the game's own code, taken in headless Chrome from deterministic `?shot=` states (`game/src/shots.js`):

1. `screenshots/1-day.jpg` - bright day: Mara gathering wood, campfire and shelter built, a wolf watching from the treeline.
2. `screenshots/2-night.jpg` - night 3: campfire glow, three ash-wolves closing in, spear ready, hunger low.
3. `screenshots/3-craft.jpg` - the crafting panel at dusk, gathered stacks, a snare built.
4. `screenshots/4-dawn.jpg` - dawn after night 7: "SEVEN NIGHTS SURVIVED", final score, camp standing.

## Source layout

One job per file, named for what it does, under `game/src/`:

| File | Job |
| --- | --- |
| `config.js` | canvas/world size, tuning numbers, palette |
| `random.js` | seeded RNG (mulberry32) |
| `world.js` | island generation, gather nodes, regrow |
| `daynight.js` | day/night cycle, sun/moon dial, light level |
| `player.js` | Mara: movement, health, hunger, inventory, eating, spear |
| `creatures.js` | wolf AI, ember-bear, deer |
| `gather.js` | gathering, pickup popups, depletion |
| `craft.js` | recipes, costs, campfire/shelter/spear/torch/snare |
| `render.js` | canvas drawing: island, weather, firelight, creatures |
| `hud.js` | health/hunger bars, inventory, day dial, banners, craft panel |
| `audio.js` | WebAudio synth: crackle, howl, thunk, chime, dawn chord |
| `input.js` | keyboard + mouse |
| `shots.js` | deterministic `?shot=` states for the screenshots |
| `main.js` | boot, fixed-step loop, title/play/win/lose screens, self-test hook |

`main.ts` at the repository root hands the game in: it copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json` with `buildDossier` from `vendor/makefun-game.ts`.

## License

MIT. See [LICENSE](LICENSE).
