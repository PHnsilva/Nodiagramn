import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { validate, resolveView, render } from '../src/diagram.js';
import { purposes, groupingChoices, validatePreferences } from '../src/purpose.js';
import { configPath, readConfig, writeConfig } from '../src/config.js';
import { choosePreferences } from '../src/configure.js';
const load = name => JSON.parse(readFileSync(`examples/${name}.json`));
const cli = resolve('bin/nodiagranm.js');

test('four global purposes recommend without hiding alternative groupings', () => {
  assert.equal(Object.keys(purposes).length, 4);
  for (const [purpose, preset] of Object.entries(purposes)) {
    const choices = groupingChoices(purpose);
    assert.equal(choices.length, 9);
    assert.deepEqual(choices.filter(c => c.recommended).map(c => c.id), preset.recommended);
    assert.ok(choices.some(c => c.id === 'custom'));
    for (const grouping of choices) validatePreferences({ purpose, grouping: grouping.id });
  }
  for (const value of [null, [], { purpose: 'unknown' }, { grouping: 'hosting' }, { typo: true }, { purpose: ['objectives'] }, { grouping: ['module'] }, { purpose: {} }]) assert.throws(() => validatePreferences(value));
});

test('interactive menu offers every strategy, retries and permits a nonrecommended choice', async () => {
  const answers = ['invalid', '1', 'module'], messages = [];
  const result = await choosePreferences({}, async () => answers.shift(), value => messages.push(value));
  assert.deepEqual(result, { purpose: 'objectives', grouping: 'module' });
  assert.ok(messages.some(s => s.includes('[recomendado]')));
  assert.ok(messages.some(s => s.includes('Personalizado')));
  assert.ok(messages.some(s => s.includes('Escolha inválida')));
  const defaults = await choosePreferences(result, async () => '', () => {});
  assert.deepEqual(defaults, result);
});

test('global config is per-user, bounded, atomic and recoverable without remote access', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'nodiagranm-config-'));
  try {
    const path = join(dir, 'nested', 'config.json');
    assert.deepEqual(await readConfig(path), {});
    assert.equal(configPath({ LOCALAPPDATA: dir }), join(dir, 'Nodiagranm', 'config.json'));
    assert.equal(configPath({ NODIAGRANM_CONFIG: path }), path);
    await writeConfig({ purpose: 'objectives', grouping: 'module' }, path);
    const before = await readFile(path);
    await assert.rejects(writeConfig({ purpose: 'invalid' }, path));
    assert.deepEqual(await readFile(path), before);
    assert.equal((await readConfig(path)).grouping, 'module');
    await writeFile(path, '{bad'); await assert.rejects(readConfig(path), /JSON inválido/u);
    await writeFile(path, ' '.repeat(8193)); await assert.rejects(readConfig(path), /8 KiB/u);
    await writeConfig({}, path); assert.deepEqual(await readConfig(path), {});
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('command, model and user preferences select declared memberships without mutation', () => {
  const m = load('configuracao-casos-de-uso'), before = structuredClone(m);
  let result = resolveView(m, { preferences: { purpose: 'modular-structure', grouping: 'module' } });
  assert.equal(result.selection.grouping, 'business-process', 'model purpose beats global preference');
  result = resolveView(m, { overrides: { grouping: 'module' } });
  assert.equal(result.selection.purpose, 'objectives');
  assert.equal(result.selection.grouping, 'module', 'nonrecommended selection accepted');
  assert.equal(result.model.useCases.find(c => c.id === 'approve').group, 'accessModule');
  const process = resolveView(m).model;
  assert.equal(process.useCases.find(c => c.id === 'approve').group, 'decisionProcess');
  const noLocal = structuredClone(m); delete noLocal.view;
  assert.equal(resolveView(noLocal, { preferences: { purpose: 'objectives', grouping: 'module' } }).selection.grouping, 'module');
  assert.equal(resolveView(m, { overrides: { purpose: 'modular-structure' } }).selection.grouping, 'module');
  assert.equal(resolveView(m, { overrides: { grouping: 'none' } }).model.groups, undefined);
  assert.deepEqual(m, before);
});

test('all alternatives are validated including inactive groups and references', () => {
  const m = load('configuracao-casos-de-uso');
  for (const change of [
    m => m.view = { purpose: 'unknown' },
    m => m.groupingOptions.module.members.missing = 'accessModule',
    m => m.groupingOptions.module.members.approve = 'missing',
    m => m.groupingOptions.module.groups[0].kind = 'layer',
    m => m.groupingOptions.module.groups[0].id = 'request',
    m => m.groupingOptions.module.x = 1,
    m => m.groupingOptions.none = { groups: [], members: {} },
    m => m.groups = [],
    m => m.useCases[0].group = 'arbitrary',
    m => m.groupingOptions = {},
    m => m.groupingOptions = null,
    m => m.groupingOptions.module.groups[0].x = 12,
    m => m.groupingOptions.module.groups.push({ id: 'empty', name: 'Vazio', kind: 'module' })
  ]) { const invalid = structuredClone(m); change(invalid); assert.throws(() => validate(invalid)); }
  assert.throws(() => resolveView(m, { overrides: { grouping: 'layer' } }), /indisponível/u);
});

test('legacy content retains its grouping under incompatible global preferences', async () => {
  const m = load('implantacao-agrupada');
  const preferences = { purpose: 'objectives', grouping: 'module' };
  const prepared = resolveView(m, { preferences });
  assert.deepEqual(prepared.model, m); assert.match(prepared.warnings[0], /preservados/u);
  assert.throws(() => resolveView(m, { overrides: { grouping: 'module' } }), /não declarado/u);
  assert.deepEqual((await render(m)).png, (await render(m, { preferences })).png);
  const invalid = structuredClone(m); invalid.instances[0].group = 'missing';
  assert.throws(() => resolveView(invalid, { overrides: { grouping: 'none' } }), /agrupamento/u);
});

test('purpose overrides resolve fixed groups only when the recommendation fits', () => {
  const deployment = load('implantacao-agrupada');
  const deploymentView = resolveView(deployment, { overrides: { purpose: 'deployment' } });
  assert.equal(deploymentView.selection.grouping, 'none');
  assert.equal(deploymentView.model.groups, undefined);
  assert.ok(deploymentView.model.instances.every(instance => instance.group === undefined));

  const useCases = load('casos-de-uso-processos');
  const useCaseView = resolveView(useCases, { overrides: { purpose: 'objectives' } });
  assert.equal(useCaseView.selection.grouping, 'business-process');
  assert.deepEqual(useCaseView.model.groups, useCases.groups);

  const activity = load('atividades-agrupadas');
  const activityView = resolveView(activity, { overrides: { purpose: 'flow' } });
  assert.equal(activityView.selection.grouping, 'business-process');
  assert.deepEqual(activityView.model.groups, activity.groups);

  const incompatible = resolveView(deployment, { overrides: { purpose: 'modular-structure' } });
  assert.equal(incompatible.selection.grouping, undefined);
  assert.deepEqual(incompatible.model.groups, deployment.groups);
  assert.match(incompatible.warnings[0], /compatível/u);
});

for (const name of ['configuracao-casos-de-uso', 'configuracao-atividades', 'configuracao-implantacao']) {
  test(`${name}: shared choices render actual selected groups and preserve physical semantics`, async () => {
    const m = load(name), first = await render(m), repeated = await render(m);
    assert.deepEqual(first.png, repeated.png);
    for (const grouping of Object.keys(m.groupingOptions)) {
      const selected = resolveView(m, { overrides: { grouping } }).model;
      const result = await render(m, { overrides: { grouping } });
      assert.equal(result.selection.grouping, grouping);
      for (const group of selected.groups) assert.ok(result.svg.includes(group.name));
      if (m.diagram === 'activity') assert.deepEqual(selected.lanes, m.lanes);
      if (!m.diagram) assert.deepEqual(selected.instances.map(i => i.parent), m.instances.map(i => i.parent));
    }
    const none = await render(m, { overrides: { grouping: 'none' } });
    assert.doesNotMatch(none.svg, /data-logical-group=/u);
  });
}

test('agent CLI configures globally offline and overrides without rewriting source or corrupting PNG', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'nodiagranm-finalidade-'));
  const path = join(dir, 'config.json'), output = join(dir, 'modelo.png');
  const run = (...args) => spawnSync(process.execPath, ['--import', pathToFileURL(resolve('scripts/offline-guard.js')).href, cli, ...args],
    { encoding: 'utf8', timeout: 30000, env: { ...process.env, NODIAGRANM_CONFIG: path } });
  try {
    const options = run('options', '--purpose', 'objectives', '--json');
    assert.equal(options.status, 0, options.stderr);
    assert.equal(JSON.parse(options.stdout).groupings.length, 9);
    assert.equal(run('config', '--purpose', 'objectives', '--grouping', 'module', '--json').status, 0);
    assert.deepEqual(JSON.parse(run('config', '--show', '--json').stdout), { purpose: 'objectives', grouping: 'module' });
    assert.equal(run('config').status, 2, 'no hanging prompt in noninteractive environment');
    const input = join(dir, 'entrada válida.json'), model = load('configuracao-casos-de-uso'); delete model.view;
    await writeFile(input, JSON.stringify(model));
    const source = await readFile(input);
    let result = run(input, '-o', output); assert.equal(result.status, 0, result.stderr);
    const modulePng = await readFile(output);
    result = run(input, '--purpose', 'objectives', '--grouping', 'business-process', '-o', output);
    assert.equal(result.status, 0, result.stderr); assert.notDeepEqual(await readFile(output), modulePng);
    const good = await readFile(output);
    result = run(input, '--grouping', 'layer', '-o', output); assert.equal(result.status, 2, result.stderr);
    assert.deepEqual(await readFile(output), good); assert.deepEqual(await readFile(input), source);
    await writeFile(path, '{bad');
    assert.equal(run(input, '--check').status, 2);
    assert.equal(run(input, '--check', '--no-config', '--grouping', 'module').status, 0);
    assert.equal(run('config', '--reset', '--json').status, 0);
    for (const args of [['options', '--purpose', 'bad'], ['config', '--purpose', 'flow', '--show'], ['config', '--grouping'], ['options', '--reset']]) assert.equal(run(...args).status, 2);
  } finally { await rm(dir, { recursive: true, force: true }); }
});
