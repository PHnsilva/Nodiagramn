import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { adviseTechnologies, advisePassage } from '../src/technology-advice.js';
import { spawnSync } from 'node:child_process';

const example = async () => JSON.parse(await readFile('examples/necessidades-tecnologia.json', 'utf8'));

test('consulta limitada usa requisitos, RAS e decisão aprovada sem inventar custo', async () => {
  const input = await example(), before = structuredClone(input);
  const output = adviseTechnologies(input, { limit: 2 });
  const need = output.needs[0];
  assert.equal(need.approved.technologyId, 'redis');
  assert.equal(need.approved.checks[0].status, 'unverified');
  assert.equal(need.candidates[0].id, 'redis');
  assert.equal(need.candidates.length, 2);
  assert.equal(output.catalogVersion.length, 64);
  assert.deepEqual(input, before);
  assert.deepEqual(adviseTechnologies(input, { limit: 2 }), output);
});

test('custos e cotas exigem evidência compatível e recente na data informada', async () => {
  const input = await example();
  input.needs[0].constraints.push({ id: 'C-02', kind: 'min-quota', metric: 'itens', unit: 'GB', region: 'teste', value: 10, maxAgeDays: 5 });
  input.evidence = [
    { technologyId: 'redis', kind: 'cost', metric: 'mensal', unit: 'BRL', region: 'teste', value: 150, checkedAt: '2026-01-12', sourceId: 'SRC-01' },
    { technologyId: 'redis', kind: 'quota', metric: 'itens', unit: 'GB', region: 'teste', value: 20, checkedAt: '2026-01-01', sourceId: 'SRC-01' }
  ];
  let checks = adviseTechnologies(input, { limit: 1 }).needs[0].approved.checks;
  assert.deepEqual(checks.map(c => c.status), ['unmet', 'unverified']);
  input.evidence[1].checkedAt = '2026-01-14';
  checks = adviseTechnologies(input, { limit: 1 }).needs[0].approved.checks;
  assert.deepEqual(checks.map(c => c.status), ['unmet', 'met']);
  input.evidence.push({ ...input.evidence[0], value: 90 });
  assert.equal(adviseTechnologies(input).needs[0].approved.checks[0].status, 'unverified');
  input.evidence[0].checkedAt = '2026-01-16';
  input.evidence[2].checkedAt = '2026-01-16';
  assert.equal(adviseTechnologies(input).needs[0].approved.checks[0].status, 'unverified');
});

test('restrições explícitas sinalizam lacunas sem substituir a decisão aprovada', async () => {
  const input = await example();
  input.needs[0].constraints = [{ id: 'C-01', kind: 'exclude-tag', tag: 'cache' }];
  const need = adviseTechnologies(input, { limit: 1 }).needs[0];
  assert.equal(need.approved.technologyId, 'redis');
  assert.equal(need.approved.checks[0].status, 'unmet');
  assert.equal(need.candidates[0].id, 'redis');
  assert.equal(need.candidates[0].selected, true);
});

test('entradas inválidas falham com referências e datas verificadas', async () => {
  const input = await example();
  for (const change of [
    d => { d.asOf = '2026-02-30'; },
    d => { d.needs[0].requirementIds = ['RF-404']; },
    d => { d.needs[0].role = 'person'; },
    d => { d.decisions.push({ ...d.decisions[0], id: 'ADR-02' }); },
    d => { d.needs[0].constraints[0].maxAgeDays = -1; },
    d => { d.evidence = [{ technologyId: 'redis', kind: 'cost', metric: 'mensal', unit: 'BRL', region: 'teste', value: 1, checkedAt: '2026-01-10', sourceId: 'missing' }]; }
  ]) {
    const copy = structuredClone(input); change(copy);
    assert.throws(() => adviseTechnologies(copy));
  }
  assert.throws(() => adviseTechnologies(input, { limit: 21 }));
});


test('passagem reutiliza requisitos, RAS e fatos de arquitetura sem alterar o original', async () => {
  const passage = JSON.parse(await readFile('examples/passagem-mytools.json', 'utf8'));
  const plan = JSON.parse(await readFile('examples/plano-consulta-passagem.json', 'utf8'));
  passage.requirements.push({ id: 'RAS-01', kind: 'ras', statement: 'Executar localmente.',
    acceptance: ['Operar na estação.'], sourceIds: ['SRC-01'], dependsOn: [] });
  plan.rasIds = ['RAS-01']; plan.needs[0].rasIds = ['RAS-01'];
  plan.requirementTags.push({ id: 'RAS-01', tags: ['local'] });
  const before = structuredClone({ passage, plan });
  const result = advisePassage(passage, plan, { limit: 2 });
  assert.equal(result.passage.revision, 'r1');
  assert.deepEqual(result.needs[0].rasIds, ['RAS-01']);
  assert.equal(result.architecture[0].facts[0].id, 'AR-01');
  assert.deepEqual({ passage, plan }, before);
  const invalid = structuredClone(plan);
  invalid.architectureLinks[0].architectureIds = ['AR-404'];
  assert.throws(() => advisePassage(passage, invalid), /referência/u);
  invalid.architectureLinks[0].architectureIds = ['AR-01'];
  invalid.needs[0].requirementIds = ['RAS-01'];
  assert.throws(() => advisePassage(passage, invalid), /requirementIds/u);
});

test('CLI consulta a passagem padronizada com plano explícito', () => {
  const result = spawnSync(process.execPath, ['bin/nodiagranm.js', 'model', 'advise-passage',
    'examples/passagem-mytools.json', '--plan', 'examples/plano-consulta-passagem.json', '--limit', '2'], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  const output = JSON.parse(result.stdout);
  assert.equal(output.passage.project.id, 'biblioteca');
  assert.equal(output.needs[0].candidates.length, 2);
});
