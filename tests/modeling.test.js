import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdtemp, rm, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { createModel, modelingOptions, withApprovedTechnologies, contextualMarkdown, digest } from '../src/modeling.js';
import { validate, render } from '../src/diagram.js';
import { mapPassage } from '../src/handoff.js';

const example = async name => JSON.parse(await readFile('examples/' + name + '.json', 'utf8'));
const run = (...args) => spawnSync(process.execPath, ['bin/nodiagranm.js', ...args], { encoding: 'utf8' });
const pngSignature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
async function temp(fn) {
  const dir = await mkdtemp(join(tmpdir(), 'nodiagramn-model-'));
  try { await fn(dir); } finally { await rm(dir, { recursive: true, force: true }); }
}

test('catálogo filtra formas e tecnologias pela notação e pelo tipo', () => {
  const database = modelingOptions('deployment', { type: 'database', query: 'cassandra', limit: 2 });
  assert.equal(database.technologies[0].id, 'cassandra');
  assert.ok(database.technologies.every(c => c.diagramRole === 'database'));
  assert.ok(database.grouping.purposes.objectives);
  assert.equal(modelingOptions('usecase', { type: 'actor' }).technologies.length, 0);
  assert.ok(modelingOptions('activity', { type: 'system', query: 'redis' }).technologies.some(c => c.id === 'redis'));
  assert.throws(() => modelingOptions('usecase', { type: 'database' }), /tipo não disponível/u);
  assert.throws(() => modelingOptions('activity', { type: 'action', query: 'redis' }), /query e limit/u);
  assert.throws(() => modelingOptions('deployment', { type: 'database', limit: 21 }), /limit/u);
});

test('rascunhos explícitos geram modelos nativos válidos e PNGs nas três notações', async () => {
  for (const name of ['implantacao', 'atividade', 'casos-de-uso']) {
    const draft = await example('modelagem-' + name), original = structuredClone(draft);
    const model = createModel(draft);
    assert.equal(validate(model, { preferences: {}, overrides: {} }), model);
    assert.deepEqual(draft, original);
    const rendered = await render(model, { preferences: {}, overrides: {} });
    assert.deepEqual(rendered.png.subarray(0, 8), pngSignature);
    const markdown = contextualMarkdown(model);
    assert.match(markdown, /## Relações/u);
    assert.match(markdown, /## Elementos e responsabilidades/u);
    assert.equal(markdown, contextualMarkdown(model));
  }
});

test('rascunhos recusam tipos, referências e tecnologia incompatíveis', async () => {
  const draft = await example('modelagem-implantacao');
  for (const change of [
    d => { d.elements[3].technologyId = 'cassandra'; },
    d => { d.elements[3].technologyId = 'missing'; },
    d => { d.relationships[0].to = 'missing'; },
    d => { d.elements[2].type = 'actor'; },
    d => { d.elements[2].kind = 'container'; },
    d => { d.rawRepository = 'qualquer'; }
  ]) {
    const copy = structuredClone(draft); change(copy);
    assert.throws(() => createModel(copy));
  }
});

test('decisões aprovadas são aplicadas a cópia, conflitos exigem revisão', async () => {
  const model = createModel(await example('modelagem-implantacao'));
  const context = await example('contexto-modelagem');
  const original = structuredClone(model);
  const cache = model.instances.find(i => i.id === 'cache');
  delete cache.technology; delete cache.icons;
  const prepared = withApprovedTechnologies(model, context);
  assert.equal(prepared.instances.find(i => i.id === 'cache').technology, 'Redis');
  assert.equal(cache.technology, undefined);
  assert.equal(original.instances.find(i => i.id === 'cache').technology, 'Redis');
  const markdown = contextualMarkdown(prepared, { context });
  assert.match(markdown, /ADR-01/u);
  assert.match(markdown, /planejado|planned/u);
  assert.match(markdown, /arquitetura-sintetica/u);
  const conflict = structuredClone(context);
  conflict.decisions[0].technologyId = 'cassandra';
  assert.throws(() => withApprovedTechnologies(prepared, conflict), /diverge/u);
  const missingSource = structuredClone(context);
  missingSource.decisions[0].sourceIds = [];
  assert.throws(() => withApprovedTechnologies(prepared, missingSource), /fontes/u);
  const wrongTarget = structuredClone(context);
  wrongTarget.decisions[0].elementIds = ['store'];
  assert.throws(() => withApprovedTechnologies(prepared, wrongTarget), /outro elemento/u);
  const proposed = structuredClone(context);
  proposed.decisions[0].status = 'proposed';
  assert.deepEqual(withApprovedTechnologies(model, proposed), model);
});

test('passagem mantém rastreio e rejeita fontes conflitantes no Markdown', async () => {
  const passage = await example('passagem-mytools');
  const { model, trace } = mapPassage(passage, 'activity', { caseId: 'UC-01' });
  const markdown = contextualMarkdown(model, { trace, passage });
  assert.match(markdown, /RF-01/u); assert.match(markdown, /SRC-01/u);
  assert.match(markdown, /Consultar títulos disponíveis/u);
  assert.match(markdown, /Q-01/u);
  const context = { version: 1, sources: [{ id: 'SRC-01', reference: 'outra.md' }] };
  assert.throws(() => contextualMarkdown(model, { context, trace, passage }), /conflitante/u);
});

test('CLI cria, pré-visualiza, edita e exporta cópias sem sobrescrever', async () => temp(async dir => {
  const model = join(dir, 'modelo.json'), context = 'examples/contexto-modelagem.json';
  let result = run('model', 'create', 'examples/modelagem-implantacao.json', '-o', model, '--context', context);
  assert.equal(result.status, 0, result.stderr);
  const before = await readFile(model), png = await readFile(join(dir, 'modelo.png')), md = await readFile(join(dir, 'modelo.md'));
  assert.deepEqual(png.subarray(0, 8), pngSignature);
  result = run('model', 'create', 'examples/modelagem-implantacao.json', '-o', model, '--context', context);
  assert.equal(result.status, 2); assert.deepEqual(await readFile(model), before);
  assert.equal(run('model', 'preview', model, '-o', join(dir, 'previa.png')).status, 0);
  assert.deepEqual(await readFile(join(dir, 'previa.png')), png);
  result = run('track', model, '--replace', '--no-config'); assert.equal(result.status, 0, result.stderr);
  const query = JSON.parse(run('query', model, '--json').stdout);
  const delta = join(dir, 'delta.json');
  await writeFile(delta, JSON.stringify({ baseRevision: query.revision, operations: [
    { op: 'update', collection: 'instances', id: 'portal', set: { responsibility: 'Consulta títulos e detalhes.' } }
  ] }));
  const tracked = await readFile(model);
  result = run('apply', model, '--delta', delta, '--dry-run'); assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(await readFile(model), tracked);
  result = run('apply', model, '--delta', delta, '--apply'); assert.equal(result.status, 0, result.stderr);
  result = run('model', 'export', model, '-o', join(dir, 'revisado.png'), '--context', context);
  assert.equal(result.status, 0, result.stderr);
  assert.match(await readFile(join(dir, 'revisado.md'), 'utf8'), /Consulta títulos e detalhes/u);
  assert.deepEqual(await readFile(join(dir, 'modelo.md')), md);
}));

test('exportação recusa decisão ausente no modelo e prepare cria cópia', async () => temp(async dir => {
  const model = createModel(await example('modelagem-implantacao'));
  const cache = model.instances.find(i => i.id === 'cache');
  delete cache.technology; delete cache.icons;
  const input = join(dir, 'original.json'); await writeFile(input, JSON.stringify(model));
  const before = await readFile(input), context = 'examples/contexto-modelagem.json';
  const rejected = run('model', 'export', input, '-o', join(dir, 'erro.png'), '--context', context);
  assert.equal(rejected.status, 2); assert.match(rejected.stderr, /model prepare/u);
  assert.deepEqual(await readdir(dir), ['original.json']);
  const prepared = run('model', 'prepare', input, '-o', join(dir, 'copia.json'), '--context', context);
  assert.equal(prepared.status, 0, prepared.stderr);
  assert.deepEqual(await readFile(input), before);
  assert.equal(JSON.parse(await readFile(join(dir, 'copia.json'), 'utf8')).instances.find(i => i.id === 'cache').technology, 'Redis');
}));

test('passagem gera Markdown vinculado ao rastreio e mantém resultado MyTools v1', async () => temp(async dir => {
  const output = join(dir, 'atividade.json'), resultPath = join(dir, 'resultado.json');
  const result = run('handoff', 'map', 'examples/passagem-mytools.json', '--diagram', 'activity', '--case', 'UC-01', '-o', output, '--result', resultPath, '--root', dir);
  assert.equal(result.status, 0, result.stderr);
  const trace = JSON.parse(await readFile(join(dir, 'atividade.trace.json'), 'utf8'));
  const markdown = await readFile(join(dir, trace.contextDocument.path));
  assert.equal(digest(markdown), trace.contextDocument.sha256);
  assert.equal(digest(await readFile(output)), trace.nativeSha256);
  const descriptor = JSON.parse(await readFile(resultPath, 'utf8'));
  assert.deepEqual(descriptor.outputs.map(o => o.kind), ['diagram-source', 'diagram-image', 'diagram-trace']);
  assert.match(markdown.toString('utf8'), /Consultar títulos disponíveis/u);
  const before = await readFile(output);
  assert.equal(run('handoff', 'map', 'examples/passagem-mytools.json', '--diagram', 'activity', '-o', output).status, 2);
  assert.deepEqual(await readFile(output), before);
}));

test('contexto explícito associa sistemas e grupos à passagem sem inferir fatos', async () => {
  const passage = await example('passagem-mytools');
  const activity = mapPassage(passage, 'activity', { caseId: 'UC-01', context: {
    reference: 'arquitetura.md', systems: [{ id: 'portal', name: 'Portal' }],
    steps: [{ step: 1, system: 'portal', icon: 'request' }]
  } });
  assert.equal(activity.model.nodes[1].system, 'portal');
  assert.equal(activity.trace.contextReference, 'arquitetura.md');
  const usecase = mapPassage(passage, 'usecase', { context: {
    reference: 'arquitetura.md', system: 'Biblioteca', actors: [{ id: 'reader', name: 'Leitor' }],
    associations: [{ actorId: 'reader', useCaseId: 'UC-01' }], systems: [{ id: 'portal', name: 'Portal' }],
    groups: [{ id: 'catalog', name: 'Catálogo', kind: 'module' }], caseLinks: [{ useCaseId: 'UC-01', system: 'portal', group: 'catalog' }]
  } });
  assert.equal(usecase.model.useCases[0].group, 'catalog');
  assert.throws(() => mapPassage(passage, 'activity', { context: { reference: 'a', steps: [{ step: 9 }] } }), /índice/u);
});

test('seleção UML preserva o ID da ficha no contexto reutilizável', async () => temp(async dir => {
  const draft = await example('modelagem-casos-de-uso');
  draft.elements.find(e => e.id === 'portal').technologyId = 'redis';
  const input = join(dir, 'rascunho.json'), output = join(dir, 'modelo.json');
  await writeFile(input, JSON.stringify(draft));
  const result = run('model', 'create', input, '-o', output);
  assert.equal(result.status, 0, result.stderr);
  const context = JSON.parse(await readFile(join(dir, 'modelo.context.json'), 'utf8'));
  assert.deepEqual(context.annotations[0], { elementId: 'portal', technologyIds: ['redis'] });
  assert.match(await readFile(join(dir, 'modelo.md'), 'utf8'), /Redis/u);
  const exported = run('model', 'export', output, '-o', join(dir, 'copia.png'), '--context', join(dir, 'modelo.context.json'));
  assert.equal(exported.status, 0, exported.stderr);
  assert.deepEqual(await readFile(join(dir, 'copia.md')), await readFile(join(dir, 'modelo.md')));
}));

test('passagem documental usa decisão explícita e rejeita conflito de origem', async () => temp(async dir => {
  const result = run('handoff', 'map', 'examples/passagem-mytools.json', '--diagram', 'deployment',
    '--context', 'examples/contexto-mytools-c4.json', '--document-context', 'examples/contexto-passagem-documental.json',
    '-o', join(dir, 'c4.json'));
  assert.equal(result.status, 0, result.stderr);
  const markdown = await readFile(join(dir, 'c4.md'), 'utf8');
  assert.match(markdown, /ADR-02/u); assert.match(markdown, /planejado/u);
  assert.match(markdown, /AR-01/u);
}));
