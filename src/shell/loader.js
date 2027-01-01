// The loading screen. Its markup and first styles sit in index.html, so it is there before anything else has arrived.
const $ = (id) => document.getElementById(id);
const TIPS = [
  'Raise your ward at the last moment and a shot goes back harder than it came.',
  'Two runes make a spell, three make a greater one.',
  'Freeze a rival, then strike with fire or a finisher to shatter them.',
  'Fell the commander first. Their troops are shielded until you do.',
  'Your mana returns faster with your feet on the ground.',
  'Trees hide you and stop shots, until they come down.',
];
let at = 0,
  creep = 0,
  slow = 0;
const show = (k) => {
  at = Math.max(at, k);
  $('loadBar').style.transform = `scaleX(${at})`;
  $('load').setAttribute('aria-valuenow', Math.round(at * 100));
};
export const note = (text) => {
  $('loadNote').textContent = text;
};
// While the download runs there is no telling how much is left, so the bar edges forward and never claims to be done.
export function arriving() {
  note(TIPS[Math.floor(Math.random() * TIPS.length)]);
  creep = setInterval(() => show(at + (0.4 - at) * 0.05), 120);
  slow = setTimeout(() => {
    note('Still coming. The first visit is the slowest; after that it is kept on your computer.');
  }, 12000);
}
// Say what is happening, then let the page draw it before the work begins.
export async function stage(text, k) {
  performance.mark(`load: ${text || '…'}`); // so slow steps show up in the browser's own profiler
  clearInterval(creep);
  clearTimeout(slow);
  if (text) $('loadText').textContent = text;
  show(k);
  await new Promise((go) => {
    const t = setTimeout(go, 60);
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        clearTimeout(t);
        go();
      }),
    );
  });
}
export function ready() {
  performance.mark('load: ready');
  show(1);
  $('load').classList.add('gone');
  setTimeout(() => $('load')?.remove(), 700);
}
export function failed(text, why) {
  clearInterval(creep);
  clearTimeout(slow);
  $('loadText').textContent = text;
  note(why);
  $('loadBar').parentElement.hidden = true;
  const b = $('loadAgain');
  b.hidden = false;
  b.onclick = () => location.reload();
  b.focus();
}
