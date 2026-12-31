import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, rm, readdir, mkdir, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { validatePassage, selectDiagramRoute, mapPassage, createReview } from '../src/handoff.js';
import { validate } from '../src/diagram.js';

const cli = resolve('bin/nodiagranm.js');
const fixture = async name => JSON.parse(await readFile('examples/' + name, 'utf8'));
const run = (...args) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8', timeout: 30000 });
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
async function inTemp(action) {
  const dir = await mkdtemp(join(tmpdir(), 'nodiagranm-mytools-'));
  try { await action(dir); } finally { await rm(dir, { recursive: true, force: true }); }
}

test('passagem conserva referências, revisão e pendências sem inferir topologia', async () => {
  const passage = await fixture('passagem-mytools.json');
  const before = structuredClone(passage);
  assert.equal(validatePassage(passage), passage);
  const { model, trace } = mapPassage(passage, 'activity', { caseId: 'UC-01' });
  assert.equal(validate(model), model);
  assert.deepEqual(model.nodes.map(n => n.type), ['initial', 'action', 'action', 'final']);
  assert.deepEqual(model.nodes.filter(n => n.type === 'action').map(n => n.name), passage.useCases[0].steps);
  assert.deepEqual(trace.elements.find(e => e.nativeId === 'step_1').requirementIds, ['RF-01']);
  assert.equal(trace.revision, 'r1');
  assert.equal(trace.openQuestions[0].id, 'Q-01');
  assert.deepEqual(passage, before);
  const withoutActor = structuredClone(passage);
  delete withoutActor.useCases[0].actor;
  assert.throws(() => mapPassage(withoutActor, 'usecase'), /context/u);
  assert.throws(() => mapPassage(passage, 'deployment'), /context/u);
  assert.throws(() => mapPassage(passage, 'activity', { caseId: 'missing' }), /não encontrado/u);
});

test('referências inválidas, IDs repetidos, ciclos e versões são rejeitados', async () => {
  const base = await fixture('passagem-mytools.json');
  for (const change of [
    p => { p.version = 2; },
    p => { p.useCases[0].id = 'RF-01'; },
    p => { p.requirements[0].sourceIds = ['missing']; },
    p => { p.requirements[0].dependsOn = ['RF-01']; },
    p => { p.workItems = [{ id: 'WI-01', title: 'Item', requirementIds: [], dependsOn: ['WI-01'] }]; },
    p => { p.architecture = null; }
  ]) {
    const passage = structuredClone(base);
    change(passage);
    assert.throws(() => validatePassage(passage));
  }
  const repeatedStep = structuredClone(base);
  repeatedStep.useCases[0].steps.push(repeatedStep.useCases[0].steps[0]);
  assert.throws(() => validatePassage(repeatedStep), /repetidos/u);
});

test('rota admite etapas omitidas e revisão por etapa sem executar outras ferramentas', async () => {
  const flow = await fixture('fluxo-mytools.json');
  assert.equal(selectDiagramRoute(flow).action, 'model');
  const review = structuredClone(flow);
  review.route.actions.diagrams = 'review';
  review.route.action = 'review';
  assert.equal(selectDiagramRoute(review).action, 'review');
  const skip = structuredClone(flow);
  skip.route = { mode: 'single', entry: 'planning', action: 'review', stages: ['planning'], actions: { planning: 'review' } };
  skip.stages = [{ id: 'planning', status: 'pending', outputs: [] }];
  assert.deepEqual(selectDiagramRoute(skip), { stage: 'diagrams', selected: false });
  for (const path of ['../secret.json', 'C:\\secret.json', '/tmp/a', 'https://example.com/a']) {
    const invalid = structuredClone(flow);
    invalid.request.handoff = path;
    assert.throws(() => selectDiagramRoute(invalid), /relativo/u);
  }
  const invalid = structuredClone(flow);
  invalid.route.stages.reverse();
  assert.throws(() => selectDiagramRoute(invalid), /ordem/u);
});

test('casos de uso aceitam contexto explícito e implantação valida vínculos', async () => {
  const passage = await fixture('passagem-mytools.json');
  const context = await fixture('contexto-mytools-uc.json');
  const { model, trace } = mapPassage(passage, 'usecase', { context });
  assert.equal(validate(model), model);
  assert.equal(model.relationships[0].from, 'reader');
  assert.equal(trace.contextReference, context.reference);
  const invalid = structuredClone(context);
  invalid.associations[0].useCaseId = 'missing';
  assert.throws(() => mapPassage(passage, 'usecase', { context: invalid }), /ausente/u);
  const native = await fixture('simples.json');
  const deployment = { reference: 'escopo-mytools.md#consulta', model: native,
    links: [{ elementId: 'agenda', architectureIds: ['AR-01'] }] };
  const mapped = mapPassage(passage, 'deployment', { context: deployment });
  assert.deepEqual(mapped.model, native);
  assert.deepEqual(mapped.trace.elements[0].architectureIds, ['AR-01']);
  deployment.links[0].architectureIds = ['AR-404'];
  assert.throws(() => mapPassage(passage, 'deployment', { context: deployment }), /desconhecida/u);
  passage.architecture = [];
  assert.throws(() => mapPassage(passage, 'deployment', { context: deployment }), /não há arquitetura/u);
});

test('casos de uso usam somente o ator explícito da passagem Dodocx sem contexto duplicado', async () => {
  const passage = JSON.parse(await readFile('tests/fixtures/passagem-dodocx.json', 'utf8'));
  const first = passage.useCases[0];
  passage.useCases.push({ ...structuredClone(first), id: 'UC-02', name: 'Reservar título' },
    { ...structuredClone(first), id: 'UC-03', name: 'Revisar catálogo', actor: 'Bibliotecário' });
  const before = structuredClone(passage);
  const { model, trace } = mapPassage(passage, 'usecase');
  assert.equal(validate(model), model);
  assert.equal(model.system, passage.project.name);
  assert.deepEqual(model.actors.map(actor => actor.name), ['Leitor', 'Bibliotecário']);
  assert.equal(model.relationships[0].from, model.relationships[1].from);
  assert.notEqual(model.relationships[0].from, model.relationships[2].from);
  assert.deepEqual(trace.elements.find(element => element.nativeId === model.actors[0].id).useCaseIds, ['UC-01', 'UC-02']);
  assert.deepEqual(passage, before);
  assert.deepEqual(mapPassage(passage, 'usecase').model, model);
  assert.equal(mapPassage(passage, 'usecase', { caseId: 'UC-03' }).model.actors[0].name, 'Bibliotecário');
  for (const actor of [undefined, null, '', ['Leitor'], 'Leitor / Revisor', 'Leitor ou Revisor', 'Leitor; Revisor', 'Leitor\nRevisor']) {
    const invalid = structuredClone(passage);
    invalid.useCases[0].actor = actor;
    assert.throws(() => mapPassage(invalid, 'usecase'), /actor.*--context/u);
  }
  const ambiguous = structuredClone(passage);
  ambiguous.useCases[1].actor = 'LEITOR';
  assert.throws(() => mapPassage(ambiguous, 'usecase'), /ambíguas/u);
  const context = await fixture('contexto-mytools-uc.json');
  const explicit = mapPassage(passage, 'usecase', { caseId: 'UC-01', context });
  assert.equal(explicit.model.system, context.system);
  assert.equal(explicit.trace.contextReference, context.reference);
});

test('CLI gera casos de uso da passagem com ator sem --context', async () => inTemp(async dir => {
  const output = join(dir, 'casos.json');
  const result = run('handoff', 'map', resolve('tests/fixtures/passagem-dodocx.json'), '--diagram', 'usecase', '-o', output);
  assert.equal(result.status, 0, result.stderr);
  const model = JSON.parse(await readFile(output, 'utf8'));
  assert.equal(model.actors[0].name, 'Leitor');
  assert.equal(validate(model), model);
  assert.ok((await readFile(join(dir, 'casos.png'))).length > 100);
}));

test('CLI gera JSON, PNG e rastreio, preserva originais e nunca sobrescreve saídas', async () => inTemp(async dir => {
  const passage = resolve('examples/passagem-mytools.json');
  const original = await readFile(passage);
  const output = join(dir, 'atividade.json');
  const result = run('handoff', 'map', passage, '--diagram', 'activity', '--case', 'UC-01', '-o', output, '--result', join(dir, 'resultado.json'));
  assert.equal(result.status, 0, result.stderr);
  const modelBytes = await readFile(output);
  const png = await readFile(join(dir, 'atividade.png'));
  const trace = JSON.parse(await readFile(join(dir, 'atividade.trace.json'), 'utf8'));
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  assert.equal(trace.passageSha256, digest(original));
  assert.equal(trace.nativeSha256, digest(modelBytes));
  const resultDescriptor = JSON.parse(await readFile(join(dir, 'resultado.json'), 'utf8'));
  assert.deepEqual(resultDescriptor.outputs, [{ kind: 'diagram-source', path: 'atividade.json' }, { kind: 'diagram-image', path: 'atividade.png' }, { kind: 'diagram-trace', path: 'atividade.trace.json' }]);
  assert.equal(run(output, '--check', '--no-config').status, 0);
  assert.equal(run('handoff', 'map', passage, '--diagram', 'activity', '-o', output).status, 2);
  assert.deepEqual(await readFile(output), modelBytes);
  assert.deepEqual(await readFile(passage), original);
  const findings = resolve('examples/achados-mytools.json');
  const review = join(dir, 'revisao.json');
  assert.equal(run('handoff', 'review', output, '--findings', findings, '-o', review, '--result', join(dir, 'resultado-revisao.json')).status, 0);
  assert.equal(JSON.parse(await readFile(join(dir, 'resultado-revisao.json'), 'utf8')).outputs[0].kind, 'review');
  const report = JSON.parse(await readFile(review, 'utf8'));
  assert.equal(report.artifact.sha256, digest(modelBytes));
  assert.equal(report.structuralValidation.status, 'valid');
  assert.equal(report.findings[0].evidenceStatus, 'provided-by-author');
  assert.deepEqual(await readFile(output), modelBytes);
  assert.deepEqual(await readFile(join(dir, 'atividade.png')), png);
  assert.equal(run('handoff', 'review', output, '--findings', findings, '-o', output).status, 2);
  assert.deepEqual(await readFile(output), modelBytes);
}));

test('falha parcial não deixa arquivos novos e preserva saída preexistente', async () => inTemp(async dir => {
  const output = join(dir, 'modelo.json');
  const image = join(dir, 'modelo.png');
  await writeFile(image, 'preservar');
  const result = run('handoff', 'map', 'examples/passagem-mytools.json', '--diagram', 'activity', '-o', output);
  assert.equal(result.status, 2);
  assert.equal(await readFile(image, 'utf8'), 'preservar');
  assert.deepEqual(await readdir(dir), ['modelo.png']);
}));

test('revisão registra falha estrutural e evidência pendente sem editar o modelo', async () => inTemp(async dir => {
  const model = { version: 1, diagram: 'activity', title: 'Exemplo', nodes: [{ id: 'broken', type: 'action', name: 'Ação' }], flows: [] };
  const findings = { version: 1, findings: [{ id: 'F1', finding: 'Fluxo incompleto.', location: 'nodes/broken',
    elementIds: ['broken'], evidence: [], impact: 'Não há caminho.', suggestion: 'Consultar a fonte.' }] };
  const bytes = Buffer.from(JSON.stringify(model));
  const report = createReview(model, bytes, findings, 'modelo.json');
  assert.equal(report.structuralValidation.status, 'invalid');
  assert.equal(report.findings[0].evidenceStatus, 'pending');
  assert.throws(() => createReview(model, bytes, { ...findings, findings: [{ ...findings.findings[0], elementIds: ['missing'] }] }, 'modelo.json'));
  const source = join(dir, 'modelo.json'), input = join(dir, 'achados.json'), output = join(dir, 'revisao.json');
  await writeFile(source, bytes);
  await writeFile(input, JSON.stringify(findings));
  assert.equal(run('handoff', 'review', source, '--findings', input, '-o', output).status, 0);
  assert.deepEqual(await readFile(source), bytes);
}));

test('implantação e casos de uso fornecem saídas nativas utilizáveis', async () => inTemp(async dir => {
  for (const [diagram, context] of [['deployment', 'contexto-mytools-c4.json'], ['usecase', 'contexto-mytools-uc.json']]) {
    const output = join(dir, diagram + '.json');
    const result = run('handoff', 'map', 'examples/passagem-mytools.json', '--diagram', diagram,
      '--context', 'examples/' + context, '-o', output);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(run(output, '--check', '--no-config').status, 0);
    const trace = JSON.parse(await readFile(join(dir, diagram + '.trace.json'), 'utf8'));
    assert.match(trace.contextSha256, /^[a-f0-9]{64}$/u);
    assert.equal((await readFile(join(dir, diagram + '.png'))).subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  }
}));

test('modelo mapeado admite edição independente em cópia', async () => inTemp(async dir => {
  const original = join(dir, 'atividade.json');
  assert.equal(run('handoff', 'map', 'examples/passagem-mytools.json', '--diagram', 'activity', '-o', original).status, 0);
  const sourceBytes = await readFile(original), pngBytes = await readFile(join(dir, 'atividade.png'));
  const copy = join(dir, 'copia.json');
  await writeFile(copy, sourceBytes);
  const tracked = run('track', copy, '--no-config');
  assert.equal(tracked.status, 0, tracked.stderr);
  const query = run('query', copy, '--id', 'step_1', '--json');
  assert.equal(query.status, 0, query.stderr);
  const revision = JSON.parse(query.stdout).revision;
  const delta = join(dir, 'delta.json');
  await writeFile(delta, JSON.stringify({ baseRevision: revision,
    operations: [{ op: 'update', collection: 'nodes', id: 'step_1', set: { name: 'Informar título revisado.' } }] }));
  assert.equal(run('apply', copy, '--delta', delta, '--dry-run').status, 0);
  assert.deepEqual(await readFile(copy), sourceBytes);
  assert.equal(run('apply', copy, '--delta', delta, '--apply').status, 0);
  assert.notDeepEqual(await readFile(copy), sourceBytes);
  assert.deepEqual(await readFile(original), sourceBytes);
  assert.deepEqual(await readFile(join(dir, 'atividade.png')), pngBytes);
}));

test('descritor MyTools exige saídas dentro da pasta do resultado', async () => inTemp(async dir => {
  const output = join(dir, 'modelo.json');
  await mkdir(join(dir, 'subpasta'));
  const result = run('handoff', 'map', 'examples/passagem-mytools.json', '--diagram', 'activity',
    '-o', output, '--result', join(dir, 'subpasta', 'resultado.json'));
  assert.equal(result.status, 2, result.stderr);
  assert.deepEqual(await readdir(dir), ['subpasta']);
  assert.deepEqual(await readdir(join(dir, 'subpasta')), []);
}));


test('extensões do Dodocx são aceitas e só a procedência pertinente é propagada', async () => {
  const passage = JSON.parse(await readFile('tests/fixtures/passagem-dodocx.json', 'utf8'));
  const original = structuredClone(passage);
  const { model, trace } = mapPassage(passage, 'activity', { caseId: 'UC-01' });
  assert.equal(validate(model), model);
  assert.deepEqual(passage, original);
  assert.deepEqual(trace.elements.find(item => item.nativeId === 'step_1').sourceIds, ['SRC-01', 'SRC-02']);
  assert.equal(trace.sources.find(item => item.id === 'SRC-02').revision, 'escopo-r3');
  assert.equal(trace.sources[0].extension, undefined);
  assert.equal(trace.project.extension, undefined);
  assert.equal(model.extension, undefined);
  const invalid = structuredClone(passage);
  invalid.uiFlows[0].sourceIds = ['SRC-404'];
  assert.throws(() => validatePassage(invalid), /referência desconhecida/u);
});

test('resultado usa a raiz do projeto e permite contrato sem rastreio declarado', async () => inTemp(async dir => {
  const nested = join(dir, 'nested');
  await mkdir(nested);
  const output = join(nested, 'modelo.json');
  const result = run('handoff', 'map', 'examples/passagem-mytools.json', '--diagram', 'activity',
    '-o', output, '--result', join(nested, 'resultado.json'), '--root', dir);
  assert.equal(result.status, 0, result.stderr);
  const descriptor = JSON.parse(await readFile(join(nested, 'resultado.json'), 'utf8'));
  assert.deepEqual(descriptor.outputs.map(item => item.path), ['nested/modelo.json', 'nested/modelo.png', 'nested/modelo.trace.json']);
  const legacy = run('handoff', 'map', 'examples/passagem-mytools.json', '--diagram', 'activity',
    '-o', join(nested, 'legado.json'), '--result', join(dir, 'legado-resultado.json'), '--root', dir, '--omit-trace');
  assert.equal(legacy.status, 0, legacy.stderr);
  assert.equal(JSON.parse(await readFile(join(dir, 'legado-resultado.json'), 'utf8')).outputs.length, 2);
  assert.ok((await readdir(nested)).includes('legado.trace.json'));
  const outside = run('handoff', 'map', 'examples/passagem-mytools.json', '--diagram', 'activity',
    '-o', join(dir, 'fora.json'), '--result', join(nested, 'fora-resultado.json'), '--root', nested);
  assert.equal(outside.status, 2, outside.stderr);
  assert.ok(!(await readdir(dir)).includes('fora.json'));
}));

test('resultado rejeita diretório ligado para fora da raiz', async () => inTemp(async dir => {
  const project = join(dir, 'projeto'), outside = join(dir, 'fora');
  await mkdir(project);
  await mkdir(outside);
  await symlink(outside, join(project, 'atalho'), 'junction');
  const result = run('handoff', 'map', 'examples/passagem-mytools.json', '--diagram', 'activity',
    '-o', join(project, 'atalho', 'modelo.json'), '--result', join(project, 'resultado.json'), '--root', project);
  assert.equal(result.status, 2, result.stderr);
  assert.deepEqual(await readdir(outside), []);
  assert.deepEqual(await readdir(project), ['atalho']);
}));
