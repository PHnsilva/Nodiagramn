import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, mkdtemp, mkdir, rm, access } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { suggestPassage } from '../src/passage-suggestions.js';

const fixture = async () => JSON.parse(await readFile('examples/passagem-mytools.json', 'utf8'));
const cli = resolve('bin/nodiagranm.js');
const run = (...args) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8', timeout: 30000 });
const sha = bytes => createHash('sha256').update(bytes).digest('hex');

test('sugestões sem plano preservam fatos, referências e alternativas', async () => {
  const passage = await fixture();
  passage.requirements[0].statement = 'Interface web com cache e fila de mensagens.';
  const before = structuredClone(passage);
  const result = suggestPassage(passage, { limit: 2 });
  assert.deepEqual(result, suggestPassage(passage, { limit: 2 }));
  assert.deepEqual(passage, before);
  const cache = result.suggestions.find(s => s.capability === 'cache');
  assert.deepEqual(cache.candidates.map(c => c.id), ['redis', 'valkey']);
  assert.equal(cache.omittedCandidates, 1);
  assert.equal(cache.matches[0].id, passage.requirements[0].id);
  assert.deepEqual(cache.matches[0].sourceIds, passage.requirements[0].sourceIds);
  assert.ok(cache.candidates.every(c => c.docsUrl && c.tradeoffs && c.costModel && !('selected' in c)));
  assert.ok(result.suggestions.some(s => s.capability === 'queue'));
  assert.ok(result.suggestions.some(s => s.capability === 'web'));
  assert.throws(() => suggestPassage(passage, { limit: 0 }));
});

test('menções sem regra não viram escolhas e a CLI aceita passagem sem plano', async () => {
  const passage = await fixture();
  passage.requirements.forEach(r => { r.statement = 'Objetivo indefinido.'; });
  passage.architecture.forEach(a => { a.statement = 'Fato indefinido.'; });
  passage.scope = 'Objetivo indefinido.';
  const result = suggestPassage(passage);
  assert.equal(result.suggestions.length, 0);
  assert.equal(result.unmatchedRequirementIds.length, passage.requirements.length);
  const proc = run('model', 'suggest-passage', 'examples/passagem-mytools.json', '--limit', '2');
  assert.equal(proc.status, 0, proc.stderr);
  assert.equal(JSON.parse(proc.stdout).version, 1);
  assert.notEqual(run('model', 'suggest-passage', 'examples/passagem-mytools.json', '--limit', '21').status, 0);
});

test('todas as capacidades documentadas resolvem fichas locais', async () => {
  const passage = await fixture();
  passage.requirements[0].statement = 'Cache, banco relacional, banco de documentos, banco distribuído, fila de mensagens, streaming de eventos, armazenamento de objetos, autenticação, interface web, aplicativo móvel, contêineres, observabilidade, animação de jogo, mod para Minecraft, motor de jogo e glTF.';
  const result = suggestPassage(passage, { limit: 20 });
  assert.equal(result.suggestions.length, 16);
  assert.ok(result.suggestions.every(s => s.candidates.length && s.candidates.every(c => c.id && c.name)));
  passage.scopeSourceIds = ['fonte-inexistente'];
  assert.throws(() => suggestPassage(passage), /scopeSourceIds/u);
});

test('mapa separa imagem e arquivos técnicos sem Markdown individual', async () => {
  const root = await mkdtemp(join(tmpdir(), 'nodigra-saidas-'));
  try {
    const technical = join(root, '.mytools'), docs = join(root, 'docs', 'diagramas');
    await mkdir(technical, { recursive: true }); await mkdir(docs, { recursive: true });
    const model = join(technical, 'casos.json'), image = join(docs, 'casos.png'), result = join(technical, 'resultado.json');
    const proc = run('handoff', 'map', 'examples/passagem-mytools.json', '--diagram', 'usecase',
      '-o', model, '--image', image, '--no-markdown', '--result', result, '--root', root);
    assert.equal(proc.status, 0, proc.stderr);
    const trace = JSON.parse(await readFile(join(technical, 'casos.trace.json'), 'utf8'));
    const native = JSON.parse(await readFile(model, 'utf8'));
    assert.equal(trace.title, native.title);
    assert.equal(trace.image.path, '../docs/diagramas/casos.png');
    assert.equal(trace.image.sha256, sha(await readFile(image)));
    assert.equal(trace.nativeSha256, sha(await readFile(model)));
    assert.ok(trace.elements.length);
    assert.equal(trace.contextDocument, undefined);
    await assert.rejects(access(join(technical, 'casos.md')));
    const manifest = JSON.parse(await readFile(result, 'utf8'));
    assert.deepEqual(manifest.outputs.map(o => o.path), ['.mytools/casos.json', 'docs/diagramas/casos.png', '.mytools/casos.trace.json']);
    const before = await readFile(image);
    assert.notEqual(run('handoff', 'map', 'examples/passagem-mytools.json', '--diagram', 'usecase',
      '-o', model, '--image', image, '--no-markdown').status, 0);
    assert.deepEqual(await readFile(image), before);
  } finally { await rm(root, { recursive: true, force: true }); }
});
