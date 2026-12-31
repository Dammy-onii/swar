# Swar

A 3D mage duel for the browser. Weave two runes to cast one of six spells, and beat five rival mages to the top of the tower. Built with Three.js and Vite.

    npm install
    npm run dev
    npm test

| File | What it holds |
| --- | --- |
| `src/sim.js` | Combat rules and spell numbers. No rendering, so it can run on a server later |
| `src/ai.js` | Computer mages |
| `src/campaign.js` | The five duels, their difficulty, and the boons |
| `src/mage.js`, `src/arena.js`, `src/effects.js` | Models, arena and sky, spell effects |
| `src/main.js`, `src/hud.js`, `src/audio.js` | Game loop, controls, camera; bars and menus; synthesised sound |

`npm test` also plays 60 computer-versus-computer runs of each duel and prints win rates, which helps when tuning difficulty.
