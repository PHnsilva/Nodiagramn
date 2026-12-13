import { spawnSync } from 'node:child_process';
import { mkdtemp, readFile, writeFile, mkdir, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { countTokens } from 'gpt-tokenizer/model/gpt-4o';

const cli = resolve('bin/nodiagranm.js');
const guard = pathToFileURL(resolve('scripts/offline-guard.js')).href;
const run = (...args) => {
  const result = spawnSync(process.execPath, ['--import', guard, cli, ...args], { encoding: 'utf8', timeout: 30000 });
  if (result.status !== 0) throw new Error(`nodiagranm ${args[0]} falhou: ${result.stderr || result.stdout}`);
  return { stdout: result.stdout.trim(), stderr: result.stderr.trim() };
};
const utf8 = value => `${JSON.stringify(value, null, 2)}\n`;
const size = value => Buffer.byteLength(value, 'utf8');
const count = value => countTokens(value);
const total = items => items.reduce((sum, value) => sum + count(value), 0);
const request = 'Atualize somente a parte indicada, preserve os demais fatos e relações do modelo e gere novamente o PNG. A confirmação semântica da alteração foi fornecida pelo responsável do sistema.';
const shellCommand = value => `node .\\bin\\nodiagranm.js ${value}`;
const normalize = (value, workspace) => value.split(workspace).join('<workspace>');

const scenarios = [
  {
    id: 'tecnologia-hospedada', file: 'examples/tecnologias.json', target: 'mobile',
    expand: model => {
      const parent = model.instances.find(item => item.id === 'mobile').parent;
      for (let index = 1; index <= 12; index++) {
        const id = `worker_${String(index).padStart(2, '0')}`;
        model.instances.push({ id, parent, kind: 'container', name: `Processador ${index}`, responsibility: `Consome a categoria sintética ${index} e atualiza seu próprio resultado.` });
        model.relationships.push({ from: 'web', to: id, label: `Encaminha tarefa ${index}`, technology: 'HTTPS' });
      }
    },
    operation: model => ({ op: 'update', collection: 'instances', id: 'mobile', set: { responsibility: 'Entrega a jornada móvel e sincroniza pedidos com o portal.', status: 'proposto' } }),
    mutate: model => { const item = model.instances.find(value => value.id === 'mobile'); item.responsibility = 'Entrega a jornada móvel e sincroniza pedidos com o portal.'; item.status = 'proposto'; },
    label: 'Tecnologia e hospedagem'
  },
  {
    id: 'modulo-processo', file: 'examples/implantacao-agrupada.json', target: 'lending',
    self: true,
    expand: model => {
      const parent = model.instances.find(item => item.id === 'api').parent;
      for (let index = 1; index <= 10; index++) {
        const id = `module_${String(index).padStart(2, '0')}`;
        model.instances.push({ id, parent, kind: 'container', name: `Módulo sintético ${index}`, responsibility: `Aplica regras do processo de empréstimo na etapa ${index}.`, group: 'lending' });
        model.relationships.push({ from: 'api', to: id, label: `Invoca módulo ${index}` });
      }
    },
    operation: model => ({ op: 'update', collection: 'groups', id: model.groups[0].id, set: { status: 'proposto' } }),
    mutate: model => { model.groups[0].status = 'proposto'; },
    label: 'Módulo e processo'
  },
  {
    id: 'atividade-decisao', file: 'examples/atividades.json', target: 'decide',
    expand: model => {
      const edge = model.flows.find(value => value.from === 'request' && value.to === 'analyse');
      const lane = model.nodes.find(value => value.id === 'request')?.lane;
      model.flows = model.flows.filter(value => value !== edge);
      let previous = 'request';
      for (let index = 1; index <= 18; index++) {
        const id = `validacao_${String(index).padStart(2, '0')}`;
        model.nodes.push({ id, type: 'action', name: `Validar requisito ${index}`, ...(lane ? { lane } : {}) });
        model.flows.push({ from: previous, to: id }); previous = id;
      }
      model.flows.push({ from: previous, to: 'analyse' });
    },
    edge: true,
    operation: (_model, edgeId) => ({ op: 'update', collection: 'flows', id: edgeId, set: { guard: 'recusado por política' } }),
    mutate: model => { model.flows.find(value => value.from === 'decide' && value.guard === 'recusado').guard = 'recusado por política'; },
    label: 'Fluxo de atividade e decisão'
  },
  {
    id: 'ator-caso-de-uso', file: 'examples/casos-de-uso.json', target: 'requester',
    expand: model => {
      for (let index = 1; index <= 12; index++) {
        const actor = `reviewer_${String(index).padStart(2, '0')}`, useCase = `consult_${String(index).padStart(2, '0')}`;
        model.actors.push({ id: actor, name: `Perfil de consulta ${index}` });
        model.useCases.push({ id: useCase, name: `Consultar conjunto ${index}` });
        model.relationships.push({ type: 'association', from: actor, to: useCase });
      }
    },
    operation: model => ({ op: 'update', collection: 'actors', id: 'requester', set: { name: 'Solicitante autenticado' } }),
    mutate: model => { model.actors.find(value => value.id === 'requester').name = 'Solicitante autenticado'; },
    label: 'Ator e caso de uso'
  }
];

const sensitivityScenarios = [{
  ...scenarios.find(item => item.id === 'modulo-processo'),
  id: 'modulo-processo-contexto-amplo',
  label: 'Consulta padrão sem --self em grupo sintético de 13 membros; só muda status',
  self: false,
  sensitivityCase: true
}];

async function measure(scenario, root) {
  const dir = join(root, scenario.id); await mkdir(dir, { recursive: true });
  const original = JSON.parse(await readFile(resolve(scenario.file), 'utf8'));
  scenario.expand?.(original);
  const updated = structuredClone(original); scenario.mutate(updated);
  const sourcePath = join(dir, 'modelo.json'), fullPath = join(dir, 'modelo-completo.json'), deltaPath = join(dir, 'alteracao.json');
  const pngPath = join(dir, 'modelo.png');
  await writeFile(sourcePath, utf8(original)); await writeFile(fullPath, utf8(updated));

  const trackCall = shellCommand('track <modelo> --no-config');
  const trackReply = normalize(run('track', sourcePath, '--no-config').stdout, root);
  const selfFlag = scenario.self ? ['--self'] : [];
  const queryCall = shellCommand(`query <modelo> --id ${scenario.target}${scenario.self ? ' --self' : ''} --json`);
  const queryReply = normalize(run('query', sourcePath, '--id', scenario.target, ...selfFlag, '--json').stdout, root);
  const query = JSON.parse(queryReply);
  if (!query.tracked || !query.baseRevision) throw new Error(`${scenario.id}: consulta não retornou revisão atual.`);
  let edgeId;
  if (scenario.edge) {
    const edge = query.elements.find(item => item.collection === 'flows' && item.from === 'decide' && item.guard === 'recusado');
    if (!edge) throw new Error(`${scenario.id}: a consulta não retornou o fluxo de decisão solicitado.`);
    edgeId = edge.id;
  }
  const delta = { baseRevision: query.baseRevision, operations: [scenario.operation(original, edgeId)] };
  const deltaText = utf8(delta); await writeFile(deltaPath, deltaText);
  const dryCall = shellCommand('apply <modelo> --delta <delta.json> --dry-run');
  const preview = normalize(run('apply', sourcePath, '--delta', deltaPath, '--dry-run').stdout, root);
  const applyCall = shellCommand('apply <modelo> --delta <delta.json> --apply');
  const applied = normalize(run('apply', sourcePath, '--delta', deltaPath, '--apply').stdout, root);
  const verifyCall = shellCommand(`query <modelo> --id ${scenario.target}${scenario.self ? ' --self' : ''} --json`);
  const verification = normalize(run('query', sourcePath, '--id', scenario.target, ...selfFlag, '--json').stdout, root);
  if (!JSON.parse(verification).tracked) throw new Error(`${scenario.id}: a revisão após aplicar não está íntegra.`);

  const checkCall = shellCommand('<modelo-completo.json> --check');
  const checked = run(fullPath, '--check').stdout;
  const renderCall = shellCommand('<modelo-completo.json> -o <modelo-completo.png>');
  const rendered = normalize(run(fullPath, '-o', join(dir, 'modelo-completo.png')).stdout, root);

  const fullInput = [request, utf8(original)];
  const fullOutput = [utf8(updated)];
  const fullCalls = [checkCall, renderCall];
  const fullToolResults = [checked, rendered];
  const incrementalInput = [request, trackReply, queryReply, preview, applied, verification];
  const incrementalOutput = [deltaText];
  const incrementalCalls = [trackCall, queryCall, dryCall, applyCall, verifyCall];
  const full = {
    inputTokens: total(fullInput), generatedTokens: total(fullOutput), toolCallTokens: total(fullCalls), toolResultTokens: total(fullToolResults),
    totalTokens: total([...fullInput, ...fullOutput, ...fullCalls, ...fullToolResults]),
    inputBytes: fullInput.reduce((sum, item) => sum + size(item), 0), outputBytes: size(fullOutput[0]),
    sourceJsonBytes: size(utf8(original)), generatedModelJsonBytes: size(fullOutput[0]), sourceJsonTokens: count(utf8(original)), generatedModelJsonTokens: count(fullOutput[0])
  };
  const incremental = {
    inputTokens: total(incrementalInput), generatedTokens: total(incrementalOutput), toolCallTokens: total(incrementalCalls),
    toolResultTokens: total([trackReply, queryReply, preview, applied, verification]),
    totalTokens: total([...incrementalInput, ...incrementalOutput, ...incrementalCalls]),
    inputBytes: incrementalInput.reduce((sum, item) => sum + size(item), 0), outputBytes: size(incrementalOutput[0]),
    firstQueryJsonBytes: size(queryReply), verificationQueryJsonBytes: size(verification), deltaJsonBytes: size(incrementalOutput[0]),
    firstAndVerificationQueryTokens: count(queryReply) + count(verification), deltaJsonTokens: count(incrementalOutput[0]), previewTextBytes: size(preview), previewTextTokens: count(preview)
  };
  full.outputPngBytes = (await stat(join(dir, 'modelo-completo.png'))).size;
  incremental.outputPngBytes = (await stat(pngPath)).size;
  const savings = (full.totalTokens - incremental.totalTokens) / full.totalTokens * 100;
  return { id: scenario.id, scenario: scenario.label, full, incremental, tokenSavingsPercent: Number(savings.toFixed(2)), note: savings > 0 ? 'delta menor neste caso' : 'delta não economiza tokens neste caso' };
}

const workspace = await mkdtemp(join(tmpdir(), 'nodiagranm-token-benchmark-'));
try {
  const results = [];
  for (const scenario of [...scenarios, ...sensitivityScenarios]) results.push({ ...await measure(scenario, workspace), sensitivityCase: Boolean(scenario.sensitivityCase) });
  const primaryResults = results.filter(item => !item.sensitivityCase);
  const fullTotal = results.reduce((sum, item) => sum + item.full.totalTokens, 0);
  const incrementalTotal = results.reduce((sum, item) => sum + item.incremental.totalTokens, 0);
  const primaryFullTotal = primaryResults.reduce((sum, item) => sum + item.full.totalTokens, 0);
  const primaryIncrementalTotal = primaryResults.reduce((sum, item) => sum + item.incremental.totalTokens, 0);
  const report = {
    measuredAt: new Date().toISOString(),
    tokenizer: { package: 'gpt-tokenizer', version: '4.1.2', encoding: 'o200k_base', referenceModel: 'gpt-4o', apiUsed: false },
    accounting: {
      counted: ['request text', 'full source model or actual compact query response', 'full JSON or delta JSON generated by the agent', 'local CLI invocations and text results including dry-run and post-edit query'],
      excluded: ['PNG pixels and bytes from token totals (PNG bytes are reported separately)', 'conversation/system prompt not represented in fixture', 'hidden tool-protocol tokens, image-token accounting and model-specific routing overhead', 'semantic review by a human or agent beyond the supplied request'],
      note: 'This is a reproducible text-token comparison under one OpenAI-compatible tokenizer, not a measurement of Codex billing, hidden conversation context, latency, quality, or every model.'
    },
    scenarios: results,
    aggregate: {
      fullTokens: fullTotal,
      incrementalTokens: incrementalTotal,
      savingsPercent: Number(((fullTotal - incrementalTotal) / fullTotal * 100).toFixed(2)),
      allCasesSave: results.every(item => item.tokenSavingsPercent > 0),
      atLeast50PercentInAllCases: results.every(item => item.tokenSavingsPercent >= 50),
      recommendedContexts: {
        count: primaryResults.length,
        fullTokens: primaryFullTotal,
        incrementalTokens: primaryIncrementalTotal,
        savingsPercent: Number(((primaryFullTotal - primaryIncrementalTotal) / primaryFullTotal * 100).toFixed(2)),
        allSave: primaryResults.every(item => item.tokenSavingsPercent > 0),
        allAtLeast50Percent: primaryResults.every(item => item.tokenSavingsPercent >= 50)
      },
      primaryFourContextTokens: { full: primaryFullTotal, incremental: primaryIncrementalTotal, savingsPercent: Number(((primaryFullTotal - primaryIncrementalTotal) / primaryFullTotal * 100).toFixed(2)) },
      diagnosticSensitivityCases: results.filter(item => item.sensitivityCase).map(item => ({ id: item.id, tokenSavingsPercent: item.tokenSavingsPercent, note: item.note }))
    }
  };
  const output = resolve('docs/benchmark-tokens.json');
  await writeFile(output, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
  console.log(JSON.stringify(report.aggregate, null, 2));
} finally { await rm(workspace, { recursive: true, force: true }); }
