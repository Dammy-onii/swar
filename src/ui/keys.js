// Key names as they are printed on this keyboard. The controls go by where a key sits, so on a French keyboard the
// flying keys are Z Q S D, and that is what the game should call them.
const printed = new Map(); // from the letter on a US keyboard to the one the player sees

export function relabel(root = document) {
  if (!printed.size) return;
  for (const el of root.querySelectorAll('kbd')) {
    el.dataset.us ??= el.textContent;
    el.textContent = el.dataset.us.replace(/\b[A-Z]\b/g, (letter) => printed.get(letter) ?? letter);
  }
}

function learn(code, key) {
  const letter = /^Key([A-Z])$/.exec(code)?.[1];
  const seen = key.toUpperCase();
  if (!letter || !/^[A-Z]$/.test(seen) || (printed.get(letter) ?? letter) === seen) return false;
  printed.set(letter, seen);
  return true;
}

// Chrome and Edge will say outright. Elsewhere, pick it up as keys are pressed.
navigator.keyboard
  ?.getLayoutMap?.()
  .then((map) => {
    for (const [code, key] of map) learn(code, key);
    relabel();
  })
  .catch(() => {});
addEventListener('keydown', (e) => {
  if (!e.ctrlKey && !e.altKey && !e.metaKey && !e.repeat && learn(e.code, e.key)) relabel();
});
