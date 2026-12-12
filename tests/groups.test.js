import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { validate, render } from '../src/diagram.js';
import { InputError } from '../src/model.js';
const load = name => JSON.parse(readFileSync(`examples/${name}.json`));
const models = ['atividades-agrupadas', 'casos-de-uso-modulos', 'casos-de-uso-processos', 'implantacao-agrupada'];
for (const name of models) {
  test(`${name}: explicit groups validate references and reject misleading input`, () => {
    const m = load(name), before = structuredClone(m); validate(m); assert.deepEqual(m, before);
    const items = m.diagram === 'activity' ? 'nodes' : m.diagram === 'usecase' ? 'useCases' : 'instances';
    for (const change of [
      m => m.groups = null,
      m => m.groups[0].id = m[items][0].id,
      m => m.groups[0].kind = 'ambiguous',
      m => m.groups[0].x = 14,
      m => m.groups[0].kind = 'custom',
      m => m.groups.push({ id: 'unused', name: 'Vazio', kind: 'module' }),
      m => m[items][0].group = 'missing'
    ]) { const invalid = structuredClone(m); change(invalid); assert.throws(() => validate(invalid), InputError); }
    const custom = structuredClone(m); custom.groups[0].kind = 'custom'; custom.groups[0].label = 'Área funcional'; validate(custom);
  });
  test(`${name}: containment, deterministic PNG and visible grouping type`, async () => {
    const m = load(name), first = await render(m), second = await render(m);
    assert.deepEqual(first.png, second.png); assert.doesNotMatch(first.svg, />undefined</u);
    if (m.diagram) {
      for (const item of m.diagram === 'activity' ? m.nodes : m.useCases) {
        const box = first.boxes.get(item.id), group = first.boxes.get(item.group);
        assert.ok(box.x >= group.x && box.y >= group.y && box.x + box.width <= group.x + group.width + 0.1 && box.y + box.height <= group.y + group.height + 0.1, item.id);
      }
      assert.match(first.svg, /data-logical-group=/u);
    } else {
      const ancestors = new Map();
      const walk = (node, parents = []) => { ancestors.set(node.id, parents); for (const c of node.children ?? []) walk(c, [...parents, node.id]); };
      walk(first.graph);
      for (const item of m.instances) assert.ok(ancestors.get(item.id).includes(item.parent), 'physical host preserved');
      assert.equal([...first.graph.children[0].children].length >= 2, true);
      assert.match(first.svg, /Agrupamento lógico/u); assert.match(first.svg, /Grupo lógico \(tracejado\)/u);
    }
  });
}
test('deployment PNGs without groups retain baseline bytes', async () => {
  for (const c of JSON.parse(readFileSync('docs/benchmark.json')).cases) {
    const result = await render(load(c.name));
    assert.equal(createHash('sha256').update(result.png).digest('hex'), c.pngSha256, c.name);
  }
});

test('deployment logical groups distinguish ambiguous host and group IDs', async () => {
  const m = load('implantacao-agrupada');
  m.nodes = [{ id: 'host-a', name: 'Host A' }, { id: 'host', name: 'Host B' }];
  m.groups = [
    { id: 'b', name: 'Grupo B', kind: 'module' },
    { id: 'a-b', name: 'Grupo A-B', kind: 'module' }
  ];
  m.instances = [
    { id: 'instance-one', parent: 'host-a', group: 'b', kind: 'container', name: 'Um', responsibility: 'Trabalho sintético um.' },
    { id: 'instance-two', parent: 'host', group: 'a-b', kind: 'container', name: 'Dois', responsibility: 'Trabalho sintético dois.' }
  ];
  m.relationships = [];
  const result = await render(m), ancestors = new Map(), logicalBoxes = [];
  const walk = (node, parents = []) => { ancestors.set(node.id, parents); if (node.id.startsWith('$logical-')) logicalBoxes.push(node); for (const child of node.children ?? []) walk(child, [...parents, node.id]); };
  walk(result.graph);
  assert.ok(ancestors.get('instance-one').includes('host-a'));
  assert.ok(ancestors.get('instance-two').includes('host'));
  assert.equal(logicalBoxes.length, 2);
  assert.notEqual(logicalBoxes[0].id, logicalBoxes[1].id);
});

test('activity lane IDs stay unique for grouped, ungrouped and separator-rich IDs', async () => {
  const m = load('atividades-agrupadas');
  m.groups = [
    { id: 'g-a', name: 'Grupo A', kind: 'stage' },
    { id: 'g', name: 'Grupo B', kind: 'stage' },
    { id: 'ungrouped', name: 'Grupo C', kind: 'stage' }
  ];
  for (const node of m.nodes) node.group = 'g-a';
  Object.assign(m.nodes.find(node => node.id === 'analyse'), { group: 'g-a', lane: 'b' });
  Object.assign(m.nodes.find(node => node.id === 'decide'), { group: 'g', lane: 'a-b' });
  Object.assign(m.nodes.find(node => node.id === 'request'), { group: 'ungrouped', lane: 'review' });
  Object.assign(m.nodes.find(node => node.id === 'authenticate'), { lane: 'review' });
  delete m.nodes.find(node => node.id === 'authenticate').group;
  m.lanes.push({ id: 'b', name: 'Lane B' }, { id: 'a-b', name: 'Lane A-B' });

  const result = await render(m), laneIds = [];
  const walk = node => { if (node.id.startsWith('$lane-')) laneIds.push(node.id); for (const child of node.children ?? []) walk(child); };
  walk(result.graph);
  assert.equal(laneIds.length, 6);
  assert.equal(new Set(laneIds).size, laneIds.length);
});
