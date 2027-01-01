// Who the view locks on to. It goes by where you are facing, then by who is attacking you, and never by list order.
const CONE = 0.62; // how far off the middle of the picture still counts as facing someone
export const GRUDGE = 4; // seconds an attacker is remembered

const angleTo = (eye, dir, o) => {
  const x = o.x - eye.x,
    y = o.y - eye.y,
    z = o.z - eye.z;
  return Math.acos(Math.max(-1, Math.min(1, (x * dir.x + y * dir.y + z * dir.z) / (Math.hypot(x, y, z) || 1))));
};
const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

// `view` is { foes, eye, dir, attacker, clear }: everyone, where you look from and towards, whoever struck at you last,
// and a test for whether you can see someone.
export function ahead({ foes, eye, dir, attacker, clear = () => true }, cone = CONE) {
  let best = null,
    least = Infinity;
  for (const f of foes) {
    if (!f.alive) continue;
    const a = angleTo(eye, dir, f);
    if (a > cone) continue;
    const score = a + gap(f, eye) * 0.0015 + (clear(f) ? 0 : 0.45) - (f === attacker ? 0.15 : 0);
    if (score < least) {
      least = score;
      best = f;
    }
  }
  return best;
}
const alive = (f) => (f?.alive ? f : null);

// Locking on: whoever you face, else whoever is attacking you, else whoever is nearest.
export function pick(view) {
  const found = ahead(view) ?? alive(view.attacker);
  if (found) return found;
  return view.foes.filter((f) => f.alive).sort((a, b) => gap(a, view.eye) - gap(b, view.eye))[0] ?? null;
}
// After a kill the view only moves on to someone in front of you or attacking you. Otherwise it is yours again.
export const follow = (view) => ahead(view, CONE * 0.75) ?? alive(view.attacker);

// The next one along: an attacker you are not watching comes first, then round to the right.
export function next(view, now) {
  const up = view.foes.filter((f) => f.alive);
  if (!now?.alive) return pick(view);
  if (up.length < 2) return now;
  if (alive(view.attacker) && view.attacker !== now) return view.attacker;
  const face = Math.atan2(now.x - view.eye.x, now.z - view.eye.z),
    turn = (f) => {
      const a = (face - Math.atan2(f.x - view.eye.x, f.z - view.eye.z)) % (Math.PI * 2);
      return a <= 0 ? a + Math.PI * 2 : a;
    };
  return up.filter((f) => f !== now).sort((a, b) => turn(a) - turn(b))[0];
}
