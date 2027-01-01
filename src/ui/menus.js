// Every page of the menus, as HTML. What the buttons do is decided in main.js.
import { WEAPONS } from '../rules/weapons.js';
import { SPELLS } from '../rules/sim.js';
import { KINDS } from '../rules/endless.js';
import { CONTROLS, KEYS, rune } from './hud.js';
import { settings, records, duelBest, flag, tally } from '../shell/settings.js';
import { weaponIcon } from './icons.js';
import { DEEDS, progress } from '../rules/deeds.js';
import { FIGHTERS, fighter } from '../rules/fighters.js';

export const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export const number = (n) => Math.round(n).toLocaleString('en-GB');
const button = (id, text, kind = '') => `<button class="${kind}" data-do="${id}">${text}</button>`;
const item = (id, name, line, extra = '', kind = '') =>
  `<button class="item ${kind}" data-do="${id}" ${extra}><b>${name}</b><span>${line}</span></button>`;

export function home(slow = false) {
  const top = records.table[0],
    fresh = !flag.get('trained') && !top,
    b = duelBest.get();
  return `<h1>Swar</h1><nav class="home">
    ${item('endless', 'Endless war', top ? `Best ${number(top.score)}, level ${top.level}` : fresh ? 'Start here. Two minutes of training, then the war' : 'A new battlefield every level. How far can you get?', '', 'lead')}
    ${item('duels', 'Duels', b ? `Five rivals in a row. Best run ${clock(b)}` : 'Five rivals in a row, each worse than the last')}
    ${item('tutorial', 'Tutorial', 'Learn every move at your own pace')}
    ${item('story', 'Story mode', 'Coming soon', 'disabled')}
  </nav>${fresh ? '<p class="pitch">Fly, shoot and cast spells against an army in the sky. Mouse to look, <kbd>W A S D</kbd> to fly, click to fire. The rest is shown to you as you play.</p>' : ''}<div class="row small">${button('how', 'How to play')}${button('options', 'Options')}${button('records', 'Records')}${button('deeds', `Achievements ${tally.done.length}/${DEEDS.length}`)}</div>${slow ? '<p class="slow">Your browser is drawing without your graphics card, so Swar will be slow. Look for hardware acceleration in the browser settings.</p>' : ''}`;
}

const MODE = { endless: 'Start the endless war', duels: 'Start the duels' };
const keysOf = (runes) => `<span class="weave">${runes.map((r) => `${rune(r)}<kbd>${KEYS[r]}</kbd>`).join('')}</span>`;
// `brief` keeps to the first sentence, for a fighter who starts with a long list.
const spellRow = (id, from, brief) =>
  `<li>${keysOf(SPELLS[id].runes)}<b>${SPELLS[id].name}</b><em>${from ? `level ${from}` : `${SPELLS[id].mana} mana`}</em><p>${brief ? SPELLS[id].text.split(/[.,] /)[0] : SPELLS[id].text}.</p></li>`;
// `mode` is what comes after choosing.
export function characters(mode) {
  const now = fighter(settings.character),
    first = now.book.filter(([, from]) => from === 1),
    later = now.book.filter(([, from]) => from > 1);
  return `<h2>Choose your fighter</h2>
  <div class="fighters" role="radiogroup" aria-label="Fighters">${Object.entries(FIGHTERS)
    .map(
      ([id, f], i) =>
        `<button role="radio" data-do="choose" data-id="${id}" aria-checked="${f === now}"><kbd>${i + 1}</kbd><b>${f.name}</b><span>${f.line}</span></button>`,
    )
    .join('')}</div>
  <div class="loadout"><h3>${weaponIcon(now.weapon)}${WEAPONS[now.weapon].name}</h3><p>${WEAPONS[now.weapon].text}.</p>
  <dl class="rates">${Object.entries(now.rate)
    .map(
      ([name, n]) =>
        `<dt>${name}</dt><dd aria-label="${n} out of 5">${[1, 2, 3, 4, 5].map((k) => `<i class="${k <= n ? 'on' : ''}"></i>`).join('')}</dd>`,
    )
    .join('')}</dl>
  <ul>${first.map(([id]) => spellRow(id, 0, first.length > 2)).join('')}</ul>
  <p class="later"><b>Learns later</b> ${first.length > 2 ? `${later.length} more spells, the last at level ${later.at(-1)[1]}` : later.map(([id, from]) => `<span>${SPELLS[id].name} <em>${from}</em></span>`).join('')}</p></div>
  <div class="row">${button('start', MODE[mode], 'main')}${button('back', 'Back')}</div>`;
}

const facts = (list) => `<dl class="facts">${list.map(([t, d]) => `<dt>${t}</dt><dd>${d}</dd>`).join('')}</dl>`;
const PAGES = {
  controls: ['Controls', () => CONTROLS],
  fighting: [
    'Fighting',
    () =>
      facts([
        ['Aim', 'Bring the ring near a rival. It turns green when your shot will lead them for you.'],
        [
          'Lock on',
          '<kbd>T</kbd> locks on to whoever you are facing, or whoever is attacking you if nobody is in front. <kbd>Tab</kbd> goes to your attacker first, then round the others. A firm pull of the mouse lets go.',
        ],
        [
          'Blade',
          '<kbd>F</kbd> lunges from up to 18 m. The third strike in a row is a finisher and breaks wards. Hold <kbd>Shift</kbd> on it for Rising Star, or <kbd>C</kbd> for Falling Star.',
        ],
        ['Lit blade', 'Press one rune, then <kbd>F</kbd>. Fire burns, frost freezes, storm feeds you mana.'],
        [
          'Ward',
          'It sends shots back at whoever fired them, and harder if you raise it at the last moment. You can shoot, strike and cast from behind it, but it wears out sooner.',
        ],
        [
          'On the ground',
          'Your mana returns faster with your feet down. Hold <kbd>C</kbd> into a finisher to break the ground under everyone near you. They will come down after you.',
        ],
        [
          'Reactions',
          'Fire or a finisher on a frozen rival shatters them. Storm on a burning one overloads. Storm on a chilled one stuns.',
        ],
      ]),
  ],
  fighters: [
    'Fighters',
    () =>
      facts(
        Object.values(FIGHTERS).map((f) => [
          `${f.name}<small>${WEAPONS[f.weapon].name}</small>`,
          `${f.line} ${WEAPONS[f.weapon].text}.`,
        ]),
      ),
  ],
  spells: [
    'Spells',
    () =>
      `<p>Press a spell’s runes in any order, then click. You start with one or two and learn stronger ones as you clear levels.</p>${Object.values(
        FIGHTERS,
      )
        .map(
          (f) =>
            `<h3 class="whose">${f.name}</h3><ul class="all">${f.book
              .map(
                ([id, from]) =>
                  `<li>${SPELLS[id].runes.map(rune).join('')}<b>${SPELLS[id].name}</b><em>level ${from}</em><span>${SPELLS[id].text}</span></li>`,
              )
              .join('')}</ul>`,
        )
        .join('')}`,
  ],
  mana: [
    'Mana and cover',
    () =>
      facts([
        ['Earning it', 'Hits, near misses and perfect wards fill it. Clouds refill it fast.'],
        ['Spending it', 'Spells, boosting, holding a ward and surging.'],
        ['Surge', '<kbd>G</kbd> with full mana: faster, stronger, and spells cost less.'],
        ['Cloud', 'You cannot be seen inside one, but it slows you.'],
        [
          'Bushes',
          'Stand in one and nobody can see you. Firing, striking or casting gives you away for a moment, and so does letting someone walk into you.',
        ],
        [
          'Trees, rocks and ruins',
          'They hide you and stop shots until they break. Cracks show how much is left. Shoot them, dash into them, or drop a tree on someone.',
        ],
        ['Wind', 'Fly with it for speed. The arrow shows where it blows.'],
        [
          'The commander',
          'It gives orders to suit what you are doing: surround you, hold fire while your ward is up, search when you hide, or call in the guns. Each order is shown on screen.',
        ],
        [
          'Watchers',
          'Only a few attack at once. The ones hanging back are learning how you fight, and take their turn later.',
        ],
        ['The storm', 'It rings the sky and throws back anyone who touches it.'],
      ]),
  ],
  enemies: [
    'Enemies',
    () => facts(Object.values(KINDS).map((k) => [`${k.name}<small>from level ${k.from}</small>`, k.about])),
  ],
  endless: [
    'Endless',
    () =>
      facts([
        [
          'The rule',
          'Each level is worked out from its number, so there is always another. More enemies, tougher ones, a wider sky to fight in, and a commander every fifth level.',
        ],
        [
          'Places',
          'Two levels in the open sky, then solid ground. From there the season turns every level and the land changes every second one.',
        ],
        ['Score', 'Damage, kills, near misses, perfect wards, reactions and finishers all pay.'],
        [
          'Streak',
          'Every six hits in a row add half again to your multiplier, up to five times. A heavy hit ends the streak.',
        ],
        [
          'Between levels',
          'You are healed in full and sent straight on. Every level adds health, mana and damage, and one more thing besides.',
        ],
        ['Bonuses', 'Clearing a level pays more the deeper you are, with extra if nothing touched you.'],
      ]),
  ],
};
export const how = (id = 'controls') =>
  `<h2>How to play</h2><div class="tabs" role="tablist">${Object.entries(PAGES)
    .map(
      ([k, [name]]) => `<button role="tab" aria-selected="${k === id}" data-do="tab" data-id="${k}">${name}</button>`,
    )
    .join(
      '',
    )}</div><div class="page">${PAGES[id][1]()}</div><div class="row">${button('back', 'Back', 'main')}${button('tutorial', 'Play the tutorial')}</div>`;

const slide = (key, name, max = 1) =>
  `<label class="opt"><span>${name}</span><input type="range" min="${max > 1 ? 0.3 : 0}" max="${max}" step="0.05" value="${settings[key]}" data-key="${key}"><output>${Math.round(settings[key] * 100)}%</output></label>`;
const swap = (key, name) =>
  `<div class="opt"><span id="o-${key}">${name}</span><button role="switch" aria-labelledby="o-${key}" aria-checked="${settings[key]}" data-do="flip" data-id="${key}"><i></i></button></div>`;
export const options = (sure = false) => `<h2>Options</h2><div class="opts">
  <section><h3>Sound</h3>${slide('master', 'Everything')}${slide('effects', 'Effects')}${slide('music', 'Music')}</section>
  <section><h3>Mouse</h3>${slide('look', 'Look speed', 2.5)}${swap('invert', 'Invert up and down')}</section>
  <section><h3>Picture</h3><div class="opt"><span>Sharpness</span><div class="pick" role="radiogroup" aria-label="Sharpness">${['auto', 'low', 'medium', 'high'].map((q) => `<button role="radio" aria-checked="${settings.quality === q}" data-do="quality" data-id="${q}">${q[0].toUpperCase() + q.slice(1)}</button>`).join('')}</div></div>
    ${slide('shake', 'Camera shake')}${document.fullscreenEnabled ? `<div class="opt"><span>Full screen</span><button role="switch" aria-label="Full screen" aria-checked="${!!document.fullscreenElement}" data-do="full"><i></i></button></div>` : ''}</section>
  <section><h3>Help</h3>${swap('tips', 'Tips between levels')}${swap('spells', 'Spell list while playing')}${swap('cues', 'Move hints while playing')}</section></div>
  <div class="row">${button('back', 'Done', 'main')}${button('usual', 'Back to normal settings')}${sure ? button('forget', 'Yes, erase my records', 'risky') : button('sure', 'Erase my records')}</div>`;

const runs = (table, mark) =>
  `<table class="runs"><thead><tr><th></th><th>Score</th><th>Level</th><th>Kills</th><th>Time</th></tr></thead><tbody>${table.map((r, i) => `<tr class="${i + 1 === mark ? 'new' : ''}"><td>${i + 1}</td><td>${number(r.score)}</td><td>${r.level}</td><td>${r.kills}</td><td>${clock(r.time)}</td></tr>`).join('')}</tbody></table>`;
export const board =
  () => `<h2>Records</h2>${records.table.length ? runs(records.table) : '<p>No endless runs yet. Your five best will be kept here.</p>'}
  <dl class="sums"><div><dt>Runs</dt><dd>${records.runs}</dd></div><div><dt>Kills</dt><dd>${number(records.kills)}</dd></div><div><dt>Longest streak</dt><dd>${records.streak}</dd></div><div><dt>Commanders beaten</dt><dd>${records.commanders}</dd></div><div><dt>Fastest duels</dt><dd>${duelBest.get() ? clock(duelBest.get()) : 'None yet'}</dd></div></dl>
  <div class="row">${button('back', 'Back', 'main')}</div>`;

export const deeds = () =>
  `<h2>Achievements</h2><p>${tally.done.length} of ${DEEDS.length} earned.</p><ul class="deeds">${DEEDS.map((d) => {
    const got = tally.done.includes(d.id),
      at = progress(tally, d);
    return `<li class="${got ? 'got' : ''}"><b>${d.name}</b><span>${d.text}</span>${got ? '<em>Earned</em>' : d.of > 1 ? `<em>${number(at)} of ${number(d.of)}</em><div class="bar"><i class="now" style="transform:scaleX(${at / d.of})"></i></div>` : '<em>Not yet</em>'}</li>`;
  }).join('')}</ul><div class="row">${button('back', 'Back', 'main')}</div>`;

export const paused = ({ line, skip, again, quit }) =>
  `<h2>Paused</h2><p>${line}</p><nav class="home tight">${button('go', 'Resume', 'item')}${skip ? button('skip', 'Skip training', 'item') : ''}${button('how', 'How to play', 'item')}${button('options', 'Options', 'item')}${again ? button('again', again, 'item') : ''}${button('quit', quit, 'item')}</nav>`;

export const boons = (head, line, pool) =>
  `<h2>${head}</h2><p>${line}</p><div class="boons">${pool.map((b, i) => `<button data-do="take" data-id="${b.id}"><kbd>${i + 1}</kbd><b>${b.name}${b.rank > 1 ? ` ${['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'][b.rank] ?? b.rank}` : ''}</b><span>${b.text}</span></button>`).join('')}</div>`;

export const results = (
  run,
  place,
  record,
  won = [],
) => `<h2>${record ? 'A new best' : `You reached level ${run.level}`}</h2><p class="total">${number(run.score)}</p>
  <dl class="sums"><div><dt>Level</dt><dd>${run.level}</dd></div><div><dt>Kills</dt><dd>${run.kills}</dd></div><div><dt>Commanders</dt><dd>${run.commanders}</dd></div><div><dt>Longest streak</dt><dd>${run.streak}</dd></div><div><dt>Time</dt><dd>${clock(run.time)}</dd></div></dl>
  ${won.length ? `<p class="won">Earned this run: ${won.map((d) => d.name).join(', ')}</p>` : ''}${records.table.length > 1 ? runs(records.table, place) : ''}<div class="row">${button('again', 'Fight again', 'main')}${button('quit', 'Main menu')}</div>`;
