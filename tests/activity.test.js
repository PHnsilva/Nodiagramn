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
const model = () => JSON.parse(readFileSync('examples/atividades.json', 'utf8'));

test('activity validates without mutation and keeps deployment v1 and explicit selector', () => {
  const source = model(), before = structuredClone(source);
  assert.equal(validate(source), source); assert.deepEqual(source, before);
  const deployment = JSON.parse(readFileSync('examples/simples.json'));
  validate(deployment); validate({ ...deployment, diagram: 'deployment' });
  assert.throws(() => validate({ ...deployment, diagram: 'unknown' }), InputError);
});

test('activity presentation rejects invalid presets, booleans and icon paths', () => {
  for (const presentation of [null, [], { theme: 'unknown' }, { icons: 'yes' }, { color: 'red' }, { actorStyle: 'avatar' }]) {
    assert.throws(() => validate({ ...model(), presentation }), InputError);
  }
  const source = model(); source.nodes.find(n => n.type === 'action').icon = '../custom.svg';
  assert.throws(() => validate(source), /icon/u);
  source.nodes[0].icon = 'request';
  assert.throws(() => validate(source), /icon/u);
});

test('activity defaults to vertical and keeps themes independent of business content', async () => {
  const source = model(); delete source.direction;
  const result = await render(source);
  assert.ok(result.height > result.width);
  assert.match(result.svg, /data-system-caption="identity"/u);
  assert.match(result.svg, /font-weight="600"/u);
  assert.match(result.svg, /font-size="18"/u);
  const classic = await render({ ...source, presentation: { theme: 'classic' } });
  assert.doesNotMatch(classic.svg, /data-icon=/u);
  const hidden = await render({ ...source, presentation: { theme: 'expressive', icons: false } });
  assert.doesNotMatch(hidden.svg, /data-icon=/u);
  assert.deepEqual(result.routes.map(r => [r.from, r.to]), classic.routes.map(r => [r.from, r.to]));
  for (const node of source.nodes.filter(n => n.type === 'action')) {
    const box = result.boxes.get(node.id);
    for (const line of box.lines) assert.ok(box.width / 2 + 14 - umlWidth(line, 18) / 2 > 14 + 22 + 3, 'icon/text gap');
  }
});

const invalid = [
  ['version', m => m.version = 2], ['lanes', m => m.lanes = null],
  ['ID duplicado', m => m.nodes[1].id = m.nodes[0].id],
  ['raia', m => m.nodes[1].lane = 'missing'], ['campo desconhecido', m => m.nodes[1].x = 12],
  ['referência', m => m.flows[0].to = 'missing'], ['fluxo duplicado', m => m.flows.push(m.flows[0])],
  ['initial', m => m.nodes[0].type = 'final'],
  ['guarda', m => delete m.flows.find(f => f.guard).guard],
  ['guarda distinta', m => m.flows.filter(f => f.guard).forEach(f => f.guard = 'igual')],
  ['fork', m => m.flows.find(f => f.from === 'fork').guard = 'maybe'],
  ['entradas/saídas', m => m.flows = m.flows.filter(f => f.from !== 'audit')],
  ['sem nome', m => m.nodes[0].name = 'Nome não desenhado'],
  ['sem caminho', m => { m.nodes.push({ id: 'lost1', type: 'action', name: 'A', lane: 'platform' }, { id: 'lost2', type: 'action', name: 'B', lane: 'platform' }); m.flows.push({ from: 'lost1', to: 'lost2' }, { from: 'lost2', to: 'lost1' }); }],
  ['array', m => m.nodes = Array.from({ length: 81 }, () => m.nodes[0])]
];
for (const [message, mutate] of invalid) test(`activity rejects ${message}`, () => {
  const source = model(); mutate(source);
  assert.throws(() => validate(source), error => error instanceof InputError && error.message.includes(message));
});

test('activity allows retry cycles and no lanes; validates empty lanes and control degrees', () => {
  const source = { version: 1, diagram: 'activity', title: 'Reprocessamento', nodes: [
    { id: 's', type: 'initial' }, { id: 'm', type: 'merge' }, { id: 'a', type: 'action', name: 'Processar' },
    { id: 'd', type: 'decision', name: 'Concluído?' }, { id: 'f', type: 'final' }
  ], flows: [{ from: 's', to: 'm' }, { from: 'm', to: 'a' }, { from: 'a', to: 'd' }, { from: 'd', to: 'm', guard: 'tentar novamente' }, { from: 'd', to: 'f', guard: 'concluído' }] };
  validate(source);
  const main = model(); main.lanes.push({ id: 'empty', name: 'Vazia' });
  assert.throws(() => validate(main), /raia vazia/u);
});

test('vertical retry cycle routes outside the lanes with a correctly directed arrow', async () => {
  const source = { version: 1, diagram: 'activity', title: 'Retentativa', direction: 'vertical', lanes: [{ id: 'worker', name: 'Worker' }], nodes: [
    { id: 'start', type: 'initial', lane: 'worker' },
    { id: 'process', type: 'action', name: 'Processar', lane: 'worker' },
    { id: 'retry', type: 'decision', name: 'Tentar de novo?', lane: 'worker' },
    { id: 'finish', type: 'final', lane: 'worker' }
  ], flows: [
    { from: 'start', to: 'process' }, { from: 'process', to: 'retry' },
    { from: 'retry', to: 'process', guard: 'sim' }, { from: 'retry', to: 'finish', guard: 'não' }
  ] };
  const result = await render(source), sourceBox = result.boxes.get('retry'), targetBox = result.boxes.get('process');
  assert.match(result.svg, /data-feedback-flow="retry->process"/u);
  const flowPath = result.svg.match(/<path data-feedback-flow="retry->process"[^>]*d="([^"]+)"/u)?.[1];
  const arrowPath = result.svg.match(/<path data-feedback-arrow="retry->process" d="([^"]+)"/u)?.[1];
  assert.ok(flowPath && arrowPath);
  const points = [...flowPath.matchAll(/[ML]([\d.]+),([\d.]+)/gu)].map(match => ({ x: Number(match[1]), y: Number(match[2]) }));
  const arrowTip = arrowPath.match(/L([\d.]+),([\d.]+) L[\d.]+,[\d.]+$/u);
  assert.ok(arrowTip);
  assert.ok(points.at(-1).x < points.at(-2).x, 'return flow approaches the target from the right');
  assert.equal(Number(arrowTip[1]), targetBox.x + targetBox.width);
  assert.equal(Number(arrowTip[2]), targetBox.y + targetBox.height / 2);
  assert.ok(result.graph.width > sourceBox.x + sourceBox.width);
  assert.ok(result.graph.width > targetBox.x + targetBox.width);
});

test('vertical feedback stays inside its logical group without stretching child lanes', async () => {
  const source = { version: 1, diagram: 'activity', title: 'Retentativa agrupada', direction: 'vertical',
    groups: [{ id: 'process', name: 'Processo principal', kind: 'business-process' }],
    lanes: [{ id: 'worker', name: 'Execução' }, { id: 'review', name: 'Revisão' }],
    nodes: [
      { id: 'start', type: 'initial', lane: 'worker', group: 'process' },
      { id: 'work', type: 'action', name: 'Processar solicitação', lane: 'worker', group: 'process' },
      { id: 'retry', type: 'decision', name: 'Tentar novamente?', lane: 'review', group: 'process' },
      { id: 'finish', type: 'final', lane: 'review', group: 'process' }
    ],
    flows: [
      { from: 'start', to: 'work' }, { from: 'work', to: 'retry' },
      { from: 'retry', to: 'work', guard: 'falha temporária' }, { from: 'retry', to: 'finish', guard: 'concluído' }
    ] };
  const result = await render(source), group = result.boxes.get('process');
  const contained = box => box.x >= group.x && box.y >= group.y && box.x + box.width <= group.x + group.width + 0.1 && box.y + box.height <= group.y + group.height + 0.1;
  for (const node of source.nodes) assert.ok(contained(result.boxes.get(node.id)), `node ${node.id}`);
  for (const [id, box] of result.boxes) if (id.startsWith('$lane-g-')) assert.ok(contained(box), `lane ${id}`);
  assert.equal(result.feedbackRoutes.length, 1);
  const [route] = result.feedbackRoutes;
  assert.equal(route.container, 'process');
  for (const point of route.points) assert.ok(point.x >= group.x && point.x <= group.x + group.width && point.y >= group.y && point.y <= group.y + group.height);
  assert.ok(route.labelBox.x + route.labelBox.width <= group.x + group.width);
  for (const lane of source.lanes) {
    const laneId = `$lane-g-${'process'.length}-process-${lane.id.length}-${lane.id}`, laneBox = result.boxes.get(laneId);
    assert.ok(route.channel > laneBox.x + laneBox.width, `feedback channel stays outside ${lane.id}`);
    assert.ok(route.labelBox.x >= laneBox.x + laneBox.width, `feedback label stays outside ${lane.id}`);
  }
});

test('horizontal nested retry cycles use separate channels and non-overlapping labels', async () => {
  const source = { version: 1, diagram: 'activity', title: 'Ciclos aninhados', direction: 'horizontal', nodes: [
    { id: 'start', type: 'initial' }, { id: 'outerWork', type: 'action', name: 'Preparar processamento' },
    { id: 'innerWork', type: 'action', name: 'Executar etapa interna' },
    { id: 'innerDecision', type: 'decision', name: 'Etapa concluída?' },
    { id: 'outerDecision', type: 'decision', name: 'Processo concluído?' }, { id: 'finish', type: 'final' }
  ], flows: [
    { from: 'start', to: 'outerWork' }, { from: 'outerWork', to: 'innerWork' }, { from: 'innerWork', to: 'innerDecision' },
    { from: 'innerDecision', to: 'innerWork', guard: 'repetir somente a etapa interna' },
    { from: 'innerDecision', to: 'outerDecision', guard: 'etapa concluída, continuar processo' },
    { from: 'outerDecision', to: 'outerWork', guard: 'repetir o processamento completo' },
    { from: 'outerDecision', to: 'finish', guard: 'processo concluído' }
  ] };
  const result = await render(source), inner = result.feedbackRoutes.find(route => route.from === 'innerDecision');
  const outer = result.feedbackRoutes.find(route => route.from === 'outerDecision');
  assert.ok(inner && outer);
  const interval = route => [Math.min(route.points[0].x, route.points.at(-1).x), Math.max(route.points[0].x, route.points.at(-1).x)];
  const [innerLeft, innerRight] = interval(inner), [outerLeft, outerRight] = interval(outer);
  assert.ok(outerLeft < innerLeft && innerRight < outerRight, 'outer return interval contains inner interval');
  assert.notEqual(inner.channel, outer.channel);
  const a = inner.labelBox, b = outer.labelBox;
  assert.ok(a.y + a.height <= b.y || b.y + b.height <= a.y || a.x + a.width <= b.x || b.x + b.width <= a.x, 'labels do not overlap');
  for (const route of [inner, outer]) assert.ok(route.labelBox.y + route.labelBox.height <= result.graph.height);
});

test('vertical feedback labels for repeated guards stay in separate slots', async () => {
  const source = { version: 1, diagram: 'activity', title: 'Retentativas com causas distintas', direction: 'vertical', nodes: [
    { id: 'start', type: 'initial' }, { id: 'process', type: 'action', name: 'Processar solicitação' },
    { id: 'retry', type: 'decision', name: 'Tentar novamente?' }, { id: 'finish', type: 'final' }
  ], flows: [
    { from: 'start', to: 'process' }, { from: 'process', to: 'retry' },
    { from: 'retry', to: 'process', guard: 'repetir após uma falha temporária do serviço' },
    { from: 'retry', to: 'process', guard: 'repetir depois de atualizar a credencial expirada' },
    { from: 'retry', to: 'finish', guard: 'não repetir a operação' }
  ] };
  const result = await render(source), labels = result.feedbackRoutes.map(route => route.labelBox).filter(Boolean);
  assert.equal(labels.length, 2);
  assert.ok(labels[0].x + labels[0].width <= labels[1].x || labels[1].x + labels[1].width <= labels[0].x || labels[0].y + labels[0].height <= labels[1].y || labels[1].y + labels[1].height <= labels[0].y, 'guard labels do not overlap');
  for (const box of labels) assert.ok(box.x + box.width <= result.graph.width && box.y + box.height <= result.graph.height);
});

for (const direction of ['horizontal', 'vertical']) test(`activity geometry, real shapes and deterministic PNG: ${direction}`, async () => {
  const source = { ...model(), direction };
  const first = await render(source), second = await render(source);
  assert.deepEqual(first.png, second.png);
  assert.match(first.svg, /data-type="fork"/u); assert.match(first.svg, /data-type="join"/u);
  assert.match(first.svg, /\[aprovado\]/u); assert.match(first.svg, /data-lane="review"/u);
  for (const n of source.nodes) {
    const box = first.boxes.get(n.id), lane = first.boxes.get(n.lane);
    assert.ok(box.x >= lane.x && box.y >= lane.y && box.x + box.width <= lane.x + lane.width + 0.1 && box.y + box.height <= lane.y + lane.height + 0.1, n.id);
    for (const line of box.lines) assert.ok(umlWidth(line, 18) <= (n.type === 'decision' ? 120 : box.width - 30));
  }
  for (const route of first.routes) for (let i = 1; i < route.points.length; i++) {
    const a = route.points[i - 1], b = route.points[i];
    assert.ok(Math.abs(a.x - b.x) < 0.1 || Math.abs(a.y - b.y) < 0.1);
  }
  // The decision's line endpoints lie on the diamond, not its rectangular box.
  const diamond = first.boxes.get('decide');
  for (const route of first.routes.filter(r => r.from === 'decide' || r.to === 'decide')) {
    const point = route.from === 'decide' ? route.points[0] : route.points.at(-1);
    const equation = Math.abs(point.x - diamond.x - diamond.width / 2) / (diamond.width / 2) + Math.abs(point.y - diamond.y - diamond.height / 2) / (diamond.height / 2);
    assert.ok(Math.abs(equation - 1) < 0.01);
  }
});

test('activity lane header fits even when the partition contains only a tiny control', async () => {
  const source = model();
  source.lanes.push({ id: 'entrance', name: 'Atendimento e orientação das solicitações de acesso ao catálogo' });
  source.nodes.find(n => n.type === 'initial').lane = 'entrance';
  const result = await render(source), box = result.boxes.get('entrance');
  assert.ok(box.width >= 244);
  assert.ok(box.height >= 100);
  assert.match(result.svg, /data-lane="entrance"/u);
});

test('activity CLI offline, UTF-8 paths, check, unknown notation and atomic failure', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'nodiagranm-atividade-'));
  const cli = resolve('bin/nodiagranm.js');
  const run = (...args) => spawnSync(process.execPath, ['--import', pathToFileURL(resolve('scripts/offline-guard.js')).href, cli, ...args], { encoding: 'utf8', timeout: 30000 });
  try {
    const input = join(dir, 'aprovação de acesso.json'), output = join(dir, 'resultado.png');
    await writeFile(input, JSON.stringify(model()));
    assert.equal(run(input, '--check').status, 0);
    const result = run(input, '-o', output); assert.equal(result.status, 0, result.stderr);
    const before = await readFile(output);
    assert.equal(before.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    for (const change of [m => delete m.flows.find(f => f.guard).guard, m => m.diagram = 'typo']) {
      const invalid = model(); change(invalid); await writeFile(input, JSON.stringify(invalid));
      const result = run(input, '-o', output);
      assert.equal(result.status, 2); assert.doesNotMatch(result.stderr, /at main|file:\/\//u);
      assert.deepEqual(await readFile(output), before);
    }
  } finally { await rm(dir, { recursive: true, force: true }); }
});
