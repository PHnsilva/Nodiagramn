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
const model = () => JSON.parse(readFileSync('examples/casos-de-uso.json', 'utf8'));

test('usecase accepts explicit notation without mutation and keeps activity/deployment', () => {
  const source = model(), before = structuredClone(source);
  assert.equal(validate(source), source); assert.deepEqual(source, before);
  for (const path of ['examples/atividades.json', 'examples/simples.json']) validate(JSON.parse(readFileSync(path)));
});
const invalid = [
  ['version', m => m.version = 0], ['system', m => m.system = ''], ['array', m => m.actors = null],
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

for (const direction of ['horizontal', 'vertical']) test(`usecase boundary, actor connections, dependency directions and PNG: ${direction}`, async () => {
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
      assert.ok(Math.abs(start.x - actor.x - actor.width / 2 - 22) < 0.1);
      assert.ok(Math.abs(start.y - actor.y - 38) < 0.1);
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
  assert.match(result.svg, /&lt;validar&gt; &amp;/u);
  assert.doesNotMatch(result.svg, /<validar>/u);
  for (const c of source.useCases) {
    const box = result.boxes.get(c.id); assert.ok(box.lines.length > 1);
    assert.ok(box.height > 88);
  }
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
