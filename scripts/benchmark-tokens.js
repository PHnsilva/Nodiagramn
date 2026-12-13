import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, mkdir, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, relative, resolve } from 'node:path';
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
const compactJson = value => JSON.stringify(value);
const size = value => Buffer.byteLength(value, 'utf8');
const count = value => countTokens(value);
const total = items => items.reduce((sum, value) => sum + count(value), 0);
const request = 'Atualize somente a parte indicada, preserve os demais fatos e relações do modelo e gere novamente o PNG. A confirmação semântica da alteração foi fornecida pelo responsável do sistema.';
const shellCommand = value => `node .\\bin\\nodiagranm.js ${value}`;
const normalize = (value, workspace) => value.split(workspace).join('<workspace>').split(relative(process.cwd(), workspace)).join('<workspace>');
function normalizeAssignedRelationshipIds(model, expected) {
  for (const collection of ['relationships', 'flows']) {
    const actualEdges = model[collection] ?? [], expectedEdges = expected[collection] ?? [];
    assert.equal(actualEdges.length, expectedEdges.length, `${collection}: número de relações divergente.`);
    for (let index = 0; index < actualEdges.length; index++) {
      // Query gives a stable ID to a legacy edge when it is edited; compare its content, not that migration.
      if (!Object.hasOwn(expectedEdges[index], 'id')) delete actualEdges[index].id;
    }
  }
  return model;
}

const scenarios = [
  {
    id: 'tecnologia-hospedada', file: 'examples/tecnologias.json', target: 'mobile',
    operation: () => ({ op: 'update', collection: 'instances', id: 'mobile', set: { responsibility: 'Entrega a jornada móvel e sincroniza pedidos com o portal.', status: 'proposto' } }),
    mutate: model => { const item = model.instances.find(value => value.id === 'mobile'); item.responsibility = 'Entrega a jornada móvel e sincroniza pedidos com o portal.'; item.status = 'proposto'; },
    request: 'Atualize a responsabilidade do app móvel para refletir a sincronização de pedidos e marque o status como proposto.',
    label: 'C4 de implantação: responsabilidade e status de componente'
  },
  {
    id: 'modulo-processo', file: 'examples/implantacao-agrupada.json', target: 'lending',
    operation: model => ({ op: 'update', collection: 'groups', id: model.groups[0].id, set: { status: 'proposto' } }),
    mutate: model => { model.groups[0].status = 'proposto'; },
    request: 'Marque o agrupamento Empréstimo como proposto, mantendo seus componentes e relações.',
    label: 'C4 de implantação: status de agrupamento módulo/processo'
  },
  {
    id: 'atividade-decisao', file: 'examples/atividades.json', target: 'decide', related: true,
    targetEdge: { collection: 'flows', where: { from: 'decide', guard: 'recusado' } },
    operation: (_model, edgeId) => ({ op: 'update', collection: 'flows', id: edgeId, set: { guard: 'recusado por política' } }),
    mutate: model => { model.flows.find(value => value.from === 'decide' && value.guard === 'recusado').guard = 'recusado por política'; },
    request: 'Atualize o rótulo do ramo de recusa para “recusado por política”.',
    label: 'UML de atividades: condição de uma transição'
  },
  {
    id: 'ator-caso-de-uso', file: 'examples/casos-de-uso.json', target: 'requester',
    operation: () => ({ op: 'update', collection: 'actors', id: 'requester', set: { name: 'Solicitante autenticado' } }),
    mutate: model => { model.actors.find(value => value.id === 'requester').name = 'Solicitante autenticado'; },
    request: 'Atualize o nome do ator Solicitante para Solicitante autenticado.',
    label: 'UML de casos de uso: nome de ator'
  },
  {
    id: 'implantacao-adicionar-worker', file: 'examples/tecnologias.json', target: 'queue', related: true,
    operation: model => [
      { op: 'add', collection: 'instances', value: { id: 'worker_confirmations', parent: model.instances.find(item => item.id === 'queue').parent, kind: 'container', name: 'Worker de confirmações', responsibility: 'Consome reservas e envia confirmações.', technology: 'Node.js' } },
      { op: 'add', collection: 'relationships', value: { id: 'edge_queue_worker', from: 'queue', to: 'worker_confirmations', label: 'Entrega reserva', technology: 'AMQP' } }
    ],
    mutate: model => {
      model.instances.push({ id: 'worker_confirmations', parent: model.instances.find(item => item.id === 'queue').parent, kind: 'container', name: 'Worker de confirmações', responsibility: 'Consome reservas e envia confirmações.', technology: 'Node.js' });
      model.relationships.push({ id: 'edge_queue_worker', from: 'queue', to: 'worker_confirmations', label: 'Entrega reserva', technology: 'AMQP' });
    },
    request: 'Adicione um worker Node.js que consome a fila Reservas para enviar confirmações, com uma relação AMQP explícita.',
    label: 'C4 de implantação: adicionar consumidor de fila'
  },
  {
    id: 'implantacao-remover-mobile', file: 'examples/tecnologias.json', target: 'mobile',
    operation: () => ({ op: 'remove', collection: 'instances', id: 'mobile', cascade: true }),
    mutate: model => { model.instances = model.instances.filter(item => item.id !== 'mobile'); model.relationships = model.relationships.filter(edge => edge.from !== 'mobile' && edge.to !== 'mobile'); },
    request: 'Retire o app móvel; o portal web passa a ser o único canal, removendo as relações do app.',
    label: 'C4 de implantação: remover componente e relações'
  },
  {
    id: 'atividade-adicionar-validacao', file: 'examples/atividades.json', target: 'request', related: true,
    targetEdge: { collection: 'flows', where: { from: 'request', to: 'analyse' } },
    operation: (_model, edgeId) => [
      { op: 'remove', collection: 'flows', id: edgeId },
      { op: 'add', collection: 'nodes', value: { id: 'validate_context', type: 'action', name: 'Validar contexto', lane: 'review', system: 'portal' } },
      { op: 'add', collection: 'flows', value: { id: 'edge_request_validate', from: 'request', to: 'validate_context' } },
      { op: 'add', collection: 'flows', value: { id: 'edge_validate_analyse', from: 'validate_context', to: 'analyse' } }
    ],
    mutate: model => {
      model.flows = model.flows.filter(edge => !(edge.from === 'request' && edge.to === 'analyse'));
      model.nodes.push({ id: 'validate_context', type: 'action', name: 'Validar contexto', lane: 'review', system: 'portal' });
      model.flows.push({ id: 'edge_request_validate', from: 'request', to: 'validate_context' }, { id: 'edge_validate_analyse', from: 'validate_context', to: 'analyse' });
    },
    request: 'Insira a etapa Validar contexto, no sistema Portal, entre Solicitar acesso e Analisar solicitação.',
    label: 'UML de atividades: inserir ação e transições'
  },
  {
    id: 'atividade-remover-recusa', file: 'examples/atividades.json', target: 'refuse', related: true,
    operation: () => [
      { op: 'remove', collection: 'nodes', id: 'refuse', cascade: true },
      { op: 'add', collection: 'flows', value: { id: 'edge_decide_merge_refusal', from: 'decide', to: 'merge', guard: 'recusado' } }
    ],
    mutate: model => {
      model.nodes = model.nodes.filter(node => node.id !== 'refuse');
      model.flows = model.flows.filter(edge => edge.from !== 'refuse' && edge.to !== 'refuse');
      model.flows.push({ id: 'edge_decide_merge_refusal', from: 'decide', to: 'merge', guard: 'recusado' });
    },
    request: 'Remova a ação Comunicar recusa; o ramo recusado segue diretamente da decisão à junção.',
    label: 'UML de atividades: remover ação e redirecionar ramo'
  },
  {
    id: 'casos-uso-adicionar-auditoria', file: 'examples/casos-de-uso.json', target: 'reviewer', related: true,
    operation: () => [
      { op: 'add', collection: 'useCases', value: { id: 'consult_audit', name: 'Consultar histórico de auditoria', system: 'auditService' } },
      { op: 'add', collection: 'relationships', value: { id: 'edge_reviewer_audit', type: 'association', from: 'reviewer', to: 'consult_audit' } }
    ],
    mutate: model => {
      model.useCases.push({ id: 'consult_audit', name: 'Consultar histórico de auditoria', system: 'auditService' });
      model.relationships.push({ id: 'edge_reviewer_audit', type: 'association', from: 'reviewer', to: 'consult_audit' });
    },
    request: 'Acrescente ao Revisor o caso de uso Consultar histórico de auditoria, no sistema de auditoria.',
    label: 'UML de casos de uso: adicionar caso e associação'
  },
  {
    id: 'casos-uso-remover-justificativa', file: 'examples/casos-de-uso.json', target: 'justify',
    operation: () => ({ op: 'remove', collection: 'useCases', id: 'justify', cascade: true }),
    mutate: model => { model.useCases = model.useCases.filter(item => item.id !== 'justify'); model.relationships = model.relationships.filter(edge => edge.from !== 'justify' && edge.to !== 'justify'); },
    request: 'Remova o caso de uso opcional Informar justificativa e sua relação de extensão.',
    label: 'UML de casos de uso: remover caso e relação'
  }
];

async function measure(scenario, root) {
  const dir = join(root, scenario.id); await mkdir(dir, { recursive: true });
  const original = JSON.parse(await readFile(resolve(scenario.file), 'utf8'));
  const updated = structuredClone(original); scenario.mutate(updated);
  const sourcePath = join(dir, 'modelo.json'), fullPath = join(dir, 'modelo-completo.json'), deltaPath = join(dir, 'alteracao.json');
  const pngPath = join(dir, 'modelo.png');
  await writeFile(sourcePath, utf8(original)); await writeFile(fullPath, utf8(updated));

  // Tracking is one-time setup for a new diagram, not an operation repeated on every edit.
  const trackCall = shellCommand('track <modelo> --no-config');
  const trackReply = normalize(run('track', sourcePath, '--no-config').stdout, root);
  const queryFlag = scenario.related ? ['--related'] : [];
  const queryCall = shellCommand(`query <modelo> --id ${scenario.target}${scenario.related ? ' --related' : ''} --json`);
  const queryReply = normalize(run('query', sourcePath, '--id', scenario.target, ...queryFlag, '--json').stdout, root);
  const query = JSON.parse(queryReply);
  if (!query.tracked || !query.baseRevision) throw new Error(`${scenario.id}: consulta não retornou revisão atual.`);
  let edgeId;
  if (scenario.targetEdge) {
    const edge = query.elements.find(item => item.collection === scenario.targetEdge.collection && Object.entries(scenario.targetEdge.where).every(([key, value]) => item[key] === value));
    if (!edge) throw new Error(`${scenario.id}: a consulta não retornou o fluxo de decisão solicitado.`);
    edgeId = edge.id;
  }
  const planned = scenario.operation(original, edgeId), operations = Array.isArray(planned) ? planned : [planned];
  const delta = { baseRevision: query.baseRevision, operations };
  const deltaText = compactJson(delta); await writeFile(deltaPath, utf8(delta));
  const dryCall = shellCommand('apply <modelo> --delta <delta.json> --dry-run --json');
  const preview = normalize(run('apply', sourcePath, '--delta', deltaPath, '--dry-run', '--json').stdout, root);
  const applyCall = shellCommand('apply <modelo> --delta <delta.json> --apply --json');
  const applied = normalize(run('apply', sourcePath, '--delta', deltaPath, '--apply', '--json').stdout, root);

  const checkCall = shellCommand('<modelo-completo.json> --check --no-config');
  const checked = run(fullPath, '--check', '--no-config').stdout;
  const fullPngPath = join(dir, 'modelo-completo.png');
  const renderCall = shellCommand('<modelo-completo.json> -o <modelo-completo.png> --no-config');
  const rendered = normalize(run(fullPath, '-o', fullPngPath, '--no-config').stdout, root);
  const appliedModel = normalizeAssignedRelationshipIds(JSON.parse(await readFile(sourcePath, 'utf8')), updated);
  assert.deepEqual(appliedModel, updated, `${scenario.id}: modelo incremental difere do modelo completo.`);
  assert.deepEqual(await readFile(pngPath), await readFile(fullPngPath), `${scenario.id}: PNG incremental difere do PNG completo.`);

  const task = scenario.request ?? request;
  const fullInput = [task, utf8(original)];
  // Give the full-rewrite baseline the benefit of compact JSON, not pretty-print whitespace.
  const fullOutput = [compactJson(updated)];
  const fullCalls = [checkCall, renderCall];
  const fullToolResults = [checked, rendered];
  const incrementalInput = [task, queryReply, preview, applied];
  const incrementalOutput = [deltaText];
  const incrementalCalls = [queryCall, dryCall, applyCall];
  const setup = { toolCallTokens: count(trackCall), toolResultTokens: count(trackReply) };
  setup.totalTokens = setup.toolCallTokens + setup.toolResultTokens;
  const full = {
    inputTokens: total(fullInput), generatedTokens: total(fullOutput), toolCallTokens: total(fullCalls), toolResultTokens: total(fullToolResults),
    totalTokens: total([...fullInput, ...fullOutput, ...fullCalls, ...fullToolResults]),
    inputBytes: fullInput.reduce((sum, item) => sum + size(item), 0), outputBytes: size(fullOutput[0]),
    sourceJsonBytes: size(utf8(original)), generatedModelJsonBytes: size(fullOutput[0]), sourceJsonTokens: count(utf8(original)), generatedModelJsonTokens: count(fullOutput[0])
  };
  const incremental = {
    inputTokens: total(incrementalInput), generatedTokens: total(incrementalOutput), toolCallTokens: total(incrementalCalls),
    toolResultTokens: total([queryReply, preview, applied]),
    totalTokens: total([...incrementalInput, ...incrementalOutput, ...incrementalCalls]),
    bootstrapTokens: setup.totalTokens,
    coldStartTotalTokens: total([...incrementalInput, ...incrementalOutput, ...incrementalCalls]) + setup.totalTokens,
    inputBytes: incrementalInput.reduce((sum, item) => sum + size(item), 0), outputBytes: size(incrementalOutput[0]),
    firstQueryJsonBytes: size(queryReply), deltaJsonBytes: size(incrementalOutput[0]),
    firstQueryTokens: count(queryReply), deltaJsonTokens: count(incrementalOutput[0]), previewTextBytes: size(preview), previewTextTokens: count(preview)
  };
  full.outputPngBytes = (await stat(join(dir, 'modelo-completo.png'))).size;
  incremental.outputPngBytes = (await stat(pngPath)).size;
  const savings = (full.totalTokens - incremental.totalTokens) / full.totalTokens * 100;
  const coldSavings = (full.totalTokens - incremental.coldStartTotalTokens) / full.totalTokens * 100;
  return { id: scenario.id, scenario: scenario.label, full, incremental, tokenSavingsPercent: Number(savings.toFixed(2)), coldStartTokenSavingsPercent: Number(coldSavings.toFixed(2)), note: savings > 0 ? 'delta menor neste caso' : 'delta não economiza tokens neste caso' };
}

const workspace = await mkdtemp(join(tmpdir(), 'nodiagranm-token-benchmark-'));
try {
  const results = [];
  for (const scenario of scenarios) results.push(await measure(scenario, workspace));
  const fullTotal = results.reduce((sum, item) => sum + item.full.totalTokens, 0);
  const incrementalTotal = results.reduce((sum, item) => sum + item.incremental.totalTokens, 0);
  const bootstrapTotal = results.reduce((sum, item) => sum + item.incremental.bootstrapTokens, 0);
  const coldStartIncremental = results.reduce((sum, item) => sum + item.incremental.coldStartTotalTokens, 0);
  for (const item of results) {
    assert.ok(item.tokenSavingsPercent >= 50, `${item.id}: edição aquecida abaixo da economia mínima de 50% (${item.tokenSavingsPercent}%).`);
    assert.ok(item.coldStartTokenSavingsPercent >= 50, `${item.id}: primeira edição abaixo da economia mínima de 50% (${item.coldStartTokenSavingsPercent}%).`);
  }
  const report = {
    measuredAt: new Date().toISOString(),
    tokenizer: { package: 'gpt-tokenizer', version: '4.1.2', encoding: 'o200k_base', referenceModel: 'gpt-4o', apiUsed: false },
    accounting: {
      counted: ['request text', 'full source model or actual compact query response', 'full JSON or delta JSON generated by the agent', 'local CLI invocations and text results including dry-run and apply'],
      excluded: ['PNG pixels and bytes from token totals (PNG bytes are reported separately)', 'one-time track setup from the warm-edit total (reported separately)', 'conversation/system prompt not represented in fixture', 'hidden tool-protocol tokens, image-token accounting and model-specific routing overhead', 'semantic review beyond the supplied request'],
      note: 'Reproducible text-token comparison for the ten listed edits using one OpenAI-compatible tokenizer. It is not Codex billing or a claim about untested edits, hidden context, latency, quality or every model.'
    },
    scenarios: results,
    aggregate: {
      fullTokens: fullTotal,
      incrementalTokens: incrementalTotal,
      savingsPercent: Number(((fullTotal - incrementalTotal) / fullTotal * 100).toFixed(2)),
      allCasesSave: results.every(item => item.tokenSavingsPercent > 0),
      allWarmAtLeast50Percent: results.every(item => item.tokenSavingsPercent >= 50),
      allAtLeast50Percent: results.every(item => item.coldStartTokenSavingsPercent >= 50),
      testedEdits: {
        count: results.length,
        fullTokens: fullTotal,
        warmIncrementalTokens: incrementalTotal,
        warmSavingsPercent: Number(((fullTotal - incrementalTotal) / fullTotal * 100).toFixed(2)),
        oneTimeBootstrapTokens: bootstrapTotal,
        coldStartIncrementalTokens: coldStartIncremental,
        coldStartSavingsPercent: Number(((fullTotal - coldStartIncremental) / fullTotal * 100).toFixed(2)),
        allSave: results.every(item => item.tokenSavingsPercent > 0),
        allWarmAtLeast50Percent: results.every(item => item.tokenSavingsPercent >= 50),
        allAtLeast50Percent: results.every(item => item.coldStartTokenSavingsPercent >= 50)
      }
    }
  };
  const output = resolve('docs/benchmark-tokens.json');
  await writeFile(output, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
  console.log(JSON.stringify(report.aggregate, null, 2));
} finally { await rm(workspace, { recursive: true, force: true }); }
