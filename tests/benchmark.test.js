import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, writeFile, readFile, readdir, rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';

const cli = resolve('bin/nodiagranm.js');
const rasterizer = resolve('scripts/rasterize-svg.js');

test('generation report reflects the current edit benchmark totals', async () => {
  const edits = JSON.parse(await readFile('docs/benchmark-tokens.json', 'utf8'));
  const generation = JSON.parse(await readFile('docs/benchmark-geracao-escopo.json', 'utf8'));
  assert.equal(edits.scenarios.length, 10);
  assert.ok(edits.scenarios.every(item => item.tokenSavingsPercent >= 50 && item.coldStartTokenSavingsPercent >= 50));
  assert.equal(edits.aggregate.testedEdits.count, 10);
  assert.deepEqual(generation.editBenchmark.latestRun, {
    fullTokens: edits.aggregate.fullTokens,
    incrementalTokens: edits.aggregate.incrementalTokens,
    allCasesSave: edits.aggregate.allCasesSave,
    testedEdits: edits.aggregate.testedEdits,
    savingsPercent: edits.aggregate.savingsPercent
  });
});

test('generation benchmark rejects invalid JSON and external SVG resources without output', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'nodiagranm-benchmark-errors-'));
  try {
    const invalidModel = join(dir, 'invalid.json');
    const invalidSvg = join(dir, 'external.svg');
    const toolPng = join(dir, 'tool.png');
    const directPng = join(dir, 'direct.png');
    await writeFile(invalidModel, '{bad json', 'utf8');
    await writeFile(invalidSvg, '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><image href="https://example.invalid/logo.png"/></svg>', 'utf8');

    const tool = spawnSync(process.execPath, [cli, invalidModel, '--no-config', '-o', toolPng], { encoding: 'utf8', timeout: 30000 });
    assert.equal(tool.status, 2, tool.stderr);
    assert.match(tool.stderr, /Erro: JSON inválido; confira aspas, vírgulas e codificação UTF-8 sem BOM\./u);

    const direct = spawnSync(process.execPath, [rasterizer, invalidSvg, '-o', directPng], { encoding: 'utf8', timeout: 30000 });
    assert.equal(direct.status, 1, direct.stderr);
    assert.match(direct.stderr, /Erro: SVG de benchmark não pode carregar recursos externos\./u);
    assert.deepEqual((await readdir(dir)).sort(), ['external.svg', 'invalid.json']);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
