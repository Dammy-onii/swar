# Swar

Mage dogfights in the open sky, in the browser. Fly through towering cloud, trade tracer fire, chain blade strikes, and weave runes into one of sixteen spells. Built with Three.js and Vite.

    npm install
    npm run dev
    npm run build     # everything a host needs, in dist/

`dist/` uses relative paths, so it can be served from any folder of any static host.

## Ways to play

- **Endless.** Training first, which can be skipped, then levels that never run out. The first two are open sky; from level 3 there is land below, and the land and season change as you go. Stronger enemies join over time, and commanders from level 5. Scores, your five best runs and 21 achievements are kept in the browser.
- **Duels.** Five rivals in a row.
- **Tutorial.** Every move, at your own pace.
- **Story mode.** Coming soon.

## Browsers

Desktop Chrome and Edge 105, Firefox 121 and Safari 16, or newer, with WebGL 2. `src/shell/boot.js` checks for this and says so in plain words when something is missing; `vite.config.js` builds for the same list, so change both together. Touch controls are still to come.

## How the code is laid out

| Folder | What it holds |
| --- | --- |
| `src/shell` | Starting up, the loading screen, saved settings and records, sound |
| `src/rules` | The game itself as plain numbers. No drawing and no browser, so it runs in tests and could run on a server |
| `src/world` | Drawing: sky, land, weather, characters, effects |
| `src/ui` | Menus, bars and markers, and their styles |
| `src/game` | Ties the others together: input, camera, the flow from menu to fight and back |

`game/state.js` holds everything the parts of the running game share. `game/loop.js` runs the rules 60 times a second and draws as often as the screen allows. The rules report what happened as `world.events`; `game/events.js` turns those into sights and sounds, and `game/air.js` moves the clouds, birds and leaves.

## How a level is made

`rules/endless.js` builds a level from its number and the run's seed, so the same two always give the same level.

- `levelPlan` picks the place, season, wind and enemies. `LAND_FROM` and `COMMANDER_FROM` say when those begin.
- `KINDS` lists the enemies, and the level each first appears.
- `createDirector` sends them in, never more than six at once and four attacking.
- `rules/terrain.js` shapes the land and `rules/seasons.js` colours it.

A new kind of land needs a shape in `terrain.js`, colours in `seasons.js` and its name in `LANDS`. A new achievement is one line in `rules/deeds.js`.

## Tuning

Flight, spell and mana numbers are at the top of `rules/sim.js`. The duels, their difficulty and their boons are in `rules/campaign.js`.

The game times itself while loading and picks a sharpness the computer can hold (`game/view.js`). Under `npm run dev`, `window.swar` has testing handles: `swar.level(12)`, `swar.autopilot()`, `swar.travel('mesa', 'winter', 3)`.

## Before committing

    npm test          # rules, balance and code structure
    npm run lint
    npm run format

`npm test` also flies every duel and a set of endless runs with a beginner and a middling computer pilot, and prints how far they get.

`archive/ground-duel` is the first version of the game, fought on foot in a stone arena.
