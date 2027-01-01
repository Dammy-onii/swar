// Everything drawn as HTML: bars, runes, damage numbers and menus.
import {
  SPELLS,
  ELEMENTS,
  leadsTo,
  spellFor,
  spellCost,
  dashCooldown,
  rollCooldown,
  WARD_COOLDOWN,
  SURGE_AT,
} from '../rules/sim.js';
import { relabel } from './keys.js';

const $ = (id) => document.getElementById(id);
const PATHS = {
  fire: 'M12 2c1 5 6 7 6 13a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 2 3 4 1-3 1-6 1-10z',
  frost: 'M12 1l6 11-6 11L6 12z',
  storm: 'M14 1L4 14h7l-2 9 11-14h-7z',
};

// A rune in hand is a shield with its sign on it.
const asShield = (e) =>
  `<svg class="shield ${e}" viewBox="0 0 40 48" aria-hidden="true"><path fill="currentColor" d="M20 1l18 6v17q0 14-18 23Q2 38 2 24V7z"/><path fill="#14110f" d="M20 5l14 5v14q0 11-14 18Q6 35 6 24V10z"/><path fill="currentColor" transform="translate(7 10) scale(1.08)" d="${PATHS[e]}"/></svg>`;

export const KEYS = { fire: 'Q', frost: 'E', storm: 'R' };
export const rune = (e) =>
  `<svg class="rune ${e}" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="${PATHS[e]}"/></svg>`;
const whole = (n) => Math.round(n).toLocaleString('en-GB');
const setText = (el, t) => {
  if (el.textContent !== t) el.textContent = t;
};

// The list follows your hands: every spell you know to begin with, then only those your runes can still become,
// showing the keys that are left to press.
const slots = [...document.querySelectorAll('.slot')];
const keysOf = (runes) => runes.map((e) => `${rune(e)}<kbd>${KEYS[e]}</kbd>`).join('');
const without = (runes, held) => {
  const left = [...runes];
  for (const e of held) left.splice(left.indexOf(e), 1);
  return left;
};
let bookRows = [],
  bookKey = null;
function book({ runes, book: known }) {
  const key = `${known.join()}:${runes.join()}`;
  if (key === bookKey) return;
  bookKey = key;
  const ready = spellFor(runes, known),
    open = known.filter((id) => id !== ready && leadsTo(runes, id));
  $('book').innerHTML =
    (ready
      ? `<li class="cast" data-id="${ready}"><kbd>Click</kbd><b>${SPELLS[ready].name}</b><em>${SPELLS[ready].mana}</em></li><li class="or">${SPELLS[ready].text}</li>`
      : '') +
    open
      .map(
        (id) =>
          `<li data-id="${id}">${keysOf(without(SPELLS[id].runes, runes))}<b>${SPELLS[id].name}</b><em>${SPELLS[id].mana}</em></li>`,
      )
      .join('');
  relabel($('book'));
  bookRows = [...$('book').querySelectorAll('[data-id]')];
}
let foeRows = [],
  marks = [],
  bossId = null;
const numbers = [];
// What the ones not attacking are up to.
const DOING = { watch: 'Watching, ', search: 'Searching, ', guard: 'Guarding, ', flank: 'Circling, ' };
const scene = $('scene'); // the battlefield from the loading screen, kept for the cards between levels
let briefing = 0;
const spellLesson = (list) =>
  `<small>${list.length > 1 ? 'New spells' : 'New spell'}</small>${list
    .map(
      (s) =>
        `<h3>${s.name}</h3><p>${s.text}.</p><p class="keys-for">${keysOf(s.runes)}<span>then click. ${s.mana} mana</span></p>`,
    )
    .join('')}`;

// Big monitors get a bigger interface, so it reads the same from the chair.
const fitScreen = () => {
  const size = Math.max(1, Math.min(2, innerWidth / 1600, innerHeight / 900));
  document.documentElement.style.setProperty('--ui', size.toFixed(2));
};
addEventListener('resize', fitScreen);
fitScreen();

export const hud = {
  // In an endless run the rivals come and go, so there are brackets to spare and no fixed list of names.
  begin(foes, spare = 0) {
    $('foes').innerHTML = foes
      .map(
        (f) => `<div class="foe"><b>${f.name}</b><div class="bar"><i class="lag"></i><i class="now"></i></div></div>`,
      )
      .join('');
    foeRows = [...$('foes').children];
    $('marks').innerHTML = Array.from(
      { length: Math.max(spare, foes.length) },
      () => '<div class="mark" hidden><span></span><em></em><i></i><u></u></div>',
    ).join('');
    marks = [...$('marks').children];
    $('from').innerHTML = '';
    $('hud').hidden = false;
    $('run').hidden = !spare;
    this.boss(null);
    for (const m of marks) m.classList.toggle('small', !!spare);
  },
  aim(x, y, locked, near) {
    const a = $('aim');
    a.style.transform = `translate(${x}px, ${y}px)`;
    a.classList.toggle('on', locked);
    a.classList.toggle('near', near);
  },
  // A bracket on each foe, the runes they are weaving, and an arrow when they are out of view.
  spareMarks(from) {
    for (let i = from; i < marks.length; i++) marks[i].hidden = true;
  },
  // Level, who is left, and the score with its multiplier.
  run(level, left, score, mult, best) {
    const b = $('score'),
      t = left === null ? '' : score.toLocaleString('en-GB');
    if (b.textContent !== t) {
      b.textContent = t;
    }
    b.classList.toggle('best', best > 0 && score > best);
    setText($('mult'), mult > 1 ? `×${mult}` : '');
    setText($('level'), left === null ? '' : `Level ${level}, ${left} left`);
  },
  // A commander gets a bar of its own.
  boss(foe) {
    if ((foe?.id ?? null) === bossId) return;
    bossId = foe?.id ?? null;
    if ($('run').hidden) return;
    $('foes').innerHTML = foe
      ? `<div class="foe boss"><b>${foe.name}</b><div class="bar"><i class="lag"></i><i class="now"></i></div></div>`
      : '';
    foeRows = [...$('foes').children];
  },
  mark(i, foe, x, y, size, distance, visible, angle, above, locked, threat) {
    const el = marks[i];
    if (!el) return;
    el.hidden = !foe.alive;
    if (el.hidden) return;
    el.classList.toggle('away', !visible);
    el.classList.toggle('locked', locked);
    el.classList.toggle('danger', !!foe.casting || !!foe.beam);
    el.classList.toggle('threat', !!threat);
    el.classList.toggle('chief', !!foe.aura);
    el.classList.toggle('led', !!foe.led);
    el.classList.toggle('watching', foe.role === 'watch' && !threat);
    el.style.setProperty('--hp', foe.hp / foe.maxHp);
    el.style.transform = `translate(${x}px, ${y}px)`;
    el.style.setProperty('--s', `${size}px`);
    el.style.setProperty('--a', `${angle}rad`);
    const spell = foe.casting?.spell ?? (foe.beam && 'beam'),
      key = spell || foe.runes.join();
    if (el.dataset.k !== key) {
      el.dataset.k = key;
      el.firstChild.innerHTML = spell ? SPELLS[spell].name : foe.runes.map(rune).join('');
    }
    setText(
      el.children[1],
      `${foe.led ? 'Shielded, ' : ''}${locked ? 'Locked, ' : threat ? 'Attacking you, ' : (DOING[foe.role] ?? '')}${Math.round(distance)} m${above > 5 ? ' ▲' : above < -5 ? ' ▼' : ''}`,
    );
  },
  // Confirms what your shot did: a cross for a hit, a closed ring for a ward.
  hit(kind) {
    const h = $('hitmark');
    h.className = kind;
    void h.offsetWidth;
    h.classList.add('go');
  },
  jolt(i) {
    const el = i < 0 ? document.querySelector('#self .hp') : foeRows[i]?.querySelector('.bar');
    if (!el) return;
    el.classList.remove('jolt');
    void el.offsetWidth;
    el.classList.add('jolt');
  },
  // A wedge round the reticle, pointing at whoever hurt you.
  from(angle, blocked) {
    const el = document.createElement('i');
    el.style.rotate = `${angle}rad`;
    if (blocked) el.className = 'blocked';
    $('from').append(el);
    while ($('from').children.length > 5) $('from').firstChild.remove();
    setTimeout(() => el.remove(), 750);
  },
  // Where the wind blows, seen from where you look, and what it is doing to you.
  wind(angle, strength, me) {
    const el = $('wind'),
      h = me.headwind;
    el.firstElementChild.style.rotate = `${angle}rad`;
    el.firstElementChild.style.scale = 0.75 + strength * 0.6;
    const t = me.draft
      ? 'Slipstream'
      : me.cloudy
        ? 'Thick cloud'
        : h > 0.3
          ? 'Tailwind'
          : h < -0.3
            ? 'Headwind'
            : 'Wind';
    setText(el.lastElementChild, t);
    el.className = me.draft || h > 0.3 ? 'good' : me.cloudy || h < -0.3 ? 'bad' : '';
  },
  edge(k) {
    const el = $('edge');
    el.style.opacity = Math.min(1, k * 2.2);
    el.classList.toggle('hard', k > 0.45);
  },
  // The whole sky from above, turned so that up is where you look: the storm's rim, the ruins, your rivals and your view.
  radar(me, foes, rocks, radius, yaw, lock) {
    const c = $('radar'),
      s = Math.round(c.clientWidth * Math.min(2, devicePixelRatio)) || 1;
    if (c.width !== s) c.width = c.height = s;
    const g = c.getContext('2d'),
      h = s / 2,
      k = (h * 0.9) / radius,
      sy = Math.sin(yaw),
      cy = Math.cos(yaw),
      at = (o) => [h - (o.x * cy - o.z * sy) * k, h - (o.x * sy + o.z * cy) * k];
    g.clearRect(0, 0, s, s);
    g.beginPath();
    g.arc(h, h, h * 0.9, 0, 7);
    g.fillStyle = '#14110fb8';
    g.fill();
    g.lineWidth = s * 0.028;
    g.strokeStyle = me.edge > 0 ? '#ffb27a' : '#a8281c';
    g.stroke();
    g.fillStyle = '#b9b59c';
    for (const o of rocks) {
      const [x, y] = at(o);
      g.beginPath();
      g.arc(x, y, Math.max(s * 0.016, o.r * k * 1.3), 0, 7);
      g.fill();
    }
    const [x, y] = at(me);
    g.fillStyle = '#f3ead624';
    g.beginPath();
    g.moveTo(x, y);
    g.arc(x, y, h * 0.55, -Math.PI / 2 - 0.55, -Math.PI / 2 + 0.55);
    g.fill();
    for (const f of foes)
      if (f.alive) {
        const [a, b] = at(f);
        g.fillStyle = f.aura ? '#f1c56b' : '#ff4fd0';
        g.beginPath();
        g.arc(a, b, s * (f.aura ? 0.05 : 0.034), 0, 7);
        g.fill();
        if (f === lock) {
          g.strokeStyle = '#f1c56b';
          g.lineWidth = s * 0.02;
          g.beginPath();
          g.arc(a, b, s * 0.062, 0, 7);
          g.stroke();
        }
      }
    g.fillStyle = '#2fe0a0';
    g.beginPath();
    g.moveTo(x, y - s * 0.055);
    g.lineTo(x + s * 0.038, y + s * 0.042);
    g.lineTo(x - s * 0.038, y + s * 0.042);
    g.fill();
  },
  // [kind, title, line], or null when you stand in the open.
  hidden(what) {
    const el = $('hidden'),
      key = what?.join() ?? '';
    if (el.dataset.k === key) return;
    el.dataset.k = key;
    el.hidden = !what;
    if (what) {
      el.className = what[0];
      el.innerHTML = `${EYE}<b>${what[1]}</b><span>${what[2]}</span>`;
    }
  },
  // A move that is open to you right now, under the reticle.
  cue(html) {
    const el = $('cue');
    el.hidden = !html;
    if (!html) return;
    el.innerHTML = html;
    relabel(el);
  },
  // A move you have just pulled off, by name.
  move: (title, line) => flash('move', title, line),
  // What the commander has just told the others to do.
  order(title, line) {
    clearTimeout(ordering);
    ordering = setTimeout(() => flash('order', title, line), Math.max(0, calledAt + 1900 - performance.now()));
  },
  // Height tape: you, your rivals, and which way you are going.
  altitude(me, foes, sky, climb) {
    const at = (y) => `${(1 - (y - sky.low) / (sky.high - sky.low)) * 100}%`,
      el = $('alt');
    if (el.children.length !== foes.length + 1)
      el.innerHTML = '<b><span></span></b>' + foes.map(() => '<i></i>').join('');
    const [mine, ...theirs] = el.children;
    mine.style.top = at(me.y);
    theirs.forEach((t, i) => {
      t.style.top = at(foes[i].y);
      t.hidden = !foes[i].alive;
    });
    const way = climb > 0.22 ? 'up' : climb < -0.22 ? 'down' : '';
    if (mine.className !== way) mine.className = way;
    setText(
      mine.firstChild,
      way === 'up'
        ? '▲ Climbing'
        : way === 'down'
          ? '▼ Diving'
          : me.ground
            ? me.wet
              ? 'Wading'
              : 'On foot'
            : `${Math.round(me.alt)} m`,
    );
  },
  lesson(steps, index = 0, progress = 0) {
    const el = $('lesson'),
      step = steps?.[index],
      seen = new Set(steps?.slice(0, index + 1).flatMap((x) => x.shows ?? []));
    for (const id of ['radar', 'dash', 'roll', 'ward', 'book', 'surge'])
      $(id).style.visibility = !step || seen.has(id) ? '' : 'hidden';
    el.hidden = !step;
    if (!step) return;
    if (el.dataset.i !== step.say) {
      el.dataset.i = step.say;
      el.innerHTML = `<p>${step.say} <span class="keys">${step.keys.map((k) => ((k.length > 3 && k === k.toLowerCase()) || k === 'or' ? k : `<kbd>${k}</kbd>`)).join(' ')}</span></p><div class="bar"><i class="now"></i></div><div class="foot"><small>${index + 1} of ${steps.length}</small><button data-do="skip">Skip <kbd>Enter</kbd></button></div>`;
      el.querySelector('button').onclick = () => this.onSkip?.();
    }
    el.querySelector('.now').style.transform = `scaleX(${progress})`;
  },
  // What you have just learnt, and how to cast it. It stays up for the first part of the fight, clear of the middle.
  brief(list) {
    const el = $('brief');
    clearTimeout(briefing);
    el.hidden = !list?.length;
    if (!list?.length) return;
    el.innerHTML = spellLesson(list);
    relabel(el);
    el.style.animation = 'none';
    void el.offsetWidth;
    el.style.animation = '';
    briefing = setTimeout(() => this.brief(null), 12000);
  },
  onSkip: null,
  hide() {
    $('hud').hidden = true;
    $('callout').classList.remove('show');
    this.brief(null);
  },
  show() {
    $('hud').hidden = false;
  },
  update(me, foes) {
    if (!$('run').hidden) foes = foes.filter((f) => f.id === bossId);
    foes.forEach((f, i) => {
      const r = foeRows[i];
      if (!r) return;
      const k = `scaleX(${f.hp / f.maxHp})`;
      r.querySelector('.now').style.transform = r.querySelector('.lag').style.transform = k;
      r.classList.toggle('down', !f.alive);
    });
    for (const i of document.querySelectorAll('#self .hp i')) i.style.transform = `scaleX(${me.hp / me.maxHp})`;
    const c = $('combo'),
      n = me.combo;
    c.hidden = n < 3;
    if (n >= 3 && c.dataset.n !== String(n)) {
      c.dataset.n = n;
      c.innerHTML = `<b>${n}</b> hits<small>+${Math.round(Math.min(40, (n - 1) * 2))}% damage</small>`;
      c.classList.remove('pop');
      void c.offsetWidth;
      c.classList.add('pop');
    }
    setText(
      $('manaText'),
      me.surge
        ? 'Surging'
        : me.gathering
          ? `Gathering from the cloud, ${Math.floor(me.mana)}`
          : me.mana >= SURGE_AT
            ? 'Full. G to surge'
            : `${Math.floor(me.mana)} mana`,
    );
    const bar = document.querySelector('#self .mana');
    bar.classList.toggle('full', me.mana >= SURGE_AT || me.surge);
    bar.classList.toggle('gather', me.gathering);
    const health = document.querySelector('#self .hp');
    health.style.setProperty('--tick', `${2500 / me.maxHp}%`); // a notch for every 25
    health.classList.toggle('low', me.hp < me.maxHp * 0.3);
    setText($('hpText'), `${Math.ceil(me.hp)} / ${me.maxHp} health`);
    document.querySelector('#self .mana i').style.transform = `scaleX(${me.mana / me.maxMana})`;
    slots.forEach((s, i) => {
      const e = me.runes[i] ?? '';
      if (s.dataset.e !== e) {
        s.dataset.e = e;
        s.className = `slot ${e ? `on ${e}` : ''}`;
        s.innerHTML = e ? asShield(e) : '';
      }
    });
    book(me);
    const spell = spellFor(me.runes, me.book),
      cost = (id) => spellCost(me, id);
    setText(
      $('spell'),
      spell
        ? `${SPELLS[spell].name}, ${Math.ceil(cost(spell))} mana`
        : me.runes.length === 1
          ? 'F to strike with it'
          : me.runes.length
            ? 'One more rune'
            : me.charge
              ? `${me.charge.n} charged bolt${me.charge.n > 1 ? 's' : ''}`
              : me.magic?.triple > 0
                ? `Bullet Storm ${Math.ceil(me.magic.triple)}`
                : '',
    );
    $('spell').classList.toggle('short', !!spell && me.mana < cost(spell));
    for (const li of bookRows) {
      li.classList.toggle('can', me.mana >= cost(li.dataset.id));
    }
    for (const [id, left, total] of [
      ['dash', me.dashCd, dashCooldown(me)],
      ['roll', me.rollCd, rollCooldown(me)],
      ['ward', me.wardCd, WARD_COOLDOWN],
      ['surge', me.surge ? 0 : SURGE_AT - me.mana, SURGE_AT],
    ]) {
      $(id).firstElementChild.style.transform = `scaleY(${Math.max(0, left / total)})`;
      $(id).classList.toggle('wait', left > 0);
    }
  },
  noMana() {
    const b = document.querySelector('#self .mana');
    b.classList.remove('short');
    void b.offsetWidth;
    b.classList.add('short');
  },
  number(pos, text, cls = '') {
    if (numbers.length > 26) numbers.shift().el.remove();
    const el = document.createElement('span');
    el.className = cls;
    el.textContent = text;
    $('numbers').append(el);
    numbers.push({ el, pos: pos.clone(), t: 0, dx: (Math.random() - 0.5) * 50 });
  },
  updateNumbers(dt, camera) {
    for (let i = numbers.length - 1; i >= 0; i--) {
      const n = numbers[i];
      n.t += dt / 0.85;
      if (n.t >= 1) {
        n.el.remove();
        numbers.splice(i, 1);
        continue;
      }
      const p = n.pos.clone().project(camera);
      if (p.z > 1) {
        n.el.style.opacity = 0;
        continue;
      }
      const up = 1 - (1 - n.t) ** 2;
      n.el.style.transform = `translate(${((p.x + 1) / 2) * innerWidth + n.dx * up}px, ${((1 - p.y) / 2) * innerHeight - up * 60}px) translate(-50%, -50%)`;
      n.el.style.opacity = Math.min(1, (1 - n.t) * 2.5);
    }
  },
  callout(title, line = '') {
    calledAt = performance.now();
    const c = $('callout');
    c.textContent = title;
    if (line) {
      const s = document.createElement('small');
      s.textContent = line;
      c.append(s);
    }
    c.classList.remove('show');
    void c.offsetWidth;
    c.classList.add('show');
  },
  // `input` hears sliders; `back` is also what Escape does.
  menu(html, actions = {}, kind = '') {
    const m = $('menu'),
      old = document.activeElement,
      keep =
        m.contains(old) &&
        (old.dataset.id
          ? `[data-do="${old.dataset.do}"][data-id="${old.dataset.id}"]`
          : old.dataset.do && `[data-do="${old.dataset.do}"]`),
      was = m.scrollTop,
      same = kind && m.className === kind;
    m.innerHTML = html;
    relabel(m);
    m.className = kind;
    acts = actions;
    m.onclick = (e) => {
      const b = e.target.closest('button');
      if (b && !b.disabled) {
        actions.tap?.();
        actions[b.dataset.do]?.(b);
      }
    };
    m.oninput = (e) => actions.input?.(e.target);
    ((same && keep && m.querySelector(keep)) || m.querySelector('.item, .main, [aria-selected="true"], button'))?.focus(
      { focusVisible: same, preventScroll: true },
    );
    m.scrollTop = same ? was : 0;
  },
  // Escape, arrows and number keys in a menu. True when the key was used.
  key(e) {
    const m = $('menu');
    if (!m.firstChild) return false;
    if (e.code === 'Escape') {
      if (!acts.back) return false;
      acts.back();
      return true;
    }
    const n = /^(Digit|Numpad)([1-3])$/.exec(e.code),
      card = n && m.querySelectorAll('.boons button, .fighters button')[n[2] - 1];
    if (card) {
      card.click();
      return true;
    }
    const way = { ArrowDown: 1, ArrowUp: -1, ArrowRight: 1, ArrowLeft: -1, KeyS: 1, KeyW: -1 }[e.code],
      on = document.activeElement;
    if (!way || (on?.type === 'range' && /Left|Right/.test(e.code))) return false;
    const all = [...m.querySelectorAll('button:not(:disabled), input')];
    if (!all.length) return false;
    const i = all.indexOf(on);
    all[(i + way + all.length) % all.length].focus({ focusVisible: true });
    e.preventDefault();
    return true;
  },
  // The card between levels, coloured like the sky you are heading for.
  travel(card) {
    const el = $('travel');
    if (!card) {
      el.classList.add('gone');
      return;
    }
    el.hidden = false;
    el.classList.remove('gone');
    el.style.background = `linear-gradient(${card.sky.gap}, ${card.sky.mid} 45%, ${card.sky.low})`;
    const { news, fresh } = card;
    el.innerHTML = `<div class="road"><div class="where">${
      news
        ? `<p class="cleared"><b>Level ${news.level} cleared</b> ${whole(news.bonus)} points${news.unhurt ? `, and ${whole(news.unhurt)} more because nothing touched you` : ''}</p><ul class="gains" aria-label="What you gained">${news.gains.map((x, i) => `<li class="${x.gift ? 'gift' : ''}" style="animation-delay:${0.15 + i * 0.12}s"><b>${x.name}</b><span>${x.text}</span></li>`).join('')}</ul>`
        : ''
    }<small>${card.over}</small><h2>${card.name}</h2><p>${card.line}</p>${card.note ? `<p class="note">${card.note}</p>` : ''}</div>${fresh?.length ? `<section class="fresh">${spellLesson(fresh)}</section>` : ''}</div><div class="bar"><i class="now"></i></div><p class="hurry"><kbd>Enter</kbd> to go now</p>`;
    if (scene) el.prepend(scene);
    relabel(el);
  },
  travelled(k) {
    const b = $('travel').querySelector('.now');
    if (b) b.style.transform = `scaleX(${k})`;
  },
  // Achievements slide in one after another, clear of the middle of the picture.
  award(d) {
    awards.push(d);
    if (awards.length === 1) this.nextAward();
  },
  nextAward() {
    const d = awards[0],
      el = $('award');
    if (!d) return;
    el.innerHTML = `<small>${d.over ?? 'Achievement'}</small><b>${d.name}</b><span>${d.text}</span>`;
    el.classList.add('show');
    setTimeout(() => el.classList.remove('show'), 3400);
    setTimeout(() => {
      awards.shift();
      this.nextAward();
    }, 3900);
  },
  spells(on) {
    $('book').hidden = !on;
  },
};
const flash = (id, title, line) => {
  const el = $(id);
  el.innerHTML = `<b>${title}</b><span>${line}</span>`;
  el.classList.remove('show');
  void el.offsetWidth;
  el.classList.add('show');
};
const EYE =
  '<svg viewBox="0 0 32 20" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M1 10Q8 1 16 1t15 9q-7 9-15 9T1 10zm15-6a6 6 0 1 0 0 12 6 6 0 0 0 0-12zm0 3a3 3 0 1 1 0 6 3 3 0 0 1 0-6z"/></svg>';
let acts = {},
  ordering = 0,
  calledAt = -1e4; // when the big words in the middle last came up, so an order can wait for them to go
const awards = [];

export const CONTROLS = `<dl class="keys">
  <dt><kbd>Mouse</kbd></dt><dd>Look and aim, any way you like. Arrow keys look too</dd>
  <dt><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></dt><dd>Run and fly. W goes where you look, Shift climbs, C comes down to land</dd>
  <dt><kbd>Hold click</kbd></dt><dd>Fire. Up close, it swings your blade</dd>
  <dt><kbd>F</kbd></dt><dd>Strike. Lunges from 18 m, and three make a chain. Hold Shift or C on the third for a Rising or Falling Star</dd>
  <dt>${ELEMENTS.map((e) => `${rune(e)}<kbd>${KEYS[e]}</kbd>`).join('')}</dt><dd>Press the runes of a spell in any order, then click to cast. The spells you know are listed bottom left</dd>
  <dt><kbd>Space</kbd></dt><dd>Dash. Keep holding to boost on mana</dd>
  <dt><kbd>A A</kbd><kbd>D D</kbd><kbd>S S</kbd></dt><dd>Roll, or X for any direction. Slips shots</dd>
  <dt><kbd>Right click</kbd></dt><dd>Ward. Just before a shot lands, it sends the shot back. Hold it to keep it up on mana</dd>
  <dt><kbd>G</kbd></dt><dd>Surge, when your mana is full</dd>
  <dt><kbd>T</kbd><kbd>Tab</kbd></dt><dd>Lock on to whoever you face, or let go. Tab takes whoever is attacking you, then the next one round</dd>
  <dt><kbd>H</kbd></dt><dd>Show these controls in the middle of a fight</dd>
  <dt><kbd>Esc</kbd><kbd>M</kbd></dt><dd>Pause, mute</dd></dl>`;
