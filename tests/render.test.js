import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { render, wrap, arrowHead } from '../src/render.js';
const near = (a, b) => Math.abs(a - b) < 0.1;
test('arrow tips follow final segment in all four directions', () => {
  assert.equal(arrowHead([{ x: 10, y: 0 }, { x: 10, y: 20 }]), 'M6,13 L10,20 L14,13');
  assert.equal(arrowHead([{ x: 10, y: 20 }, { x: 10, y: 0 }]), 'M14,7 L10,0 L6,7');
  assert.equal(arrowHead([{ x: 0, y: 10 }, { x: 20, y: 10 }]), 'M13,14 L20,10 L13,6');
  assert.equal(arrowHead([{ x: 20, y: 10 }, { x: 0, y: 10 }]), 'M7,6 L0,10 L7,14');
});
test('wrap preserves long tokens and accented text', () => {
  assert.deepEqual(wrap('ação repetida', 42, 10), ['ação', 'repetid', 'a']);
  assert.deepEqual(wrap('abcdefghijk', 30, 10), ['abcde', 'fghij', 'k']);
});
for (const name of ['simples', 'implantacao', 'denso', 'cli-local', 'cenarios/comercio', 'cenarios/fila', 'cenarios/sincronizacao', 'cenarios/contingencia']) test(`${name}: PNG, containment, routing, labels and repeatability`, async () => {
  const model = JSON.parse(await readFile(new URL(`../examples/${name}.json`, import.meta.url), 'utf8'));
  const first = await render(model), second = await render(model);
  assert.deepEqual(first.png, second.png);
  assert.equal(first.png.readUInt32BE(16), Math.round(first.width * 1.5));
  assert.equal(first.png.readUInt32BE(20), Math.round(first.height * 1.5));
  const boxes = new Map(), allEdges = [];
  function visit(node, ox = 0, oy = 0) {
    const x = ox + (node.x ?? 0), y = oy + (node.y ?? 0);
    boxes.set(node.id, { x, y, w: node.width, h: node.height });
    for (const child of node.children ?? []) {
      assert.ok(child.x >= 0 && child.y >= 0);
      assert.ok(child.x + child.width <= node.width + 0.1);
      assert.ok(child.y + child.height <= node.height + 0.1);
      visit(child, x, y);
    }
    for (const [i, a] of (node.children ?? []).entries()) for (const b of (node.children ?? []).slice(i + 1)) {
      assert.ok(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y, 'siblings overlap');
    }
    allEdges.push(...(node.edges ?? []));
  }
  visit(first.graph);
  assert.equal(allEdges.length, model.relationships.length);
  for (const edge of allEdges) {
    const origin = boxes.get(edge.container ?? '$root');
    assert.ok(edge.sections?.length);
    const onBoundary = (point, id) => {
      const box = boxes.get(id), x = origin.x + point.x, y = origin.y + point.y;
      return ((near(x, box.x) || near(x, box.x + box.w)) && y >= box.y - 0.1 && y <= box.y + box.h + 0.1) || ((near(y, box.y) || near(y, box.y + box.h)) && x >= box.x - 0.1 && x <= box.x + box.w + 0.1);
    };
    assert.ok(onBoundary(edge.sections[0].startPoint, edge.sources[0]), 'source boundary');
    assert.ok(onBoundary(edge.sections.at(-1).endPoint, edge.targets[0]), 'target boundary');
    for (const section of edge.sections) {
      const points = [section.startPoint, ...(section.bendPoints ?? []), section.endPoint];
      for (let i = 1; i < points.length; i++) assert.ok(near(points[i].x, points[i - 1].x) || near(points[i].y, points[i - 1].y), 'orthogonal');
    }
    for (const label of edge.labels) assert.ok(Number.isFinite(label.x) && Number.isFinite(label.y));
    // Protect the SVG translation of edges whose ELK container differs from root.
    const p = edge.sections[0].startPoint;
    const header = 46 + wrap(model.title, Math.max(first.graph.width, 340) - 32, 20).length * 25;
    assert.ok(first.svg.includes(`M${origin.x + p.x},${origin.y + p.y + header}`));
  }
});
test('XML metacharacters stay text; no SVG injection', async () => {
  const model = JSON.parse(await readFile(new URL('../examples/simples.json', import.meta.url), 'utf8'));
  model.title = '<image href="x"/> & ações';
  const { svg } = await render(model);
  assert.ok(svg.includes('&lt;image'));
  assert.ok(!svg.includes('<image'));
});
