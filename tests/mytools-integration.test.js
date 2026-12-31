import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, copyFileSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const mytools = process.env.MYTOOLS_ROOT;
test('MyTools registra as três notações e detecta alteração de artefato', { skip: !mytools }, () => {
  const root = mkdtempSync(join(tmpdir(), 'nodiagramn-mytools-'));
  const put = (path, value) => writeFileSync(join(root, path), JSON.stringify(value, null, 2) + '\n');
  const run = (script, args, expected = 0) => {
    const result = spawnSync(process.execPath, [script, ...args], { encoding:'utf8', timeout:60000 });
    assert.equal(result.status, expected, result.stderr || result.error?.message || result.stdout);
    return result.stdout;
  };
  const flowCli = resolve(mytools, 'fluxo-cli.cjs'), diagramCli = resolve('bin/nodiagranm.js');
  const flow = join(root, 'fluxo.json');
  const record = (stage, outputs, validation) => {
    const file = 'resultado-' + stage + '.json';
    put(file, { stage, outputs, validation });
    run(flowCli, ['record', flow, join(root, file)]);
    run(flowCli, ['check', flow]);
  };
  try {
    for (const dir of ['docs', 'diagramas']) mkdirSync(join(root, dir));
    copyFileSync('examples/escopo-mytools.md', join(root, 'escopo.md'));
    copyFileSync('examples/escopo-mytools.md', join(root, 'docs/especificacao.md'));
    copyFileSync('examples/passagem-mytools.json', join(root, 'docs/passagem.json'));
    run(flowCli, ['init', flow, 'biblioteca', 'Biblioteca Aurora', 'escopo.md', '--mode', 'sequence', '--entry', 'docs', '--stages', 'docs,diagrams', '--document', 'especificacao']);
    record('docs', [{kind:'documentation', path:'docs/especificacao.md'}, {kind:'handoff', path:'docs/passagem.json'}], 'Entradas sintéticas.');
    const outputs = [];
    for (const [notation, extra] of [
      ['deployment', ['--context', resolve('examples/contexto-mytools-c4.json'), '--document-context', resolve('examples/contexto-passagem-documental.json')]],
      ['usecase', ['--context', resolve('examples/contexto-mytools-uc.json')]],
      ['activity', ['--case', 'UC-01']]
    ]) {
      const result = join(root, 'diagramas', notation + '-result.json');
      run(diagramCli, ['handoff', 'map', join(root, 'docs/passagem.json'), '--diagram', notation, ...extra,
        '-o', join(root, 'diagramas', notation + '.json'), '--result', result, '--root', root]);
      const manifest = JSON.parse(readFileSync(result, 'utf8'));
      assert.deepEqual(manifest.outputs.map(item => item.kind), ['diagram-source','diagram-image','diagram-trace']);
      outputs.push(...manifest.outputs);
    }
    record('diagrams', outputs, 'Três notações validadas estruturalmente.');
    assert.equal(JSON.parse(readFileSync(flow, 'utf8')).stages[1].verification, 'files-checked');
    writeFileSync(join(root, 'diagramas/deployment.png'), 'alterado');
    run(flowCli, ['check', flow], 1);
  } finally { rmSync(root, { recursive:true, force:true }); }
});
