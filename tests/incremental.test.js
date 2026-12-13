import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, readFile, writeFile, mkdir, rm, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { commitFiles, recoverTransaction } from '../src/incremental.js';
import { resolveView } from '../src/diagram.js';

const cli = resolve('bin/nodiagranm.js');
const guard = pathToFileURL(resolve('scripts/offline-guard.js')).href;
const run = (...args) => spawnSync(process.execPath, ['--import', guard, cli, ...args], { encoding: 'utf8', timeout: 30000 });
const temporary = async fn => {
  const root = await mkdtemp(join(tmpdir(), 'nodiagranm-incremental-'));
  try { await fn(root); } finally { await rm(root, { recursive: true, force: true }); }
};
const fixture = async name => JSON.parse(await readFile(resolve('examples', name), 'utf8'));
const save = (path, value) => writeFile(path, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
const check = result => assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);

test('all notations accept stable IDs on relationships and reject collisions', async () => {
  for (const file of ['tecnologias.json', 'atividades.json', 'casos-de-uso.json']) {
    const model = await fixture(file), collection = model.diagram === 'activity' ? 'flows' : 'relationships';
    model[collection][0].id = 'edge_stable';
    assert.doesNotThrow(() => resolveView(model, { preferences: {}, overrides: {} }));
    model[collection][1].id = 'edge_stable';
    assert.throws(() => resolveView(model, { preferences: {}, overrides: {} }), /ID duplicado/u);
  }
});

test('incremental query, track, dry-run, apply, history and revert work for all three notations offline', async () => {
  for (const [file, field, select] of [
    ['tecnologias.json', 'responsibility', model => model.instances[0]],
    ['atividades.json', 'name', model => model.nodes.find(node => node.type === 'action')],
    ['casos-de-uso.json', 'name', model => model.useCases[0]]
  ]) await temporary(async root => {
    const model = await fixture(file), item = select(model), original = structuredClone(model);
    const source = join(root, 'sistema com espaços.json'); const png = join(root, 'sistema com espaços.png');
    await save(source, model);
    check(run('track', source, '--no-config'));
    const queried = run('query', source, '--json'); check(queried);
    const revision = JSON.parse(queried.stdout).revision;
    assert.match(revision, /^r1-[a-f0-9]{16}$/u);
    const beforeSource = await readFile(source), beforePng = await readFile(png), statePath = `${source}.nodiagranm/state.json`, beforeState = await readFile(statePath);
    const deltaPath = join(root, 'delta.json');
    await save(deltaPath, { baseRevision: revision, operations: [{ op: 'update', collection: model.diagram === 'activity' ? 'nodes' : model.diagram === 'usecase' ? 'useCases' : 'instances', id: item.id, set: { [field]: field === 'name' ? 'Responsabilidade revisada' : 'Atende à nova regra validada.' } }] });
    const preview = run('apply', source, '--delta', deltaPath, '--dry-run'); check(preview);
    assert.match(preview.stdout, /Dry-run: nenhum arquivo foi alterado/u);
    assert.deepEqual(await readFile(source), beforeSource); assert.deepEqual(await readFile(png), beforePng);
    assert.deepEqual(await readFile(statePath), beforeState);
    await assert.rejects(readdir(`${source}.nodiagranm/history`), { code: 'ENOENT' });
    check(run('apply', source, '--delta', deltaPath, '--apply'));
    const changed = JSON.parse(await readFile(source, 'utf8'));
    const collection = model.diagram === 'activity' ? 'nodes' : model.diagram === 'usecase' ? 'useCases' : 'instances';
    assert.equal(changed[collection].find(entry => entry.id === item.id)[field], field === 'name' ? 'Responsabilidade revisada' : 'Atende à nova regra validada.');
    const afterQuery = JSON.parse(run('query', source, '--json').stdout);
    assert.notEqual(afterQuery.revision, revision); assert.equal(afterQuery.tracked, true);
    check(run('history', source));
    const dryRevert = run('revert', source, '--to', revision, '--if-revision', afterQuery.revision, '--dry-run'); check(dryRevert);
    assert.match(dryRevert.stdout, /Dry-run/u);
    check(run('revert', source, '--to', revision, '--if-revision', afterQuery.revision, '--apply'));
    assert.deepEqual(JSON.parse(await readFile(source, 'utf8')), original);
    assert.deepEqual(await readFile(png), beforePng);
    const finalRevision = JSON.parse(run('query', source, '--json').stdout).revision;
    assert.match(finalRevision, /^r3-/u);
    assert.equal(JSON.parse(await readFile(statePath, 'utf8')).revision, finalRevision);
  });
});

test('dry-run and stale deltas never write; relationship legacy IDs become explicit on edit', async () => {
  await temporary(async root => {
    const model = await fixture('tecnologias.json'), source = join(root, 'model.json'), delta = join(root, 'delta.json');
    await save(source, model); check(run('track', source, '--no-config'));
    const query = JSON.parse(run('query', source, '--json').stdout);
    const focusedResult = run('query', source, '--id', 'mobile', '--json'); check(focusedResult);
    const focused = JSON.parse(focusedResult.stdout);
    const focusedText = run('query', source, '--id', 'mobile'); check(focusedText);
    const selfAlias = JSON.parse(run('query', source, '--id', 'mobile', '--self', '--json').stdout);
    const related = JSON.parse(run('query', source, '--id', 'mobile', '--related', '--json').stdout);
    assert.equal(focused.elements.length, 1);
    assert.deepEqual(selfAlias.elements, focused.elements);
    assert.ok(related.elements.length > focused.elements.length);
    assert.equal(focused.context, undefined);
    assert.match(focusedText.stdout, /instances\/mobile/u);
    assert.equal(focusedResult.stdout.trimEnd().includes('\n'), false);
    const conflicting = run('query', source, '--id', 'mobile', '--self', '--related');
    assert.notEqual(conflicting.status, 0); assert.match(conflicting.stderr, /Escolha --self ou --related/u);
    const edge = query.elements.find(entry => entry.collection === 'relationships');
    assert.match(edge.id, /^edge_[a-f0-9]{18}$/u);
    await save(delta, { baseRevision: query.revision, operations: [{ op: 'update', collection: 'relationships', id: edge.id, set: { label: 'HTTPS autenticado' } }] });
    const preview = run('apply', source, '--delta', delta, '--dry-run', '--json'); check(preview);
    const previewJson = JSON.parse(preview.stdout);
    assert.equal(previewJson.baseRevision, query.revision);
    assert.equal(previewJson.changes.length, 1);
    assert.equal(preview.stdout.trimEnd().includes('\n'), false);
    assert.equal((await readFile(source, 'utf8')).includes('"id": "edge_'), false);
    const applied = run('apply', source, '--delta', delta, '--apply', '--json'); check(applied);
    const appliedJson = JSON.parse(applied.stdout);
    assert.notEqual(appliedJson.revision, query.revision);
    assert.deepEqual(Object.keys(appliedJson), ['revision']);
    assert.equal(applied.stdout.trimEnd().includes('\n'), false);
    const changed = JSON.parse(await readFile(source, 'utf8'));
    assert.equal(changed.relationships.find(item => item.id === edge.id).label, 'HTTPS autenticado');
    const current = JSON.parse(run('query', source, '--json').stdout), before = await readFile(source), png = await readFile(join(root, 'model.png'));
    const stale = run('apply', source, '--delta', delta, '--apply');
    assert.notEqual(stale.status, 0); assert.match(stale.stderr, /Revisão desatualizada/u);
    assert.deepEqual(await readFile(source), before); assert.deepEqual(await readFile(join(root, 'model.png')), png);
    assert.equal(JSON.parse(run('query', source, '--json').stdout).revision, current.revision);
  });
});

test('removal requires explicit reference cascade and keeps the model unchanged on rejection', async () => {
  await temporary(async root => {
    const model = await fixture('tecnologias.json'), source = join(root, 'model.json'), delta = join(root, 'delta.json');
    await save(source, model); check(run('track', source, '--no-config'));
    const query = JSON.parse(run('query', source, '--json').stdout), edge = query.elements.find(item => item.collection === 'relationships');
    const target = edge.to;
    const before = await readFile(source), beforePng = await readFile(join(root, 'model.png'));
    await save(delta, { baseRevision: query.revision, operations: [{ op: 'remove', collection: 'instances', id: target }] });
    const rejected = run('apply', source, '--delta', delta, '--apply');
    assert.notEqual(rejected.status, 0); assert.match(rejected.stderr, /cascade:true/u);
    assert.deepEqual(await readFile(source), before); assert.deepEqual(await readFile(join(root, 'model.png')), beforePng);
    await save(delta, { baseRevision: query.revision, operations: [{ op: 'remove', collection: 'instances', id: target, cascade: true }] });
    check(run('apply', source, '--delta', delta, '--dry-run'));
  });
});

test('compact deltas add and remove deployment groups/elements/relations and UML controls/actors/relations', async () => {
  await temporary(async root => {
    const deployment = await fixture('tecnologias.json'), source = join(root, 'deployment.json'), delta = join(root, 'deployment-delta.json');
    await save(source, deployment); check(run('track', source, '--no-config'));
    const base = JSON.parse(run('query', source, '--json').stdout);
    await save(delta, { baseRevision: base.revision, operations: [
      { op: 'add', collection: 'groups', value: { id: 'group_delta', name: 'Atualização sintética', kind: 'module' } },
      { op: 'add', collection: 'instances', value: { id: 'worker_delta', parent: deployment.instances[0].parent, kind: 'container', name: 'Worker de atualização', responsibility: 'Processa a atualização do modelo.', group: 'group_delta' } },
      { op: 'add', collection: 'relationships', value: { id: 'edge_delta', from: 'web', to: 'worker_delta', label: 'Encaminha atualização', technology: 'HTTPS', status: 'proposto' } }
    ] });
    check(run('apply', source, '--delta', delta, '--apply'));
    let changed = JSON.parse(await readFile(source, 'utf8'));
    assert.equal(changed.groups.some(item => item.id === 'group_delta'), true);
    assert.equal(changed.instances.some(item => item.id === 'worker_delta'), true);
    assert.equal(changed.relationships.some(item => item.id === 'edge_delta'), true);
    const second = JSON.parse(run('query', source, '--json').stdout);
    await save(delta, { baseRevision: second.revision, operations: [
      { op: 'remove', collection: 'groups', id: 'group_delta', cascade: true },
      { op: 'remove', collection: 'instances', id: 'worker_delta', cascade: true }
    ] });
    check(run('apply', source, '--delta', delta, '--apply'));
    changed = JSON.parse(await readFile(source, 'utf8'));
    assert.equal(changed.groups.some(item => item.id === 'group_delta'), false);
    assert.equal(changed.instances.some(item => item.id === 'worker_delta'), false);
    assert.equal(changed.relationships.some(item => item.id === 'edge_delta'), false);
  });

  await temporary(async root => {
    const model = await fixture('atividades.json'), source = join(root, 'activity.json'), delta = join(root, 'activity-delta.json');
    await save(source, model); check(run('track', source, '--no-config'));
    const base = JSON.parse(run('query', source, '--id', 'request', '--related', '--json').stdout);
    const oldEdge = base.elements.find(item => item.collection === 'flows' && item.from === 'request' && item.to === 'analyse');
    await save(delta, { baseRevision: base.revision, operations: [
      { op: 'remove', collection: 'flows', id: oldEdge.id },
      { op: 'add', collection: 'nodes', value: { id: 'policy_delta', type: 'action', name: 'Conferir política', ...(model.nodes.find(item => item.id === 'request')?.lane ? { lane: model.nodes.find(item => item.id === 'request').lane } : {}) } },
      { op: 'add', collection: 'flows', value: { id: 'edge_request_policy', from: 'request', to: 'policy_delta' } },
      { op: 'add', collection: 'flows', value: { id: 'edge_policy_analyse', from: 'policy_delta', to: 'analyse' } }
    ] });
    check(run('apply', source, '--delta', delta, '--apply'));
    let changed = JSON.parse(await readFile(source, 'utf8'));
    assert.equal(changed.nodes.some(item => item.id === 'policy_delta'), true);
    assert.equal(changed.flows.some(item => item.id === 'edge_policy_analyse'), true);
    const next = JSON.parse(run('query', source, '--json').stdout);
    await save(delta, { baseRevision: next.revision, operations: [
      { op: 'remove', collection: 'nodes', id: 'policy_delta', cascade: true },
      { op: 'add', collection: 'flows', value: { id: oldEdge.id, from: 'request', to: 'analyse' } }
    ] });
    check(run('apply', source, '--delta', delta, '--apply'));
    changed = JSON.parse(await readFile(source, 'utf8'));
    assert.equal(changed.nodes.some(item => item.id === 'policy_delta'), false);
    assert.equal(changed.flows.some(item => item.from === 'request' && item.to === 'analyse'), true);
  });

  await temporary(async root => {
    const model = await fixture('casos-de-uso.json'), source = join(root, 'usecase.json'), delta = join(root, 'usecase-delta.json');
    await save(source, model); check(run('track', source, '--no-config'));
    const base = JSON.parse(run('query', source, '--json').stdout);
    await save(delta, { baseRevision: base.revision, operations: [
      { op: 'add', collection: 'actors', value: { id: 'actor_delta', name: 'Revisor sintético' } },
      { op: 'add', collection: 'useCases', value: { id: 'case_delta', name: 'Consultar solicitação sintética' } },
      { op: 'add', collection: 'relationships', value: { id: 'edge_actor_case', type: 'association', from: 'actor_delta', to: 'case_delta' } }
    ] });
    check(run('apply', source, '--delta', delta, '--apply'));
    let changed = JSON.parse(await readFile(source, 'utf8'));
    assert.equal(changed.relationships.some(item => item.id === 'edge_actor_case'), true);
    const next = JSON.parse(run('query', source, '--json').stdout);
    await save(delta, { baseRevision: next.revision, operations: [
      { op: 'remove', collection: 'actors', id: 'actor_delta', cascade: true },
      { op: 'remove', collection: 'useCases', id: 'case_delta', cascade: true }
    ] });
    check(run('apply', source, '--delta', delta, '--apply'));
    changed = JSON.parse(await readFile(source, 'utf8'));
    assert.equal(changed.actors.some(item => item.id === 'actor_delta'), false);
    assert.equal(changed.useCases.some(item => item.id === 'case_delta'), false);
    assert.equal(changed.relationships.some(item => item.id === 'edge_actor_case'), false);
  });
});

test('rebase adopts external model edits as a new tracked revision and preserves the previous snapshot', async () => {
  await temporary(async root => {
    const model = await fixture('tecnologias.json'), source = join(root, 'model.json');
    await save(source, model); check(run('track', source, '--no-config'));
    const first = JSON.parse(run('query', source, '--json').stdout).revision;
    model.title = 'Agenda sintética revisada'; await save(source, model);
    const conflict = JSON.parse(run('query', source, '--json').stdout);
    assert.equal(conflict.tracked, false); assert.match(conflict.integrity, /modelo alterado/u);
    check(run('track', source, '--rebase'));
    const next = JSON.parse(run('query', source, '--json').stdout);
    assert.equal(next.tracked, true); assert.match(next.revision, /^r2-/u);
    const history = JSON.parse(run('history', source, '--json').stdout);
    assert.ok(history.history.some(item => item.revision === first));
  });
});

test('interrupted writes roll back all replaced files and recover restores a crashed transaction', async () => {
  await temporary(async root => {
    const source = join(root, 'model.json'), output = join(root, 'model.png'), statePath = join(`${source}.nodiagranm`, 'state.json');
    await writeFile(source, 'old model'); await writeFile(output, 'old image'); await mkdir(join(`${source}.nodiagranm`), { recursive: true }); await writeFile(statePath, 'old state');
    await assert.rejects(commitFiles(source, [
      { path: source, contents: Buffer.from('new model') }, { path: output, contents: Buffer.from('new image') }, { path: statePath, contents: Buffer.from('new state') }
    ], { afterWrite: index => { if (index === 2) throw new Error('simulated write failure'); } }), /simulated write failure/u);
    assert.equal(await readFile(source, 'utf8'), 'old model'); assert.equal(await readFile(output, 'utf8'), 'old image'); assert.equal(await readFile(statePath, 'utf8'), 'old state');
    const sidecar = `${source}.nodiagranm`, id = '8f81dd5a-5f58-4f6d-8f2d-82c302f7cf3a', tx = join(sidecar, 'transactions', id);
    await mkdir(tx, { recursive: true });
    await writeFile(join(tx, 'snapshot-0.bin'), 'recovery model'); await writeFile(join(tx, 'snapshot-1.bin'), 'recovery image'); await writeFile(join(tx, 'snapshot-2.bin'), 'recovery state');
    await writeFile(source, 'partial model'); await writeFile(output, 'partial image'); await writeFile(statePath, 'partial state');
    await writeFile(join(sidecar, 'transaction.lock'), JSON.stringify({ pid: 0, transactionId: id }));
    await writeFile(join(sidecar, 'transaction.json'), JSON.stringify({ version: 1, transactionId: id, sourcePath: source, statePath: join(sidecar, 'state.json'), outputPath: output, files: [
      { path: source, backup: 'snapshot-0.bin', existed: true }, { path: output, backup: 'snapshot-1.bin', existed: true }, { path: statePath, backup: 'snapshot-2.bin', existed: true }
    ] }));
    const result = await recoverTransaction(source);
    assert.equal(result.recovered, true);
    assert.equal(await readFile(source, 'utf8'), 'recovery model'); assert.equal(await readFile(output, 'utf8'), 'recovery image'); assert.equal(await readFile(statePath, 'utf8'), 'recovery state');
  });
});

test('a live transaction lock rejects a concurrent writer', async () => {
  await temporary(async root => {
    const source = join(root, 'model.json'); await writeFile(source, 'old');
    let begin; const started = new Promise(resolvePromise => { begin = resolvePromise; });
    let release; const gate = new Promise(resolvePromise => { release = resolvePromise; });
    const first = commitFiles(source, [{ path: source, contents: Buffer.from('first') }], { beforeWrite: async () => { begin(); await gate; } });
    await started;
    await assert.rejects(commitFiles(source, [{ path: source, contents: Buffer.from('second') }]), /Outra edição está ativa/u);
    release(); await first;
    assert.equal(await readFile(source, 'utf8'), 'first');
  });
});
