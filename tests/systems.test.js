import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validate, render } from '../src/diagram.js';
import { InputError } from '../src/model.js';
const model = () => JSON.parse(readFileSync('examples/atividades.json', 'utf8'));

test('explicit responsible systems and local technology catalog are validated', () => {
  const source = model(), before = structuredClone(source);
  validate(source); assert.deepEqual(source, before);
  for (const change of [
    m => m.systems = null,
    m => m.systems[0].icon = '../custom.svg',
    m => m.systems[0].name = 'Nossa aplicação',
    m => m.systems[0].mark = 'MS',
    m => m.systems[1].mark = '<svg>',
    m => m.systems[0].external = 'sim',
    m => m.systems[0].id = m.nodes[0].id,
    m => m.nodes.find(n => n.type === 'action').system = 'absent',
    m => m.nodes[0].system = 'identity'
  ]) { const invalid = model(); change(invalid); assert.throws(() => validate(invalid), InputError); }
});

test('system logos/captions reserve space and generic icons are never inferred', async () => {
  const source = model(), result = await render(source);
  assert.match(result.svg, /data-system-caption="identity"/u);
  assert.match(result.svg, /Microsoft Entra ID/u);
  assert.match(result.svg, />AU<\/text>/u);
  assert.doesNotMatch(result.svg, /data-icon="action"/u);
  for (const node of source.nodes.filter(n => n.system)) {
    const box = result.boxes.get(node.id), caption = box.caption;
    assert.ok(caption.height > 0);
    const titleBottom = box.y + (box.height - caption.height) / 2 + (box.lines.length - 1) * 23 / 2 + 10;
    assert.ok(titleBottom < box.y + box.height - caption.height, `${node.id}: title/caption collision`);
  }
  const blank = model(); delete blank.systems;
  for (const n of blank.nodes) { delete n.system; delete n.icon; }
  assert.doesNotMatch((await render(blank)).svg, /data-icon=|data-system-caption=/u);
});
