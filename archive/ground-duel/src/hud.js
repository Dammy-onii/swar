// Everything drawn as HTML: bars, runes, damage numbers and menus.
import { SPELLS, spellFor, dashCooldown, WARD_COOLDOWN } from './sim.js';

const $ = (id) => document.getElementById(id);
const PATHS = { fire: 'M12 2c1 5 6 7 6 13a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 2 3 4 1-3 1-6 1-10z', frost: 'M12 1l6 11-6 11L6 12z', storm: 'M14 1L4 14h7l-2 9 11-14h-7z' };
export const KEYS = { fire: 'Q', frost: 'E', storm: 'R' };
export const rune = (e) => `<svg class="rune ${e}" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="${PATHS[e]}"/></svg>`;
const setText = (el, t) => { if (el.textContent !== t) el.textContent = t; };

$('book').innerHTML = Object.entries(SPELLS).map(([id, s]) => `<li data-id="${id}">${s.runes.map((r) => `${rune(r)}<kbd>${KEYS[r]}</kbd>`).join('')}<b>${s.name}</b></li>`).join('');
const bookRows = [...$('book').children], slots = [...document.querySelectorAll('.slot')];
let foeRows = [];
const numbers = [];

export const hud = {
  begin(foes) {
    $('foes').innerHTML = foes.map((f) => `<div class="foe"><b>${f.name}</b><div class="bar"><i class="lag"></i><i class="now"></i></div></div>`).join('');
    foeRows = [...$('foes').children];
    $('hud').hidden = false;
  },
  hide() { $('hud').hidden = true; $('callout').classList.remove('show'); },
  show() { $('hud').hidden = false; },
  update(me, foes) {
    foes.forEach((f, i) => {
      const r = foeRows[i], k = `scaleX(${f.hp / f.maxHp})`;
      r.querySelector('.now').style.transform = r.querySelector('.lag').style.transform = k;
      r.classList.toggle('down', !f.alive);
    });
    for (const i of document.querySelectorAll('#self .hp i')) i.style.transform = `scaleX(${me.hp / me.maxHp})`;
    setText($('hpText'), `${Math.ceil(me.hp)} / ${me.maxHp}`);
    document.querySelector('#self .mana i').style.transform = `scaleX(${me.mana / me.maxMana})`;
    slots.forEach((s, i) => { const e = me.runes[i] ?? ''; if (s.dataset.e !== e) { s.dataset.e = e; s.className = `slot ${e ? `on ${e}` : ''}`; s.innerHTML = e ? rune(e) : ''; } });
    const spell = spellFor(me.runes), cost = (id) => SPELLS[id].mana * me.mods.cost;
    setText($('spell'), spell ? SPELLS[spell].name : '');
    $('spell').classList.toggle('short', !!spell && me.mana < cost(spell));
    for (const li of bookRows) { li.classList.toggle('can', me.mana >= cost(li.dataset.id)); li.classList.toggle('next', li.dataset.id === spell); }
    for (const [id, left, total] of [['dash', me.dashCd, dashCooldown(me)], ['ward', me.wardCd, WARD_COOLDOWN]]) {
      $(id).firstElementChild.style.transform = `scaleY(${left / total})`; $(id).classList.toggle('wait', left > 0);
    }
  },
  noMana() { const b = document.querySelector('#self .mana'); b.classList.remove('short'); void b.offsetWidth; b.classList.add('short'); },
  number(pos, text, cls = '') {
    if (numbers.length > 26) numbers.shift().el.remove();
    const el = document.createElement('span'); el.className = cls; el.textContent = text; $('numbers').append(el);
    numbers.push({ el, pos: pos.clone(), t: 0, dx: (Math.random() - 0.5) * 50 });
  },
  updateNumbers(dt, camera) {
    for (let i = numbers.length - 1; i >= 0; i--) {
      const n = numbers[i]; n.t += dt / 0.85;
      if (n.t >= 1) { n.el.remove(); numbers.splice(i, 1); continue; }
      const p = n.pos.clone().project(camera), up = 1 - (1 - n.t) ** 2;
      n.el.style.transform = `translate(${(p.x + 1) / 2 * innerWidth + n.dx * up}px, ${(1 - p.y) / 2 * innerHeight - up * 60}px) translate(-50%, -50%)`;
      n.el.style.opacity = Math.min(1, (1 - n.t) * 2.5);
    }
  },
  callout(title, line = '') {
    const c = $('callout'); c.textContent = title;
    if (line) { const s = document.createElement('small'); s.textContent = line; c.append(s); }
    c.classList.remove('show'); void c.offsetWidth; c.classList.add('show');
  },
  menu(html, actions = {}) {
    $('menu').innerHTML = html;
    $('menu').onclick = (e) => { const b = e.target.closest('button'); if (b) actions[b.dataset.do]?.(b); };
    $('menu').querySelector('button')?.focus({ focusVisible: false });
  },
};

export const CONTROLS = `<dl class="keys">
  <dt><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></dt><dd>Move</dd>
  <dt><kbd>Hold click</kbd></dt><dd>Fire bolts. Hits give back mana</dd>
  <dt>${['fire', 'frost', 'storm'].map((e) => `${rune(e)}<kbd>${KEYS[e]}</kbd>`).join('')}</dt><dd>Weave two runes, then click to cast the spell they make</dd>
  <dt><kbd>Space</kbd></dt><dd>Dash through anything</dd>
  <dt><kbd>Right click</kbd></dt><dd>Ward. Throws shots back</dd>
  <dt><kbd>Esc</kbd><kbd>M</kbd></dt><dd>Pause, mute</dd></dl>`;
