// How the game moves along: menus, duels, the tutorial, endless runs, pausing and results.
import { BOONS, DUELS, PLAYER_HP } from '../rules/campaign.js';
import { clearedLevel, earned } from '../rules/deeds.js';
import { GIFTS, createDirector, createDrill, createScore, levelPlan, offer, rank } from '../rules/endless.js';
import { TRAINING, createLesson } from '../rules/lesson.js';
import { play, setFighting } from '../shell/audio.js';
import { duelBest, flag, records, saveRecords, saveTally, tally } from '../shell/settings.js';
import { hud } from '../ui/hud.js';
import * as pages from '../ui/menus.js';
import { flown } from './air.js';
import { arena, enter, fightMode, releaseMouse, setup } from './arena.js';
import { bump, pan } from './camera.js';
import { capture, clearInput, noEdge, onInput } from './input.js';
import { go } from './journey.js';
import { cast } from './models.js';
import { deedsPage, howPage, optionsPage, page, recordsPage } from './pages.js';
import { fx, sky } from './scenery.js';
import { game, lens } from './state.js';
import { onDisplayLost, restoreSharpness, softwareDrawn } from './view.js';

function homePage() {
  page(
    pages.home(softwareDrawn),
    {
      endless: () => startEndless(),
      duels: () => {
        game.boons = [];
        game.losses = 0;
        game.runTime = 0;
        go(() => startDuel(0));
      },
      tutorial: startTutorial,
      how: () => howPage(homePage, startTutorial),
      options: () => optionsPage(homePage),
      records: () => recordsPage(homePage),
      deeds: () => deedsPage(homePage),
    },
    'front',
  );
}

export function title() {
  game.state = 'title';
  game.piloted = false;
  game.run = null;
  game.tutorial = false;
  game.boons = [];
  game.duel = 0;
  game.losses = 0;
  game.lesson = null;
  game.runTime = 0;
  setup(0);
  hud.hide();
  hud.travel(null);
  fightMode(false);
  releaseMouse();
  homePage();
}

function begin() {
  // common to every kind of fight
  restoreSharpness();
  clearInput();
  hud.menu('');
  game.state = 'fight';
  lens.opening = 1;
  game.slow = 1;
  lens.zoom = 0.45;
  lens.meleeT = 0;
  noEdge();
  fightMode(true);
  setFighting(false);
  game.drums = false; // the drums come in with the fight
  document.activeElement?.blur();
  if (!document.hasFocus()) pause();
}

export function startDuel(i, teach = false) {
  game.run = null;
  game.duel = i;
  game.tutorial = teach;
  game.lesson = teach ? createLesson() : null;
  setup(i);
  hud.begin(DUELS[i].foes);
  game.introT = teach ? 1.6 : 2.8;
  capture();
  if (teach) hud.lesson(game.lesson.steps);
  else {
    hud.lesson(null);
    hud.callout(DUELS[i].title, DUELS[i].line);
    play('start');
  }
  begin();
}

export function startTutorial() {
  game.boons = [];
  game.losses = 0;
  game.runTime = 0;
  go(() => startDuel(0, true));
}

export function skipLesson() {
  if (game.lesson && !game.lesson.done) {
    game.lesson.skip();
    endLesson();
  }
}

hud.onSkip = skipLesson;
Object.assign(onInput, { pause, skip: skipLesson });

export function endLesson() {
  hud.lesson(null);
  game.lesson = null;
  if (game.run) {
    flag.set('trained');
    play('win');
    game.run.n = 1;
    game.run.score = createScore();
    nextLevel();
    return;
  }
  flag.set('lesson');
  game.state = 'between';
  fightMode(false);
  clearInput();
  hud.hide();
  releaseMouse();
  play('win');
  game.tutorial = false;
  page(
    '<h2>You know the moves</h2><p>Take them into the open sky, or try them on Cinder for real.</p><div class="row"><button class="main" data-do="endless">Play Endless</button><button data-do="duel">Fight Cinder</button><button data-do="back">Main menu</button></div>',
    { endless: () => startEndless(true), duel: () => startDuel(0), back: title },
  );
}

export function startEndless(trained = flag.get('trained')) {
  game.tutorial = false;
  game.lesson = null;
  game.run = {
    seed: Math.floor(Math.random() * 1e9),
    n: 1,
    hp: null,
    build: { hp: PLAYER_HP, mods: {} },
    taken: [],
    won: [],
    best: records.table[0]?.score ?? 0,
    score: createScore(),
    g: { seed: Math.floor(Math.random() * 1e9) },
  };
  if (trained) {
    nextLevel();
    return;
  }
  game.run.n = 0;
  const plan = levelPlan(1, game.run.seed);
  go(
    () => {
      arena();
      enter(structuredClone(game.run.build));
      game.run.director = createDrill(game.world, game.me);
      game.foes = game.run.director.foes;
      game.brains = game.run.director.brains;
      game.lesson = createLesson(TRAINING);
      hud.begin([], 8);
      hud.lesson(game.lesson.steps);
      game.introT = 0.8;
      begin();
    },
    {
      ...plan,
      over: 'First, a little training',
      name: 'The Open Sky',
      note: 'Ten short steps, and nothing can hurt you. Press Enter whenever you want to skip ahead.',
    },
  );
}

function nextLevel() {
  const plan = levelPlan(game.run.n, game.run.seed);
  go(() => {
    arena();
    enter(structuredClone(game.run.build));
    game.me.hp = Math.min(game.me.maxHp, game.run.hp ?? game.me.maxHp);
    game.me.mana = Math.max(60, game.run.mana ?? 0);
    game.world.gale = plan.gale;
    game.run.director = createDirector(game.world, game.me, plan);
    game.foes = game.run.director.foes;
    game.brains = game.run.director.brains;
    hud.begin([], 8);
    hud.lesson(null);
    game.introT = 0.6;
    play('start');
    begin();
  }, plan);
}

export function arrive(f) {
  game.models.set(f.id, cast(f.look, 1));
  play(f.aura ? 'horn' : 'arrive', pan(f));
  sky.disturb(f.x, f.y, f.z, 14, 26, 0, 0, 0, 0.6);
  if (f.aura) {
    hud.callout('A commander', 'Their troops are shielded until it falls');
    bump(0.4);
  }
}

export function leave(f) {
  game.models.get(f.id)?.show(false);
  game.models.delete(f.id);
  fx.forget(f.id);
  flown.delete(f.id);
}

// Hand out whatever has just been earned. Watching the computer play earns nothing.
export function reward() {
  if (game.piloted) return;
  const fresh = earned(tally);
  for (const d of fresh) {
    hud.award(d);
    play('perfect');
    game.run?.won.push(d);
  }
  if (fresh.length) saveTally();
}

function cleared() {
  const s = game.run.score,
    { bonus, unhurt } = s.clear(game.run.n),
    n = game.run.n;
  game.run.hp = game.me.hp + (game.me.maxHp - game.me.hp) * 0.4;
  game.run.mana = game.me.mana;
  play('win');
  if (!game.piloted) {
    clearedLevel(tally, game.run.director.plan, unhurt > 0);
    tally.level = Math.max(tally.level, n + 1);
    tally.score = Math.max(tally.score, s.score);
    saveTally();
    reward();
  }
  const pool = offer(game.run.taken, game.run.g, game.run.hp < game.me.maxHp * 0.7);
  page(
    pages.boons(
      `Level ${n} cleared`,
      `${pages.number(bonus)} points${unhurt ? `, and ${pages.number(unhurt)} more because nothing touched you` : ''}. Take one boon with you.`,
      pool,
    ),
    {
      take: (el) => {
        const b = GIFTS.find((x) => x.id === el.dataset.id),
          was = game.run.build.hp;
        game.run.taken.push(b.id);
        game.run.build.heal = 0;
        b.apply(game.run.build);
        game.run.hp = Math.min(game.run.build.hp, game.run.hp + (game.run.build.heal || game.run.build.hp - was));
        game.run.n++;
        nextLevel();
      },
    },
  );
}

// The run is over: keep what it earned, once.
function settle() {
  if (!game.run || game.run.settled || game.run.n < 1) return null;
  game.run.settled = true;
  const s = game.run.score,
    mine = {
      score: s.score,
      level: game.run.n,
      kills: s.kills,
      streak: s.streak,
      commanders: s.commanders,
      time: s.time,
    };
  if (!game.piloted) {
    tally.score = Math.max(tally.score, s.score);
    tally.level = Math.max(tally.level, game.run.n);
    reward();
    saveTally();
  }
  if (game.piloted || !s.score) return { mine, place: null, record: false };
  const { table, place, record } = rank(records.table, mine);
  Object.assign(records, {
    table,
    runs: records.runs + 1,
    kills: records.kills + s.kills,
    streak: Math.max(records.streak, s.streak),
    commanders: records.commanders + s.commanders,
  });
  saveRecords();
  return { mine, place, record };
}

function over() {
  const { mine, place, record } = settle();
  play(record ? 'win' : 'lose');
  page(pages.results(mine, place, record, game.run.won), { again: () => startEndless(true), quit: title });
}

function pause() {
  game.state = 'paused';
  hud.hide();
  clearInput();
  fightMode(false);
  releaseMouse();
  pauseMenu();
}

function pauseMenu() {
  const teaching = !!game.lesson && !game.lesson.done;
  page(
    pages.paused({
      line: game.run
        ? teaching
          ? 'Training. Nothing here counts against you.'
          : `Level ${game.run.n}. ${pages.number(game.run.score.score)} points so far.`
        : game.tutorial
          ? 'Tutorial.'
          : `Duel ${game.duel + 1} of ${DUELS.length}, against ${DUELS[game.duel].title}.`,
      skip: teaching && !!game.run,
      again: teaching ? '' : game.run ? 'Start a new run' : 'Restart this duel',
      quit: teaching ? 'Main menu' : game.run ? 'End the run' : 'Give up',
    }),
    {
      go: resume,
      back: resume,
      skip: () => {
        resume();
        skipLesson();
      },
      how: () => howPage(pauseMenu, startTutorial),
      options: () => optionsPage(pauseMenu),
      again: () => {
        if (game.run) {
          settle();
          startEndless(true);
        } else startDuel(game.duel);
      },
      quit: () => {
        if (game.run && !teaching && game.run.score.score) {
          game.state = 'between';
          over();
        } else title();
      },
    },
    'front',
  );
}

// For testing: straight to any level.
export function jumpTo(n) {
  if (!game.run) startEndless(true);
  game.lesson = null;
  hud.lesson(null);
  game.run.n = n;
  nextLevel();
}

function resume() {
  hud.menu('');
  hud.show();
  game.state = 'fight';
  fightMode(true);
  if (!game.drums) setFighting(false);
  capture();
  document.activeElement?.blur();
}

export function finish(won) {
  game.state = 'between';
  fightMode(false);
  clearInput();
  hud.hide();
  releaseMouse();
  if (game.run) {
    if (won) cleared();
    else over();
    return;
  }
  if (won) game.losses = 0;
  else game.losses++;
  if (!won) {
    play('lose');
    page(
      `<h2>${DUELS[game.duel].title} shot you down</h2><p>${DUELS[game.duel].line} Your boons stay with you, and the rematch will hit a little softer.</p><div class="row"><button class="main" data-do="again">Try again</button><button data-do="quit">Main menu</button></div>`,
      { again: () => startDuel(game.duel), quit: title },
    );
  } else if (game.duel === DUELS.length - 1) {
    play('win');
    const b = duelBest.get(),
      record = !b || game.runTime < b;
    if (record && !game.piloted) duelBest.set(game.runTime);
    if (!game.piloted) {
      tally.duels++;
      reward();
      saveTally();
    }
    page(
      `<h2>The sky is yours</h2><p>Noctis has fallen. The run took ${pages.clock(game.runTime)}${record ? ', your fastest yet.' : `. Your best is ${pages.clock(b)}.`}</p><div class="row"><button class="main" data-do="go">Main menu</button></div>`,
      { go: title },
    );
  } else {
    play('win');
    const pool = BOONS.filter((b) => !game.boons.includes(b))
      .sort(() => Math.random() - 0.5)
      .slice(0, 3);
    page(
      pages.boons(
        `${DUELS[game.duel].title} ${DUELS[game.duel].foes.length > 1 ? 'are' : 'is'} beaten`,
        `Take one boon with you. Next: ${DUELS[game.duel + 1].title}.`,
        pool,
      ),
      {
        take: (el) => {
          game.boons.push(BOONS.find((b) => b.id === el.dataset.id));
          startDuel(game.duel + 1);
        },
      },
    );
  }
}

// Closing the tab in the middle of a run still counts what it earned.
addEventListener('pagehide', () => {
  if (game.run && !game.lesson) settle();
});
// The graphics driver let go of the game. It can only start afresh, but the run is kept.
onDisplayLost(() => {
  if (game.run && !game.lesson) settle();
  game.state = 'between';
  hud.hide();
  hud.travel(null);
  fightMode(false);
  releaseMouse();
  page(
    '<h2>The picture was lost</h2><p>Your computer took the graphics card back, which can happen after sleep or when it is very busy. Your score has been kept.</p><div class="row"><button class="main" data-do="reload">Start the game again</button></div>',
    { reload: () => location.reload() },
  );
});
