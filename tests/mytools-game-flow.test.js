import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, copyFileSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

// Opt-in: point at a local checkout of MyTools with the flow CLI.
const mytools = process.env.MYTOOLS_ROOT;
test('contrato MyTools registra uma rota completa com saídas sintéticas', { skip: !mytools }, () => {
  const root = mkdtempSync(join(tmpdir(), 'nodiagramn-flow-'));
  const put = (path, value) => writeFileSync(join(root, path), JSON.stringify(value, null, 2) + '\n');
  const run = (script, args, expected = 0) => {
    const p = spawnSync(process.execPath, [script, ...args], { encoding: 'utf8', timeout: 60000 });
    assert.equal(p.status, expected, p.stderr || p.error?.message || p.stdout); return p.stdout;
  };
  const flowCli = resolve(mytools, 'fluxo-cli.cjs'), diagramCli = resolve('bin/nodiagranm.js');
  const flow = join(root, 'fluxo.json');
  const record = (stage, outputs, validation) => {
    const file = 'resultado-' + stage + '.json'; put(file, { stage, outputs, validation });
    run(flowCli, ['record', flow, join(root, file)]); run(flowCli, ['check', flow]);
  };
  try {
    for (const dir of ['docs', 'diagramas', 'planejamento', 'prototipo']) mkdirSync(join(root, dir));
    copyFileSync('examples/escopo-jogos.md', join(root, 'escopo.md'));
    copyFileSync('examples/escopo-jogos.md', join(root, 'docs/especificacao.md'));
    copyFileSync('examples/passagem-jogos.json', join(root, 'docs/passagem.json'));
    run(flowCli, ['init', flow, 'oficina', 'Oficina de conteúdo de jogo', 'escopo.md', '--mode', 'sequence', '--entry', 'docs', '--stages', 'docs,diagrams,planning,prototype', '--document', 'especificacao']);
    record('docs', [{ kind: 'documentation', path: 'docs/especificacao.md' }, { kind: 'handoff', path: 'docs/passagem.json' }], 'Documentação e passagem sintéticas de teste.');
    const outputs = [];
    for (const [name, extra] of [['deployment', ['--context', resolve('examples/contexto-jogos-implantacao.json')]], ['usecase', ['--context', resolve('examples/contexto-jogos-uc.json')]], ['activity', ['--case', 'UC-02']]]) {
      const target = join(root, 'diagramas', name + '.json'), result = join(root, 'diagramas', name + '-result.json');
      run(diagramCli, ['handoff', 'map', join(root, 'docs/passagem.json'), '--diagram', name, ...extra, '-o', target, '--result', result, '--root', root]);
      outputs.push(...JSON.parse(readFileSync(result, 'utf8')).outputs);
    }
    record('diagrams', outputs, 'Três notações validadas pela CLI; fatos e leitura visual exigem revisão.');
    put('planejamento/plano.json', { fixture: true, items: ['UC-01', 'UC-02'] });
    record('planning', [{ kind: 'work-plan', path: 'planejamento/plano.json' }], 'Substituto sintético de teste, sem execução do Draftus.');
    put('prototipo/modelo.json', { fixture: true, screens: ['UC-01'] });
    record('prototype', [{ kind: 'prototype', path: 'prototipo/modelo.json' }], 'Substituto sintético de teste, sem execução do Prototypa.');
    assert.ok(JSON.parse(readFileSync(flow, 'utf8')).stages.every(s => s.status === 'completed' && s.verification === 'files-checked'));
    const png = join(root, 'diagramas', 'deployment.png');
    writeFileSync(png, 'alterado'); run(flowCli, ['check', flow], 1);
  } finally { rmSync(root, { recursive: true, force: true }); }
});
