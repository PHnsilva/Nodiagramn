import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { mkdtemp, writeFile, readFile, readdir, rm, mkdir } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
const cli = resolve('bin/nodiagranm.js');
const run = (...args) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8', timeout: 30000 });
test('CLI help, version, check and usage errors', () => {
  assert.match(run('--version').stdout, /^0\.2\.0/u);
  assert.match(run('--help').stdout, /--check/u);
  assert.equal(run('examples/implantacao.json', '--check').status, 0);
  for (const args of [[], ['--wat'], ['examples/simples.json', '-o'], ['examples/simples.json', '--check', '-o', 'x.png']]) {
    const result = run(...args);
    assert.equal(result.status, 2, result.stderr);
    assert.doesNotMatch(result.stderr, /at main|file:\/\//u);
  }
  assert.equal(run('missing-file.json').status, 1);
});
test('spaces, accents, repeated output, default name and atomic failure', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'nodiagranm espaço-'));
  try {
    const input = join(dir, 'entrada válida.json'), output = join(dir, 'saída final.png');
    await writeFile(input, await readFile('examples/implantacao.json'));
    assert.equal(run(input, '-o', output).status, 0);
    const first = await readFile(output);
    assert.equal(first.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    assert.equal(run(input, '-o', output).status, 0);
    assert.deepEqual(await readFile(output), first);
    assert.equal(run(input).status, 0);
    assert.ok((await readdir(dir)).includes('entrada válida.png'));
    for (const extra of [{ direction: 'diagonal' }, { people: null }, { instances: [{ id: 'x', parent: 'host', kind: 'container', name: 'X', responsibility: 'Exemplo', icons: ['../x.svg'] }] }]) {
      const enriched = { ...JSON.parse(await readFile('examples/implantacao.json', 'utf8')), ...extra };
      await writeFile(input, JSON.stringify(enriched));
      const invalid = run(input, '-o', output);
      assert.equal(invalid.status, 2, invalid.stderr);
      assert.deepEqual(await readFile(output), first);
    }
    await writeFile(input, '{"version":1}');
    assert.equal(run(input, '-o', output).status, 2);
    assert.deepEqual(await readFile(output), first);
    const absent = join(dir, 'absent.png');
    assert.equal(run(input, '-o', absent).status, 2);
    assert.ok(!(await readdir(dir)).includes('absent.png'));
    await writeFile(input, '{bad json');
    assert.match(run(input).stderr, /JSON inválido/u);
    await writeFile(input, await readFile('examples/simples.json'));
    assert.equal(run(input, '-o', input).status, 2);
    assert.equal(run(input, '-o', join(dir, 'out.svg')).status, 2);
    assert.equal(run(input, '-o', join(dir, 'missing', 'out.png')).status, 1);
    await mkdir(join(dir, 'locked.png'));
    assert.equal(run(input, '-o', join(dir, 'locked.png')).status, 1);
    assert.ok(!(await readdir(dir)).some(name => name.endsWith('.tmp')));
    await writeFile(input, ' '.repeat(1024 * 1024 + 1));
    assert.equal(run(input).status, 2);
  } finally { await rm(dir, { recursive: true, force: true }); }
});
test('runtime source does not request network or execute external processes', () => {
  for (const path of ['bin/nodiagranm.js', 'src/model.js', 'src/render.js', 'src/catalog.js', 'src/technology-catalog.js', 'src/diagram.js', 'src/activity.js', 'src/uml-model.js', 'src/uml-render.js', 'src/usecase.js', 'src/usecase-render.js', 'src/uml-style.js', 'src/usecase-layout.js', 'src/uml-type.js', 'src/uml-systems.js', 'src/uml-system-mark.js', 'src/groups.js', 'src/purpose.js', 'src/config.js', 'src/configure.js', 'data/technology-cards.js']) {
    assert.doesNotMatch(readFileSync(path, 'utf8'), /\bfetch\s*\(|node:(?:https?|net|tls|dgram|child_process)\b|\b(?:https?|http)\.(?:get|request)\s*\(/u);
  }
});
test('CLI renders with Node network APIs blocked', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'nodiagranm-offline-'));
  try {
    const result = spawnSync(process.execPath, ['--import', pathToFileURL(resolve('scripts/offline-guard.js')).href, cli, 'examples/tecnologias.json', '-o', join(dir, 'offline.png')], { encoding: 'utf8', timeout: 30000 });
    assert.equal(result.status, 0, result.stderr);
    assert.ok((await readFile(join(dir, 'offline.png'))).length > 1000);
  } finally { await rm(dir, { recursive: true, force: true }); }
});
