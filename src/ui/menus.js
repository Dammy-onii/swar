// Every page of the menus, as HTML. What the buttons do is decided in main.js.
import { SPELLS } from '../rules/sim.js';
import { KINDS } from '../rules/endless.js';
import { CONTROLS, rune } from './hud.js';
import { settings, records, duelBest, tally } from '../shell/settings.js';
import { DEEDS, progress } from '../rules/deeds.js';

export const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export const number = (n) => Math.round(n).toLocaleString('en-GB');
const button = (id, text, kind = '') => `<button class="${kind}" data-do="${id}">${text}</button>`;
const item = (id, name, line, extra = '') =>
  `<button class="item" data-do="${id}" ${extra}><b>${name}</b><span>${line}</span></button>`;

export function home(slow = false) {
  const top = records.table[0],
    b = duelBest.get();
  return `<h1>Swar</h1><nav class="home">
    ${item('endless', 'Endless', top ? `Best ${number(top.score)}, level ${top.level}` : 'A new sky every level. How far can you get?')}
    ${item('duels', 'Duels', b ? `Five rivals in a row. Best run ${clock(b)}` : 'Five rivals in a row, each worse than the last')}
    ${item('story', 'Story mode', 'Coming soon', 'disabled')}
    ${item('tutorial', 'Tutorial', 'Learn every move at your own pace')}
    </nav><div class="row small">${button('how', 'How to play')}${button('options', 'Options')}${button('records', 'Records')}${button('deeds', `Achievements ${tally.done.length}/${DEEDS.length}`)}</div>${slow ? '<p class="slow">Your browser is drawing without your graphics card, so Swar will be slow. Look for hardware acceleration in the browser settings.</p>' : ''}`;
}

const facts = (list) => `<dl class="facts">${list.map(([t, d]) => `<dt>${t}</dt><dd>${d}</dd>`).join('')}</dl>`;
const PAGES = {
  controls: ['Controls', () => CONTROLS],
  fighting: [
    'Fighting',
    () =>
      facts([
        ['Aim', 'Bring the ring near a rival. It turns green when your shot will lead them for you.'],
        ['Lock on', '<kbd>T</kbd> keeps the view on a rival. A firm pull of the mouse lets go.'],
        [
          'Blade',
          '<kbd>F</kbd> lunges from up to 18 m. The third strike is a finisher and breaks wards. Climb into it for Rising Star, dive for Falling Star.',
        ],
        ['Lit blade', 'Hold one rune when you strike: fire burns, frost freezes, storm feeds you mana.'],
        ['Ward', 'Raise it at the last moment and shots go back harder.'],
        [
          'Reactions',
          'Fire or a finisher on a frozen rival shatters them. Storm on a burning one overloads. Storm on a chilled one stuns.',
        ],
      ]),
  ],
  spells: [
    'Spells',
    () =>
      `<ul class="all">${Object.values(SPELLS)
        .map(
          (s) => `<li>${s.runes.map(rune).join('')}<b>${s.name}</b><em>${s.mana}</em><span>${s.text ?? ''}</span></li>`,
        )
        .join('')}</ul>`,
  ],
  mana: [
    'Mana and cover',
    () =>
      facts([
        ['Earning it', 'Hits, near misses and perfect wards fill it. Clouds refill it fast.'],
        ['Spending it', 'Spells, boosting, holding a ward and surging.'],
        ['Surge', '<kbd>G</kbd> with full mana: faster, stronger, and spells cost less.'],
        ['Cloud', 'You cannot be seen inside one, but it slows you.'],
        ['Trees and rocks', 'They hide you and stop shots until they break. You can break them too.'],
        ['Wind', 'Fly with it for speed. The arrow shows where it blows.'],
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
          'Each level is worked out from its number, so there is always another. More enemies, tougher ones, and a commander every fifth level.',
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
        ['Between levels', 'You get some health back and take one boon. Taking the same one again makes it stronger.'],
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
  <section><h3>Help</h3>${swap('tips', 'Tips between levels')}${swap('spells', 'Spell list while playing')}</section></div>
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
  ${won.length ? `<p class="won">Earned this run: ${won.map((d) => d.name).join(', ')}</p>` : ''}${records.table.length > 1 ? runs(records.table, place) : ''}<div class="row">${button('again', 'Fly again', 'main')}${button('quit', 'Main menu')}</div>`;
