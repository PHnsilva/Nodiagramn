import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { validate, render } from '../src/diagram.js';
import { InputError } from '../src/model.js';
import { umlWidth } from '../src/uml-type.js';
const model = () => JSON.parse(readFileSync('examples/casos-de-uso.json', 'utf8'));

test('usecase accepts explicit notation without mutation and keeps activity/deployment', () => {
  const source = model(), before = structuredClone(source);
  assert.equal(validate(source), source); assert.deepEqual(source, before);
  for (const path of ['examples/atividades.json', 'examples/simples.json']) validate(JSON.parse(readFileSync(path)));
});
const invalid = [
  ['vertical', m => m.direction = 'horizontal'], ['icon', m => m.useCases[0].icon = '../custom.svg'], ['version', m => m.version = 0], ['system', m => m.system = ''], ['array', m => m.actors = null],
  ['ID duplicado', m => m.useCases[0].id = m.actors[0].id],
  ['campo desconhecido', m => m.useCases[0].x = 50],
  ['name', m => m.actors[0].name = 'A'.repeat(101)],
  ['referência', m => m.relationships[0].to = 'absent'],
  ['association exige', m => m.relationships[0].to = m.actors[1].id],
  ['exige dois casos', m => m.relationships.find(r => r.type === 'include').from = m.actors[0].id],
  ['extend exige', m => m.relationships.find(r => r.type === 'extend').to = m.actors[0].id],
  ['origem e destino', m => m.relationships[0].to = m.relationships[0].from],
  ['somente em extend', m => m.relationships[0].condition = 'condição'],
  ['sem colchetes', m => m.relationships.find(r => r.type === 'extend').condition = '[condição]'],
  ['relação duplicada', m => m.relationships.push({ ...m.relationships[0], from: m.relationships[0].to, to: m.relationships[0].from })],
  ['ciclo em include', m => m.relationships.push({ type: 'include', from: 'validate', to: 'request' })],
  ['sem relação', m => m.actors.push({ id: 'unused', name: 'Sem relação' })],
  ['type', m => m.relationships[0].type = 'extends'],
  ['array', m => m.useCases = Array(61).fill(m.useCases[0])]
];
for (const [message, mutate] of invalid) test(`usecase rejects ${message}`, () => {
  const source = model(); mutate(source);
  assert.throws(() => validate(source), error => error instanceof InputError && error.message.includes(message));
});

for (const direction of ['vertical', undefined]) test(`usecase boundary, actor connections, dependency directions and PNG: ${direction}`, async () => {
  const source = { ...model(), direction }, result = await render(source), second = await render(source);
  assert.deepEqual(result.png, second.png);
  assert.match(result.svg, /data-system="boundary"/u);
  assert.match(result.svg, /«include»/u); assert.match(result.svg, /«extend»/u);
  assert.match(result.svg, /stroke-dasharray="6 4"/u);
  const boundary = result.boxes.get('$system');
  for (const item of source.useCases) {
    const box = result.boxes.get(item.id);
    assert.ok(box.x > boundary.x && box.y > boundary.y && box.x + box.width < boundary.x + boundary.width && box.y + box.height < boundary.y + boundary.height);
  }
  for (const item of source.actors) {
    const box = result.boxes.get(item.id);
    assert.ok(box.x + box.width <= boundary.x || box.y + box.height <= boundary.y || box.x >= boundary.x + boundary.width || box.y >= boundary.y + boundary.height, item.id);
  }
  for (const [i, relation] of source.relationships.entries()) {
    assert.equal(result.svg.includes(`data-arrow="$e${i}"`), relation.type !== 'association');
    const route = result.routes.find(r => r.from === relation.from && r.to === relation.to);
    assert.ok(route, JSON.stringify(relation));
    if (relation.type === 'association') {
      const actor = result.boxes.get(relation.from), start = route.points[0];
      assert.ok(Math.abs(start.x - actor.x - actor.anchor.x) < 0.1);
      assert.ok(Math.abs(start.y - actor.y - actor.anchor.y) < 0.1);
    }
    const ellipse = result.boxes.get(relation.to), end = route.points.at(-1);
    const equation = ((end.x - ellipse.x - ellipse.width / 2) / (ellipse.width / 2)) ** 2 + ((end.y - ellipse.y - ellipse.height / 2) / (ellipse.height / 2)) ** 2;
    assert.ok(Math.abs(equation - 1) < 0.01, `${relation.to}: endpoint outside ellipse`);
    for (let i = 1; i < route.points.length; i++) assert.ok(Math.abs(route.points[i].x - route.points[i - 1].x) < 0.1 || Math.abs(route.points[i].y - route.points[i - 1].y) < 0.1);
  }
  const reverse = structuredClone(source);
  reverse.relationships.filter(r => r.type === 'association').forEach(r => [r.from, r.to] = [r.to, r.from]);
  assert.deepEqual((await render(reverse)).png, result.png);
});

test('usecase long names and XML remain escaped and inside ellipses', async () => {
  const source = model(); source.system = 'Portal <acesso> & análise';
  source.actors[0].name = 'Solicitante e representante com autorização de acesso';
  source.useCases.forEach((c, i) => c.name = `Caso ${i} <validar> & registrar uma solicitação com informações complementares e acentos`);
  const result = await render(source);
  assert.match(result.svg, /&lt;validar&gt;/u);
  assert.match(result.svg, /&amp;/u);
  assert.doesNotMatch(result.svg, /<validar>/u);
  for (const c of source.useCases) {
    const box = result.boxes.get(c.id); assert.ok(box.lines.length > 1);
    assert.ok(box.height > 88);
  }
});

test('usecase configures outline/avatar/stick independently from color and reserves icon space', async () => {
  const source = model(), visual = await render(source);
  assert.ok(visual.height > visual.width);
  assert.match(visual.svg, /data-actor-style="outline"/u);
  assert.match(visual.svg, /stroke-width="3.2"/u);
  assert.doesNotMatch(visual.svg, /radialGradient|data-avatar-design|#c6d3df/u);
  assert.match(visual.svg, /font-family="Inter SemiBold"/u);


  assert.match(visual.svg, /font-weight="600"/u);
  assert.match(visual.svg, /font-size="20"/u);
  assert.match(visual.svg, /data-system-caption="identity"/u);
  for (const item of source.useCases.filter(c => c.icon)) {
    const box = visual.boxes.get(item.id);
    for (const line of box.lines) assert.ok(box.width / 2 + 20 - umlWidth(line, 20) / 2 >= 36 + 22 + 8, 'icon/text gap');
  }
  for (const presentation of [{ theme: 'classic' }, { theme: 'classic', actorStyle: 'outline', icons: true }, { theme: 'expressive', actorStyle: 'stick', icons: false }, { theme: 'classic', actorStyle: 'avatar', icons: true }]) {
    const result = await render({ ...source, presentation });
    assert.match(result.svg, new RegExp(`data-actor-style="${presentation.actorStyle ?? 'stick'}"`, 'u'));
    assert.deepEqual(result.routes.map(r => [r.from, r.to]), visual.routes.map(r => [r.from, r.to]));
    if (presentation.icons === false || presentation.theme === 'classic' && presentation.icons !== true) assert.doesNotMatch(result.svg, /data-icon=/u);
    for (const actor of source.actors) assert.ok(result.svg.includes(`>${actor.name}</text>`));
  }
  for (const presentation of [null, { actorStyle: 'unknown' }, { theme: 'unknown' }, { icons: 'true' }, { font: 'custom' }]) assert.throws(() => validate({ ...source, presentation }), InputError);
});

test('usecase automatic vertical columns avoid bodies and labels for dense and long models', async () => {
  const source = model();
  for (let i = 0; i < 8; i++) {
    source.useCases.push({ id: `extra${i}`, name: `Analisar solicitação adicional ${i} com informações complementares`, icon: 'review' });
    source.relationships.push({ type: 'association', from: 'reviewer', to: `extra${i}` });
  }
  const result = await render(source);
  const cases = source.useCases.map(c => result.boxes.get(c.id));
  assert.equal(new Set(cases.map(c => c.x)).size, 1);
  const labels = result.graph.edges.flatMap(e => e.labels);
  for (const [i, a] of labels.entries()) for (const b of labels.slice(i + 1)) {
    assert.ok(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y, 'dependency labels overlap');
  }
  for (const route of result.routes) for (let j = 1; j < route.points.length; j++) {
    const a = route.points[j - 1], b = route.points[j];
    for (const box of cases) {
      const horizontalInside = Math.abs(a.y - b.y) < 0.1 && a.y > box.y + 1 && a.y < box.y + box.height - 1 && Math.max(a.x, b.x) > box.x + 1 && Math.min(a.x, b.x) < box.x + box.width - 1;
      const verticalInside = Math.abs(a.x - b.x) < 0.1 && a.x > box.x + 1 && a.x < box.x + box.width - 1 && Math.max(a.y, b.y) > box.y + 1 && Math.min(a.y, b.y) < box.y + box.height - 1;
      assert.ok(!horizontalInside && !verticalInside, `${route.from} → ${route.to}: body crossing`);
    }
  }
});

test('usecase keeps independent cases of each actor together to avoid crossed associations', async () => {
  const source = {
    version: 1, diagram: 'usecase', title: 'Catálogo sintético', system: 'Portal',
    actors: [{ id: 'reader', name: 'Leitor' }, { id: 'reviewer', name: 'Revisor' }],
    useCases: Array.from({ length: 6 }, (_, i) => ({ id: `case${i}`, name: `Objetivo ${i}` })),
    relationships: [0, 1, 2, 3, 4, 5].map(i => ({ type: 'association', from: i === 0 || i === 5 ? 'reader' : 'reviewer', to: `case${i}` }))
  };
  const result = await render(source);
  const ordered = [...source.useCases].sort((a, b) => result.boxes.get(a.id).y - result.boxes.get(b.id).y).map(c => c.id);
  assert.equal(Math.abs(ordered.indexOf('case0') - ordered.indexOf('case5')), 1, 'reader cases stay adjacent');
  const first = result.routes.find(r => r.from === 'reader' && r.to === 'case0');
  const last = result.routes.find(r => r.from === 'reader' && r.to === 'case5');
  const reviews = result.routes.filter(r => r.from === 'reviewer');
  const intersects = (a, b, c, d) => {
    const horizontal = Math.abs(a.y - b.y) < 0.01, otherHorizontal = Math.abs(c.y - d.y) < 0.01;
    if (horizontal === otherHorizontal) return false;
    if (!horizontal) return intersects(c, d, a, b);
    return c.x > Math.min(a.x, b.x) + 0.01 && c.x < Math.max(a.x, b.x) - 0.01 &&
      a.y > Math.min(c.y, d.y) + 0.01 && a.y < Math.max(c.y, d.y) - 0.01;
  };
  for (const one of [first, last]) for (const two of reviews) {
    for (let i = 1; i < one.points.length; i++) for (let j = 1; j < two.points.length; j++) {
      assert.ok(!intersects(one.points[i - 1], one.points[i], two.points[j - 1], two.points[j]), 'independent actors must not cross in this separable layout');
    }
  }
});

test('usecase multiline extend conditions stay within the diagram bounds', async () => {
  const source = model();
  const extend = source.relationships.find(r => r.type === 'extend');
  extend.condition = Array.from({ length: 50 }, () => 'a').join('\n');
  const result = await render(source);
  const label = result.graph.edges.flatMap(edge => edge.labels).find(entry => entry.text.startsWith('«extend»'));
  assert.ok(label, 'extend label is present');
  assert.ok(label.text.split('\n').length >= 50, 'condition line breaks are retained');
  assert.ok(label.y >= 0, `label starts inside graph (${label.y})`);
  assert.ok(label.y + label.height <= result.graph.height, 'label ends inside graph');
  const route = result.routes.find(edge => edge.from === extend.from && edge.to === extend.to);
  const ellipseEquation = (point, box) => ((point.x - box.x - box.width / 2) / (box.width / 2)) ** 2 + ((point.y - box.y - box.height / 2) / (box.height / 2)) ** 2;
  assert.ok(Math.abs(ellipseEquation(route.points[0], result.boxes.get(extend.from)) - 1) < 0.01, 'route starts on the source ellipse');
  assert.ok(Math.abs(ellipseEquation(route.points.at(-1), result.boxes.get(extend.to)) - 1) < 0.01, 'route ends on the target ellipse');
});

test('usecase dependency tracks reserve the vertical extent of multiline labels', async () => {
  const source = model(), condition = Array.from({ length: 50 }, () => 'a').join('\n');
  source.actors = [{ id: 'requester', name: 'Solicitante' }, { id: 'reviewer', name: 'Revisor' }];
  source.useCases = [1, 2, 3, 4].map(number => ({ id: `case${number}`, name: `Etapa ${number}` }));
  source.relationships = [
    { type: 'association', from: 'requester', to: 'case1' },
    { type: 'extend', from: 'case1', to: 'case2', condition },
    { type: 'association', from: 'reviewer', to: 'case3' },
    { type: 'extend', from: 'case3', to: 'case4', condition }
  ];
  source.systems = [];
  source.presentation.icons = false;
  const result = await render(source);
  const system = result.boxes.get('$system');
  const labels = result.graph.edges.flatMap(edge => edge.labels).filter(entry => entry.text.startsWith('«extend»'));
  assert.equal(labels.length, 2);
  assert.notEqual(labels[0].x, labels[1].x, 'overlapping labels use different dependency rails');
  for (const [index, first] of labels.entries()) for (const second of labels.slice(index + 1)) {
    assert.ok(first.x + first.width <= second.x || second.x + second.width <= first.x || first.y + first.height <= second.y || second.y + second.height <= first.y, 'multiline label backgrounds do not overlap');
  }
  for (const entry of labels) {
    assert.ok(entry.y >= 0, 'label begins inside the PNG graph');
    assert.ok(entry.y + entry.height <= result.graph.height, 'label ends inside the PNG graph');
    assert.ok(entry.y + entry.height <= system.y + system.height, 'label stays within the system boundary');
  }
});

test('usecase system captions remain inside very tall ellipses', async () => {
  const source = model();
  source.presentation.icons = false;
  const item = source.useCases.find(entry => entry.id === 'request');
  item.name = Array.from({ length: 50 }, () => 'a').join('\n');
  item.system = 'identity';
  const result = await render(source), ellipse = result.boxes.get(item.id), caption = result.captionBoxes.get(item.id);
  assert.ok(caption, 'system caption is present');
  const contentTop = (ellipse.height - (ellipse.lines.length * 25 + 14 + caption.height)) / 2;
  const finalTextBottom = ellipse.y + contentTop + 20 + (ellipse.lines.length - 1) * 25 + 5;
  assert.ok(caption.y >= finalTextBottom + 8, 'system caption stays below the use-case name');
  const inside = (x, y) => ((x - ellipse.x - ellipse.width / 2) / (ellipse.width / 2)) ** 2 + ((y - ellipse.y - ellipse.height / 2) / (ellipse.height / 2)) ** 2 < 1;
  for (const [x, y] of [[caption.x, caption.y], [caption.x + caption.width, caption.y], [caption.x, caption.y + caption.height], [caption.x + caption.width, caption.y + caption.height]]) {
    assert.ok(inside(x, y), `caption corner (${x}, ${y}) stays inside ellipse`);
  }
  assert.match(result.svg, /data-system-caption="identity"/u);
});

test('usecase multiline supporting-system captions stay inside the ellipse and PNG', async () => {
  const source = model();
  source.actors = [source.actors[0]];
  source.useCases = [source.useCases[0]];
  source.relationships = [{ type: 'association', from: 'requester', to: 'request' }];
  source.systems = [{ id: 'verbose-system', name: Array.from({ length: 40 }, () => 'a').join('\n') }];
  source.useCases[0].system = 'verbose-system';
  source.presentation.icons = false;
  const result = await render(source), ellipse = result.boxes.get('request'), caption = result.captionBoxes.get('request');
  assert.ok(caption, 'multiline system caption is present');
  assert.equal(caption.height, 692, 'all 40 caption lines are measured');
  const inside = (x, y) => ((x - ellipse.x - ellipse.width / 2) / (ellipse.width / 2)) ** 2 + ((y - ellipse.y - ellipse.height / 2) / (ellipse.height / 2)) ** 2 < 1;
  for (const [x, y] of [[caption.x, caption.y], [caption.x + caption.width, caption.y], [caption.x, caption.y + caption.height], [caption.x + caption.width, caption.y + caption.height]]) {
    assert.ok(inside(x, y), `caption corner (${x}, ${y}) stays inside ellipse`);
  }
  assert.ok(caption.y + caption.height <= result.graph.height, 'caption ends inside PNG graph bounds');
  assert.ok(result.height >= result.graph.height, 'rendered PNG includes the graph bounds');
});

test('usecase installed CLI contract: offline, check, spaces and failure preserves PNG', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'nodiagranm-uc-'));
  const run = (...args) => spawnSync(process.execPath, ['--import', pathToFileURL(resolve('scripts/offline-guard.js')).href, resolve('bin/nodiagranm.js'), ...args], { encoding: 'utf8', timeout: 30000 });
  try {
    const input = join(dir, 'casos de uso.json'), output = join(dir, 'saída.png');
    await writeFile(input, JSON.stringify(model()));
    assert.equal(run(input, '--check').status, 0);
    const result = run(input, '-o', output); assert.equal(result.status, 0, result.stderr);
    const first = await readFile(output); assert.equal(first.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    const invalid = model(); invalid.relationships[0].to = 'missing'; await writeFile(input, JSON.stringify(invalid));
    assert.equal(run(input, '-o', output).status, 2);
    assert.deepEqual(await readFile(output), first);
  } finally { await rm(dir, { recursive: true, force: true }); }
});
