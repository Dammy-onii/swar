// The shape of the code itself: every import points at something real, and the layers stay apart.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';

const root = join(import.meta.dirname, '../src');
const files = readdirSync(root, { recursive: true }).filter((f) => f.endsWith('.js'));
const code = new Map(files.map((f) => [f, readFileSync(join(root, f), 'utf8')]));
const offers = (f) => {
  const s = code.get(f).replace(/ \/\/ .*$/gm, ''); // a comment may stand between two names
  const lists = [...s.matchAll(/^export (?:let|const) ([^;=]+(?:=[^;]*)?);/gm)].map((m) => m[1]);
  return new Set([
    ...[...s.matchAll(/^export (?:async )?(?:function\*?|const|let) (\w+)/gm)].map((m) => m[1]),
    ...lists.flatMap((l) => [...l.matchAll(/(?:^|,\s*)(\w+) =/g)].map((m) => m[1])),
  ]);
};
const imports = (f) =>
  [...code.get(f).matchAll(/^import (?:\{([^}]+)\}|\* as \w+) from '(\.[^']+)'/gm)].map(([, names, path]) => ({
    from: relative(root, join(root, dirname(f), path)),
    names: names ? names.split(',').map((n) => n.trim()).filter(Boolean) : [], // prettier-ignore
  }));

test('every import exists', () => {
  for (const f of files)
    for (const { from, names } of imports(f)) {
      assert.ok(code.has(from), `${f} imports ${from}, which is not there`);
      for (const n of names) assert.ok(offers(from).has(n), `${f} imports ${n}, which ${from} does not export`);
    }
});
test('the rules know nothing of the screen, and nothing goes round in circles', () => {
  for (const f of files.filter((f) => f.startsWith('rules')))
    for (const { from } of imports(f)) assert.ok(from.startsWith('rules'), `${f} reaches into ${from}`);
  const done = new Set();
  const visit = (f, trail) => {
    assert.ok(!trail.includes(f), `circle: ${[...trail, f].join(' > ')}`);
    if (done.has(f)) return;
    for (const { from } of imports(f)) visit(from, [...trail, f]);
    done.add(f);
  };
  for (const f of files) visit(f, []);
});
