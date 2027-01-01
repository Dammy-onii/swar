# Swar

Mage dogfights in the open sky, in the browser. Fly through towering cloud, pick one of three fighters, chain blade strikes, hide in the bushes, and learn stronger spells as you climb the levels. Built with Three.js and Vite.

    npm install
    npm run dev
    npm run build     # everything a host needs, in dist/

`dist/` uses relative paths, so it can be served from any folder of any static host.

## Ways to play

- **Endless.** Training first, which can be skipped, then levels that never run out. The first two are open sky; from level 3 there is land below, and the land and season change and the sky gets wider as you go. Stronger enemies join over time, some of them on foot, and commanders from level 5. Every level cleared adds health, mana, damage and one more gift, and the next starts by itself after a short card. You start each level with full health, and new spells arrive as the levels go by, each with a card on how to cast it. Scores, your five best runs and 21 achievements are kept in the browser.
- **Duels.** Five rivals in a row, with a boon to choose after each.
- **Fighters.** The Vanguard is the balanced one: changing between gun, blade and spell gives Momentum, 30% more damage for three seconds. The Verdant Warden is the gunner: fires faster the longer the trigger is held, shoots mid-dash, hits harder after a dodge, and knows few spells. The Moonvale Scholar is the mage: casts on the move, has the most mana and the biggest spells, and each spell charges the next three staff bolts. All three have a long-range spell on `E E`: Ice Lance, Long Shot and Star Spear. The Warden has two more, Rifle Grenade and Hunting Rounds. Shots fired with somebody in the sights bend after them a little (`BEND` in `rules/sim.js`), so they land from far off; a roll or a dash still slips them. You choose before each run, and each keeps one weapon throughout. `rules/fighters.js` holds their strengths and the level at which each spell is learnt.
- **Tutorial.** Every move, at your own pace.
- **Story mode.** Coming soon.

## Browsers

Desktop Chrome and Edge 105, Firefox 121 and Safari 16, or newer, with WebGL 2. `src/shell/boot.js` checks for this and says so in plain words when something is missing; `vite.config.js` builds for the same list, so change both together. Touch controls are still to come.

## How the code is laid out

| Folder      | What it holds                                                                                              |
| ----------- | ---------------------------------------------------------------------------------------------------------- |
| `src/shell` | Starting up, the loading screen, saved settings and records, sound                                         |
| `src/rules` | The game itself as plain numbers. No drawing and no browser, so it runs in tests and could run on a server |
| `src/world` | Drawing: sky, land, weather, characters, effects                                                           |
| `src/ui`    | Menus, bars and markers, and their styles                                                                  |
| `src/game`  | Ties the others together: input, camera, the flow from menu to fight and back                              |

`game/state.js` holds everything the parts of the running game share. `game/loop.js` runs the rules 60 times a second and draws as often as the screen allows. The rules report what happened as `world.events`; `game/events.js` turns those into sights and sounds, and `game/air.js` moves the clouds, birds and leaves.

## How a level is made

`rules/endless.js` builds a level from its number and the run's seed, so the same two always give the same level.

- `levelPlan` picks the place, season, wind and enemies. `LAND_FROM` and `COMMANDER_FROM` say when those begin.
- `guns` is the time between artillery shells. Each is marked with a red ring first and hurts either side; the rule is `stepBarrage` in `rules/sim.js`.
- `KINDS` lists the enemies, and the level each first appears.
- `createDirector` sends them in, never more than eight at once; only a few attack while the rest watch.
- `createFormation` in `rules/formation.js` gives each one a part. With a commander about, `choose` picks an order that answers what the player is doing: advance, volley, surround, finish, hold fire, guard, search or shell.
- `rules/terrain.js` shapes the land, plants the `bushes` that hide whoever stands in them, and `rules/seasons.js` colours it.

A new kind of land needs a shape in `terrain.js`, colours in `seasons.js` and its name in `LANDS`. A new achievement is one line in `rules/deeds.js`.

## Helping new players

- `rules/lesson.js` holds the steps of the training and the tutorial.
- `game/coach.js` watches the first real fights and mentions a control only until the player has used it.
- `game/cues.js` shows the move that is open right now, such as a third strike or a shot that can be sent back.

## Putting it online

Shared links need the full address of the site for their picture to show:

    SITE_URL=https://your-site.example npm run build

`netlify.toml` holds everything Netlify needs: connect the folder's repository, or drop the built `dist/` folder on Netlify, and it is live.

Netlify, Vercel and Cloudflare Pages give their address without being asked. The build then fills in the page address, `robots.txt` and `sitemap.xml`. The icons and the share picture are in `public/`; the words that go with them are at the top of `index.html`.

## Tuning

Flight, spell and mana numbers are at the top of `rules/sim.js`. The duels, their difficulty and their boons are in `rules/campaign.js`.

Figures are measured, not guessed: `world/figure.js` holds the tables of widths and depths that bodies, heads and hair are built from, and `design/player-views.png` is the sheet they came from. Each material has its own shadow and outline colour (`world/look.js`). The gear on a mage's back is `world/gear.js`, the banners, stakes and smoke on the field are `world/warfield.js`, and the player's sun shadow is `world/shadow.js`. Every sound is made in `shell/audio.js`; there are no audio files.

The game times itself while loading and picks a sharpness the computer can hold (`game/view.js`). Under `npm run dev`, `window.swar` has testing handles: `swar.level(12)`, `swar.autopilot()`, `swar.travel('mesa', 'winter', 3)`.

## Before committing

    npm test          # rules, balance and code structure
    npm run lint
    npm run format

`npm test` also flies every duel and a set of endless runs with a beginner and a middling computer pilot, and prints how far they get.

`archive/ground-duel` is the first version of the game, fought on foot in a stone arena.
