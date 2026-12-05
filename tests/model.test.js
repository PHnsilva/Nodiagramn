import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { validate, InputError } from '../src/model.js';
const example = JSON.parse(await readFile(new URL('../examples/implantacao.json', import.meta.url), 'utf8'));
test('accepts nested deployment, instances, external and all statuses', () => assert.equal(validate(example), example));
const invalid = [
  ['missing title', m => delete m.title, /title/],
  ['unknown version', m => m.version = 2, /version/],
  ['unknown field/coordinates', m => m.instances[0].x = 10, /desconhecido/],
  ['missing responsibility', m => delete m.instances[0].responsibility, /responsibility/],
  ['duplicate across categories', m => m.externals[0].id = 'host', /duplicado/],
  ['invalid ID', m => m.nodes[0].id = '$root', /id/],
  ['missing parent', m => m.instances[0].parent = 'absent', /ausente/],
  ['parent is not a deployment', m => m.instances[0].parent = 'db', /inválido/],
  ['cycle', m => m.nodes[0].parent = 'storage', /ciclo/],
  ['self parent', m => m.nodes[0].parent = 'host', /ciclo/],
  ['missing reference', m => m.relationships[0].to = 'absent', /referência/],
  ['group relation', m => m.relationships[0].to = 'host', /grupos/],
  ['self relation', m => m.relationships[0].to = 'web', /diferentes/],
  ['missing label', m => delete m.relationships[0].label, /label/],
  ['duplicate relation', m => m.relationships.push(m.relationships[0]), /duplicada/],
  ['unknown status', m => m.instances[0].status = 'ativo', /status/],
  ['unknown kind', m => m.instances[0].kind = 'person', /kind/],
  ['null item', m => m.nodes[0] = null, /objeto/],
  ['non-array', m => m.instances = {}, /array/],
  ['null externals', m => m.externals = [null], /objeto/],
  ['null external collection', m => m.externals = null, /array/],
  ['incomplete model', m => m.nodes = [], /array/],
  ['oversized text', m => m.title = 'x'.repeat(101), /100/],
  ['control character', m => m.title = 'bad\u0000', /controles/]
];
for (const [name, change, pattern] of invalid) test(`rejects ${name}`, () => {
  const model = structuredClone(example); change(model);
  assert.throws(() => validate(model), error => error instanceof InputError && pattern.test(error.message));
});
test('relationship cycles are valid; only containment must be acyclic', () => {
  const model = structuredClone(example);
  model.relationships.push({ from: 'db', to: 'web', label: 'Notifica' });
  validate(model);
});
