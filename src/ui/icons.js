// Small drawings used in the menus and the fight display.
const SHAPES = {
  rifle: 'M2 10l11-3h28V5h3v2h17v3H45v2H30l-3 6h-5l2-6h-7L4 18l-3-2z',
  longrifle: 'M1 11l10-3h10l2-3h5v3h12V7h23v3H41v2H29l-2 6h-5l1-6h-7L2 19z',
  staff: 'M1 11h36v3H1zM51 1q-13 0-14 11 1 11 14 11-7-4-7-11t7-11zM53 8l7 4-7 4-4-4z',
};
export const weaponIcon = (id) =>
  `<svg class="arm" viewBox="0 0 64 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${SHAPES[id]}"/></svg>`;
