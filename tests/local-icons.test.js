import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { validateLocalSvg } from '../src/local-icons.js';

const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><defs><linearGradient id="a"><stop offset="0" stop-color="#2474ad"/></linearGradient></defs><rect x="2" y="2" width="28" height="28" fill="url(#a)"/></svg>';
const cli = resolve('bin/nodiagranm.js');
const run = (...args) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8', timeout: 30000 });

test('local SVG permits only self-contained shapes and local references', () => {
  assert.equal(validateLocalSvg(svg), svg);
  assert.match(validateLocalSvg("<svg viewBox = '0 0 10 10'><rect id = 'a' width='5'/></svg>"), /viewBox="0 0 10 10".*id="a"/u);
  const painted = validateLocalSvg('<svg version="1.1" viewBox="0 0 10 10"><style>.st0 { fill: #123456; }</style><path class="st0" d="M0 0h10v10z"/></svg>');
  assert.match(painted, /fill="#123456"/u);
  assert.doesNotMatch(painted, /<style|class=/u);
  for (const invalid of [
    '<svg viewBox="0 0 10 10"><script>alert(1)</script></svg>',
    '<svg viewBox="0 0 10 10"><image href="https://example.com/a.png"/></svg>',
    '<svg viewBox="0 0 10 10" onload="alert(1)"></svg>',
    '<svg viewBox="0 0 10 10"><rect fill="url(https://example.com/a)"/></svg>',
    '<svg viewBox="0 0 10 10"><use href="#missing"/></svg>',
    '<svg viewBox="0 0 10 10"><g></svg>',
    '<!DOCTYPE svg><svg viewBox="0 0 10 10"></svg>',
    '<svg viewBox="0 0 10 10"><rect style="fill:url(https://example.com/a)"/></svg>',
    '<svg viewBox="0 0 10 10"><style>path { fill: red; }</style><path/></svg>',
    '<svg viewBox="0 0 10 10"><style>.a { fill: url(https://example.com/a); }</style><path class="a"/></svg>',
    '<svg viewBox="0 0 0 10"></svg>'
  ]) assert.throws(() => validateLocalSvg(invalid), /Pacote local de ícones/u, invalid);
});

test('authorized local pack is searchable and renders offline without modifying source files', async () => {
  const root = await mkdtemp(join(tmpdir(), 'nodiagranm-icons-'));
  try {
    const pack = join(root, 'pack'), manifest = join(pack, 'icons.json'), image = join(pack, 'sample.svg');
    await mkdir(pack);
    const entry = { id: 'local-sample', name: 'Serviço sintético', file: 'sample.svg', cardId: 'cloud-sql', scope: 'product', notice: 'Exemplo sintético para teste.', sourceUrl: 'https://example.com/source', termsUrl: 'https://example.com/terms' };
    await writeFile(image, svg);
    await writeFile(manifest, JSON.stringify({ version: 1, icons: [entry] }));
    const search = run('--icon-pack', manifest, 'catalog', 'icons', 'search', 'local-sample', '--json');
    assert.equal(search.status, 0, search.stderr);
    assert.equal(JSON.parse(search.stdout)[0].id, entry.id);
    const detail = run('catalog', 'icons', 'show', entry.id, '--json', '--icon-pack', manifest);
    assert.equal(JSON.parse(detail.stdout).sourceDetails.termsUrl, entry.termsUrl);
    assert.deepEqual(JSON.parse(detail.stdout).architectureCards, ['cloud-sql']);
    const card = run('--icon-pack', manifest, 'catalog', 'show', 'cloud-sql', '--json');
    assert.equal(JSON.parse(card.stdout).iconKey, entry.id);
    assert.equal(JSON.parse(card.stdout).iconScope, 'product');
    const model = JSON.parse(await readFile('examples/simples.json', 'utf8'));
    model.instances[0].icons = [entry.id];
    const input = join(root, 'model.json'), output = join(root, 'model.png');
    await writeFile(input, JSON.stringify(model));
    assert.equal(run(input, '--check', '--no-config').status, 2);
    const render = run(input, '--no-config', '--icon-pack', manifest, '-o', output);
    assert.equal(render.status, 0, render.stderr);
    assert.equal((await readFile(output)).subarray(1, 4).toString(), 'PNG');
    assert.equal(await readFile(image, 'utf8'), svg);
    for (const example of ['examples/atividades.json', 'examples/casos-de-uso.json']) {
      const uml = JSON.parse(await readFile(example, 'utf8'));
      uml.systems[0].icon = entry.id;
      await writeFile(input, JSON.stringify(uml));
      const result = run(input, '--no-config', '--icon-pack', manifest, '-o', output);
      assert.equal(result.status, 0, result.stderr);
    }
    await writeFile(join(root, 'outside.svg'), svg);
    await writeFile(manifest, JSON.stringify({ version: 1, icons: [{ ...entry, file: '../outside.svg' }] }));
    const traversal = run('--icon-pack', manifest, 'catalog', 'icons', 'show', entry.id);
    assert.equal(traversal.status, 2);
    assert.match(traversal.stderr, /dentro da pasta/u);
    await writeFile(manifest, JSON.stringify({ version: 1, icons: [entry, entry] }));
    assert.equal(run('--icon-pack', manifest, 'catalog', 'icons', 'show', entry.id).status, 2);
    await writeFile(manifest, JSON.stringify({ version: 1, icons: [entry, { ...entry, id: 'local-other' }] }));
    assert.match(run('--icon-pack', manifest, 'catalog', 'icons', 'show', entry.id).stderr, /ficha existente e única/u);
  } finally { await rm(root, { recursive: true, force: true }); }
});
