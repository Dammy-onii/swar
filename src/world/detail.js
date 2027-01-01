// How much of the finer detail is left out. At 0 everything is drawn; each step up drops more of what is hardest to miss in a
// fight, and never anything the rules know about: every tree, rock and cloud you can hide behind is always there.
export const LEAST = 3;
export const detail = { level: 0 };
export const by = (steps) => steps[detail.level];
