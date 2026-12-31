import { readFile, open, unlink, realpath } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { basename, dirname, extname, isAbsolute, relative, resolve, sep, win32 } from 'node:path';
import { InputError } from './model.js';
import { resolveView, render } from './diagram.js';
import { modelElements } from './incremental.js';
import { withApprovedTechnologies, contextualMarkdown } from './modeling.js';

const fail = message => { throw new InputError(message); };
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
function object(value, path, fields) {
  if (!record(value)) fail(path + ': esperado objeto.');
  if (fields) for (const key of Object.keys(value)) {
    if (!fields.includes(key)) fail(path + '.' + key + ': campo desconhecido.');
  }
}
function text(value, path, optional = false, max = 1000) {
  if (optional && value === undefined) return;
  if (typeof value !== 'string' || !value.trim() || value.length > max || /[\x00-\x08\x0B-\x1F\x7F]/u.test(value)) {
    fail(path + ': informe texto válido de até ' + max + ' caracteres.');
  }
}
function array(value, path, min = 0, max = 1000) {
  if (!Array.isArray(value) || value.length < min || value.length > max) fail(path + ': esperado array de ' + min + ' a ' + max + ' itens.');
  return value;
}
function strings(value, path) {
  array(value, path).forEach((item, index) => text(item, path + '[' + index + ']'));
  if (new Set(value.map(item => item.trim())).size !== value.length) fail(path + ': valores repetidos.');
  return value;
}
function identifier(value, path) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/u.test(value)) fail(path + ': ID inválido para MyTools.');
}
function refs(value, path, known) {
  for (const id of strings(value, path)) if (!known.has(id)) fail(path + ': referência desconhecida "' + id + '".');
}
function acyclic(items, path) {
  const byId = new Map(items.map(item => [item.id, item]));
  const active = new Set(), done = new Set();
  function visit(id) {
    if (active.has(id)) fail(path + ': ciclo de dependências em "' + id + '".');
    if (done.has(id)) return;
    active.add(id);
    for (const next of byId.get(id).dependsOn) visit(next);
    active.delete(id);
    done.add(id);
  }
  for (const id of byId.keys()) visit(id);
}

export function validatePassage(passage) {
  object(passage, 'passagem');
  if (passage.version !== 1) fail('passagem.version: use 1.');
  object(passage.project, 'project');
  identifier(passage.project.id, 'project.id'); text(passage.project.name, 'project.name');
  text(passage.revision, 'revision');
  const fields = ['sources', 'requirements', 'useCases', 'architecture', 'workItems', 'uiFlows', 'openQuestions'];
  const sets = {}, all = new Set();
  for (const key of fields) {
    const items = passage[key];
    array(items, key, ['sources', 'requirements'].includes(key) ? 1 : 0);
    sets[key] = new Set();
    items.forEach((item, i) => {
      object(item, key + '[' + i + ']');
      identifier(item.id, key + '[' + i + '].id');
      if (all.has(item.id)) fail(key + ': ID duplicado "' + item.id + '".');
      all.add(item.id); sets[key].add(item.id);
    });
  }
  for (const item of passage.sources) {
    text(item.reference, item.id + '.reference');
    text(item.revision, item.id + '.revision', true);
  }
  for (const item of passage.requirements) {
    text(item.statement, item.id + '.statement');
    text(item.kind, item.id + '.kind', true);
    strings(item.acceptance, item.id + '.acceptance');
    refs(item.sourceIds, item.id + '.sourceIds', sets.sources);
    refs(item.dependsOn, item.id + '.dependsOn', sets.requirements);
  }
  for (const item of passage.useCases ?? []) {
    text(item.name, item.id + '.name');
    strings(item.steps, item.id + '.steps');
    refs(item.requirementIds, item.id + '.requirementIds', sets.requirements);
    if (item.sourceIds !== undefined) refs(item.sourceIds, item.id + '.sourceIds', sets.sources);
  }
  for (const item of passage.architecture ?? []) {
    text(item.statement, item.id + '.statement');
    text(item.kind, item.id + '.kind', true);
    refs(item.requirementIds, item.id + '.requirementIds', sets.requirements);
    refs(item.sourceIds, item.id + '.sourceIds', sets.sources);
  }
  for (const item of passage.workItems ?? []) {
    text(item.title, item.id + '.title');
    refs(item.requirementIds, item.id + '.requirementIds', sets.requirements);
    refs(item.dependsOn, item.id + '.dependsOn', sets.workItems);
    if (item.sourceIds !== undefined) refs(item.sourceIds, item.id + '.sourceIds', sets.sources);
  }
  for (const item of passage.uiFlows ?? []) {
    text(item.name, item.id + '.name');
    refs(item.useCaseIds, item.id + '.useCaseIds', sets.useCases);
    strings(item.steps, item.id + '.steps');
    if (item.sourceIds !== undefined) refs(item.sourceIds, item.id + '.sourceIds', sets.sources);
  }
  for (const item of passage.openQuestions ?? []) {
    text(item.question, item.id + '.question');
    refs(item.sourceIds, item.id + '.sourceIds', sets.sources);
  }
  acyclic(passage.requirements, 'requirements');
  acyclic(passage.workItems ?? [], 'workItems');
  return passage;
}

function safePath(value, path) {
  text(value, path);
  if (isAbsolute(value) || win32.isAbsolute(value) || value.includes(':') || [...value].some(char => char.charCodeAt(0) < 32) || value.replaceAll('\\', '/').split('/').some(part => !part || part === '.' || part === '..')) {
    fail(path + ': use caminho relativo à pasta do fluxo, sem ..');
  }
}
export function selectDiagramRoute(flow) {
  object(flow, 'fluxo');
  if (flow.version !== 1) fail('fluxo.version: use 1.');
  object(flow.project, 'project'); identifier(flow.project.id, 'project.id'); text(flow.project.name, 'project.name');
  object(flow.route, 'route');
  const route = flow.route, order = ['docs', 'diagrams', 'planning', 'prototype'];
  const allowed = { docs: 'create', diagrams: 'model', planning: 'organize', prototype: 'model' };
  if (!['single', 'sequence'].includes(route.mode)) fail('route.mode: use single ou sequence.');
  const stages = strings(route.stages, 'route.stages');
  if (!stages.length || (route.mode === 'single' && stages.length !== 1)) fail('route.stages: quantidade inválida para o modo.');
  let previous = -1;
  object(route.actions, 'route.actions');
  for (const stage of stages) {
    const index = order.indexOf(stage);
    if (index <= previous) fail('route.stages: etapa desconhecida ou fora da ordem.');
    previous = index;
    if (![allowed[stage], 'review'].includes(route.actions[stage])) fail('route.actions.' + stage + ': ação inválida.');
  }
  for (const key of Object.keys(route.actions)) if (!stages.includes(key)) fail('route.actions.' + key + ': etapa fora da rota.');
  if (route.entry !== stages[0] || route.action !== route.actions[route.entry]) fail('route.entry/action: devem corresponder à primeira etapa.');
  object(flow.request, 'request');
  const request = flow.request;
  safePath(request.scope, 'request.scope');
  strings(request.documents, 'request.documents');
  array(request.inputFiles, 'request.inputFiles').forEach((path, i) => safePath(path, 'request.inputFiles[' + i + ']'));
  if (request.handoff !== undefined) safePath(request.handoff, 'request.handoff');
  array(flow.stages, 'stages', stages.length, stages.length);
  flow.stages.forEach((stage, i) => {
    object(stage, 'stages[' + i + ']');
    if (stage.id !== stages[i] || !['pending', 'blocked', 'completed'].includes(stage.status)) fail('stages[' + i + ']: ID ou status inválido.');
    if (stage.status === 'blocked') text(stage.reason, stage.id + '.reason');
  });
  array(flow.events, 'events');
  if (!stages.includes('diagrams')) return { stage: 'diagrams', selected: false };
  return {
    stage: 'diagrams', selected: true, action: route.actions.diagrams,
    status: flow.stages.find(stage => stage.id === 'diagrams').status,
    scope: request.scope, inputFiles: request.inputFiles ?? [],
    ...(request.handoff === undefined ? {} : { handoff: request.handoff })
  };
}

function nativeId(id) {
  return /^[a-zA-Z][a-zA-Z0-9_-]{0,63}$/u.test(id) ? id : 'uc_' + hash(id).slice(0, 20);
}
function provenance(passage, useCaseIds = [], architectureIds = []) {
  const cases = (passage.useCases ?? []).filter(item => useCaseIds.includes(item.id));
  const architecture = (passage.architecture ?? []).filter(item => architectureIds.includes(item.id));
  const requirementIds = [...new Set([...cases, ...architecture].flatMap(item => item.requirementIds))];
  const requirements = passage.requirements.filter(item => requirementIds.includes(item.id));
  const sourceIds = [...new Set([...requirements, ...architecture, ...cases].flatMap(item => item.sourceIds ?? []))];
  return { useCaseIds, architectureIds, requirementIds, sourceIds };
}
function validateNative(model) {
  resolveView(model, { preferences: {}, overrides: {} });
  return model;
}

// The passage provides one free-text actor per use case. Reject obvious lists
// instead of guessing how to split roles. Explicit context handles those cases.
function actorsFromPassage(cases) {
  const actors = [], associations = [], actorCases = new Map(), spellings = new Map();
  for (const item of cases) {
    const value = item.actor;
    if (typeof value !== 'string' || !value.trim() || value.length > 100 ||
        /[\r\n,;|/+&\x00-\x1f\x7f]/u.test(value) || /\s(?:e|ou|and|or)\s/iu.test(value)) {
      fail(item.id + '.actor: informe um único ator explícito ou forneça --context.');
    }
    const name = value.normalize('NFC').trim().replace(/\s+/gu, ' ');
    const folded = name.toLocaleLowerCase('pt-BR');
    if (spellings.has(folded) && spellings.get(folded) !== name) {
      fail(item.id + '.actor: grafias ambíguas; padronize o ator ou forneça --context.');
    }
    spellings.set(folded, name);
    const id = 'actor_' + hash(name).slice(0, 20);
    if (!actorCases.has(id)) {
      actors.push({ id, name });
      actorCases.set(id, []);
    }
    actorCases.get(id).push(item.id);
    associations.push({ actorId: id, useCaseId: item.id });
  }
  return { actors, associations, actorCases };
}

/** Map only explicit facts. Additional topology or actor associations must be supplied by the author. */
export function mapPassage(passage, diagram, { caseId, context } = {}) {
  validatePassage(passage);
  if (!['activity', 'usecase', 'deployment'].includes(diagram)) fail('--diagram: use activity, usecase ou deployment.');
  if (diagram === 'deployment' && caseId !== undefined) fail('--case não se aplica a deployment.');
  const cases = passage.useCases ?? [];
  const selected = caseId === undefined ? cases : cases.filter(item => item.id === caseId);
  if (caseId !== undefined && !selected.length) fail('--case: caso de uso não encontrado.');
  let model, links = [], notes = [];
  if (diagram === 'activity') {
    if (context !== undefined) {
      object(context, 'contexto', ['reference', 'systems', 'lanes', 'groups', 'steps', 'startLane', 'endLane']);
      text(context.reference, 'contexto.reference');
    }
    if (selected.length !== 1) fail('activity exige um caso de uso; selecione um com --case.');
    const item = selected[0];
    if (!item.steps.length || item.steps.length > 78) fail(item.id + ': activity exige de 1 a 78 passos.');
    model = { version: 1, diagram, title: item.name,
      nodes: [{ id: 'start', type: 'initial' }, ...item.steps.map((name, i) => ({ id: 'step_' + (i + 1), type: 'action', name })), { id: 'end', type: 'final' }],
      flows: [] };
    const nodes = model.nodes;
    nodes.forEach((node, i) => {
      links.push({ nativeId: node.id, ...provenance(passage, [item.id]), ...(i > 0 && i < nodes.length - 1 ? { step: i } : {}) });
      if (i > 0) {
        const id = 'flow_' + i;
        model.flows.push({ id, from: nodes[i - 1].id, to: node.id });
        links.push({ nativeId: id, ...provenance(passage, [item.id]) });
      }
    });
    if (context) {
      for (const key of ['systems', 'lanes', 'groups']) if (context[key] !== undefined) model[key] = structuredClone(context[key]);
      if (context.startLane !== undefined) nodes[0].lane = context.startLane;
      if (context.endLane !== undefined) nodes.at(-1).lane = context.endLane;
      const used = new Set();
      for (const step of array(context.steps ?? [], 'contexto.steps', 0, item.steps.length)) {
        object(step, 'passo', ['step', 'system', 'icon', 'group', 'lane']);
        if (!Number.isInteger(step.step) || step.step < 1 || step.step > item.steps.length || used.has(step.step)) fail('passo.step: índice ausente ou duplicado.');
        used.add(step.step);
        for (const key of ['system', 'icon', 'group', 'lane']) if (step[key] !== undefined) nodes[step.step][key] = step[key];
      }
    }
    notes.push('Passos em sequência linear. Decisões e exceções exigem confirmação do autor.');
  } else if (diagram === 'usecase') {
    if (!selected.length) fail('usecase exige casos de uso na passagem.');
    let actorCases;
    if (context === undefined) {
      const inferred = actorsFromPassage(selected);
      actorCases = inferred.actorCases;
      context = { system: passage.project.name, actors: inferred.actors, associations: inferred.associations };
      array(context.actors, 'atores da passagem', 1, 20);
      array(context.associations, 'associações da passagem', 1, 160);
    } else {
      object(context, 'contexto', ['reference', 'system', 'actors', 'associations', 'relationships', 'systems', 'groups', 'caseLinks']);
      text(context.reference, 'contexto.reference'); text(context.system, 'contexto.system');
      array(context.actors, 'contexto.actors', 1, 20);
      array(context.associations, 'contexto.associations', 1, 160);
    }
    const ids = new Map(selected.map(item => [item.id, nativeId(item.id)]));
    model = { version: 1, diagram, title: passage.project.name, system: context.system,
      actors: structuredClone(context.actors),
      useCases: selected.map(item => ({ id: ids.get(item.id), name: item.name })),
      relationships: [] };
    for (const key of ['systems', 'groups']) if (context[key] !== undefined) model[key] = structuredClone(context[key]);
    const linked = new Set();
    for (const link of array(context.caseLinks ?? [], 'contexto.caseLinks')) {
      object(link, 'vínculo', ['useCaseId', 'system', 'group', 'icon']);
      if (!ids.has(link.useCaseId) || linked.has(link.useCaseId)) fail('vínculo.useCaseId: caso ausente ou duplicado.');
      linked.add(link.useCaseId);
      const target = model.useCases.find(item => item.id === ids.get(link.useCaseId));
      for (const key of ['system', 'group', 'icon']) if (link[key] !== undefined) target[key] = link[key];
    }
    for (const item of selected) links.push({ nativeId: ids.get(item.id), ...provenance(passage, [item.id]) });
    if (actorCases) for (const [id, caseIds] of actorCases) links.push({ nativeId: id, ...provenance(passage, caseIds) });
    for (const association of context.associations) {
      object(association, 'associação', ['actorId', 'useCaseId']);
      if (!ids.has(association.useCaseId)) fail('associação.useCaseId: caso ausente ou fora do recorte.');
      model.relationships.push({ from: association.actorId, to: ids.get(association.useCaseId), type: 'association' });
    }
    for (const rel of array(context.relationships ?? [], 'contexto.relationships')) {
      object(rel, 'relação', ['type', 'from', 'to', 'condition']);
      if (!['include', 'extend'].includes(rel.type) || !ids.has(rel.from) || !ids.has(rel.to)) fail('relação: informe include/extend entre casos selecionados.');
      model.relationships.push({ ...rel, from: ids.get(rel.from), to: ids.get(rel.to) });
    }
    notes.push(actorCases
      ? 'Limite pelo nome do projeto e associações pelo ator explícito de cada caso. Include/extend exigem contexto explícito.'
      : 'Limite, atores e relações foram fornecidos pelo autor em contexto externo.');
  } else {
    if (!(passage.architecture ?? []).length) fail('deployment exige fatos em architecture e topologia explícita em --context; não há arquitetura na passagem.');
    if (context === undefined) fail('deployment exige --context com topologia e vínculos explícitos.');
    object(context, 'contexto', ['reference', 'model', 'links']);
    text(context.reference, 'contexto.reference');
    object(context.model, 'contexto.model');
    if (context.model.diagram !== undefined && context.model.diagram !== 'deployment') fail('contexto.model: use deployment.');
    model = structuredClone(context.model);
    validateNative(model);
    const nativeIds = new Set(modelElements(model).map(item => item.id));
    const architectureIds = new Set(passage.architecture.map(item => item.id));
    const used = new Set();
    for (const link of array(context.links, 'contexto.links', 1)) {
      object(link, 'vínculo', ['elementId', 'architectureIds']);
      if (!nativeIds.has(link.elementId) || used.has(link.elementId)) fail('vínculo.elementId: elemento ausente ou duplicado.');
      used.add(link.elementId);
      refs(link.architectureIds, 'vínculo.architectureIds', architectureIds);
      if (!link.architectureIds.length) fail('vínculo.architectureIds: informe ao menos um fato.');
      links.push({ nativeId: link.elementId, ...provenance(passage, [], link.architectureIds) });
    }
    notes.push('Topologia fornecida pelo autor. Afirmações textuais não são convertidas automaticamente em nós ou relações.');
  }
  validateNative(model);
  const selectedSourceIds = new Set(links.flatMap(link => link.sourceIds));
  const questions = (passage.openQuestions ?? []).map(question => ({ id: question.id, question: question.question, sourceIds: question.sourceIds, sharesSourceWithSelection: question.sourceIds.some(id => selectedSourceIds.has(id)) }));
  const sourceIds = new Set([...selectedSourceIds, ...questions.flatMap(question => question.sourceIds)]);
  const trace = { version: 1, project: { id: passage.project.id, name: passage.project.name }, revision: passage.revision, diagram,
    ...(context?.reference ? { contextReference: context.reference } : {}),
    sources: passage.sources.filter(source => sourceIds.has(source.id)).map(source => ({ id: source.id, reference: source.reference, ...(source.revision === undefined ? {} : { revision: source.revision }) })),
    elements: links,
    openQuestions: questions,
    notes };
  return { model, trace };
}

export function createReview(model, modelBytes, findings, modelName) {
  object(model, 'modelo');
  let structuralValidation, nativeIds;
  try {
    validateNative(model);
    structuralValidation = { status: 'valid' };
    nativeIds = new Set(modelElements(model).map(item => item.id));
  } catch (error) {
    if (!(error instanceof InputError)) throw error;
    structuralValidation = { status: 'invalid', message: error.message };
    const keys = ['systems', 'lanes', 'nodes', 'instances', 'externals', 'people', 'actors', 'useCases', 'flows', 'relationships', 'groups'];
    nativeIds = new Set(keys.flatMap(key => Array.isArray(model[key]) ? model[key].filter(record).map(item => item.id).filter(id => typeof id === 'string') : []));
  }
  object(findings, 'achados', ['version', 'sourceRevision', 'findings']);
  if (findings.version !== 1) fail('achados.version: use 1.');
  text(findings.sourceRevision, 'sourceRevision', true);
  const used = new Set();
  const results = array(findings.findings, 'findings', 1).map((finding, i) => {
    const path = 'findings[' + i + ']';
    object(finding, path, ['id', 'finding', 'location', 'elementIds', 'evidence', 'impact', 'suggestion']);
    for (const key of ['id', 'finding', 'location', 'impact', 'suggestion']) text(finding[key], path + '.' + key);
    if (used.has(finding.id)) fail(path + ': ID de achado duplicado.');
    used.add(finding.id);
    refs(finding.elementIds, path + '.elementIds', nativeIds);
    array(finding.evidence, path + '.evidence').forEach((evidence, j) => {
      const p = path + '.evidence[' + j + ']';
      object(evidence, p, ['reference', 'revision', 'detail']);
      text(evidence.reference, p + '.reference');
      text(evidence.revision, p + '.revision', true);
      text(evidence.detail, p + '.detail', true);
    });
    return { ...finding, evidenceStatus: finding.evidence.length ? 'provided-by-author' : 'pending' };
  });
  return { version: 1, artifact: { name: basename(modelName), sha256: hash(modelBytes),
    ...(findings.sourceRevision ? { sourceRevision: findings.sourceRevision } : {}) },
    structuralValidation,
    validation: 'IDs informados conferidos no modelo. Conteúdo e evidências exigem conferência do autor.',
    findings: results };
}

async function readJson(path, label) {
  const bytes = await readFile(path);
  if (bytes.length > 1024 * 1024) fail(label + ': arquivo excede 1 MiB.');
  try { return { bytes, value: JSON.parse(bytes.toString('utf8')) }; }
  catch { fail(label + ': JSON inválido; use UTF-8 sem BOM.'); }
}
const jsonBytes = value => Buffer.from(JSON.stringify(value, null, 2) + '\n', 'utf8');
async function resultFile(path, outputs, validation, rootPath) {
  const target = resolve(path);
  if (extname(target).toLowerCase() !== '.json') fail('--result deve terminar em .json.');
  const root = await realpath(rootPath ? resolve(rootPath) : dirname(target));
  async function within(file) {
    const actual = resolve(await realpath(dirname(file)), basename(file));
    const local = relative(root, actual).split(sep).join('/');
    if (!local || local === '..' || local.startsWith('../') || isAbsolute(local) || local.includes(':')) {
      fail('Resultado e saídas devem estar dentro da pasta do projeto.');
    }
    return local;
  }
  await within(target);
  const mapped = [];
  for (const [kind, file] of outputs) mapped.push({ kind, path: await within(file) });
  return [target, jsonBytes({ stage: 'diagrams', outputs: mapped, validation })];
}
async function writeNew(files) {
  const created = [];
  try {
    for (const [path, bytes] of files) {
      let handle;
      try { handle = await open(path, 'wx'); }
      catch (error) {
        if (error.code === 'EEXIST') fail('Saída já existe: ' + path + '. Escolha um caminho novo.');
        throw error;
      }
      created.push(path);
      try { await handle.writeFile(bytes); } finally { await handle.close(); }
    }
  } catch (error) {
    for (const path of created) await unlink(path).catch(() => {});
    throw error;
  }
}
function parse(args, allowed, switches = []) {
  const options = {}, positional = [];
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg.startsWith('-')) {
      if (!allowed.includes(arg) || options[arg] !== undefined) fail('Opção desconhecida ou repetida: ' + arg + '.');
      if (switches.includes(arg)) { options[arg] = true; continue; }
      const value = args[++i];
      if (!value || value.startsWith('-')) fail(arg + ': informe um valor.');
      options[arg] = value;
    } else positional.push(arg);
  }
  if (positional.length !== 1) fail('Informe exatamente um arquivo de entrada.');
  return { input: resolve(positional[0]), options };
}
export async function handoffCommand(args) {
  const [command, ...rest] = args;
  if (command === 'route') {
    const { input } = parse(rest, []);
    console.log(JSON.stringify(selectDiagramRoute((await readJson(input, 'fluxo')).value), null, 2));
    return;
  }
  if (command === 'map') {
    const { input, options } = parse(rest, ['--diagram', '--case', '--context', '--document-context', '--result', '--root', '--omit-trace', '--image', '--no-markdown', '-o'], ['--omit-trace', '--no-markdown']);
    if (!options['--diagram'] || !options['-o']) fail('handoff map exige --diagram e -o modelo.json.');
    if ((options['--root'] || options['--omit-trace']) && !options['--result']) fail('--root e --omit-trace exigem --result.');
    const output = resolve(options['-o']);
    if (extname(output).toLowerCase() !== '.json') fail('A saída do modelo deve terminar em .json.');
    const passage = await readJson(input, 'passagem');
    const context = options['--context'] ? await readJson(resolve(options['--context']), 'contexto') : undefined;
    const documentContext = options['--document-context'] ? await readJson(resolve(options['--document-context']), 'contexto documental') : undefined;
    const mapped = mapPassage(passage.value, options['--diagram'], { caseId: options['--case'], context: context?.value });
    const { trace } = mapped, model = withApprovedTechnologies(mapped.model, documentContext?.value);
    const modelBytes = jsonBytes(model);
    trace.passageSha256 = hash(passage.bytes);
    trace.nativeSha256 = hash(modelBytes);
    if (context) trace.contextSha256 = hash(context.bytes);
    if (documentContext) trace.documentContextSha256 = hash(documentContext.bytes);
    const { png, warnings } = await render(model, { preferences: {}, overrides: {} });
    const stem = output.slice(0, -extname(output).length), image = options['--image'] ? resolve(options['--image']) : stem + '.png', tracePath = stem + '.trace.json';
    if (extname(image).toLowerCase() !== '.png') fail('--image deve terminar em .png.');
    const imageReference = relative(dirname(tracePath), image).split(sep).join('/');
    if (isAbsolute(imageReference) || win32.isAbsolute(imageReference)) fail('O PNG e o rastreio devem estar na mesma unidade.');
    const markdown = stem + '.md';
    trace.title = model.title;
    trace.image = { path: imageReference, sha256: hash(png) };
    let documentBytes;
    if (!options['--no-markdown']) {
      documentBytes = Buffer.from(contextualMarkdown(model, { context: documentContext?.value, trace, passage: passage.value }), 'utf8');
      trace.contextDocument = { path: basename(markdown), sha256: hash(documentBytes) };
    }
    const files = [[output, modelBytes], [image, png], [tracePath, jsonBytes(trace)]];
    if (documentBytes) files.push([markdown, documentBytes]);
    if (options['--result']) {
      const outputs = [['diagram-source', output], ['diagram-image', image]];
      if (!options['--omit-trace']) outputs.push(['diagram-trace', tracePath]);
      files.push(await resultFile(options['--result'], outputs,
        'Modelo validado pela CLI e PNG gerado localmente. Fatos, evidências e leitura visual exigem revisão do autor.', options['--root']));
    }
    await writeNew(files);
    for (const warning of [...trace.notes, ...warnings]) console.error('Aviso: ' + warning);
    console.log(JSON.stringify({ source: output, image, trace: tracePath, ...(documentBytes ? { markdown } : {}) }, null, 2));
    return;
  }
  if (command === 'review') {
    const { input, options } = parse(rest, ['--findings', '--result', '--root', '-o']);
    if (!options['--findings'] || !options['-o']) fail('handoff review exige --findings achados.json e -o revisao.json.');
    if (options['--root'] && !options['--result']) fail('--root exige --result.');
    const output = resolve(options['-o']);
    if (extname(output).toLowerCase() !== '.json') fail('A saída da revisão deve terminar em .json.');
    const source = await readJson(input, 'modelo');
    const findings = await readJson(resolve(options['--findings']), 'achados');
    const review = createReview(source.value, source.bytes, findings.value, input);
    const files = [[output, jsonBytes(review)]];
    if (options['--result']) files.push(await resultFile(options['--result'], [['review', output]],
      'Validação estrutural do modelo: ' + review.structuralValidation.status + '. IDs conferidos; evidências fornecidas pelo autor.', options['--root']));
    await writeNew(files);
    console.log('Revisão: ' + output);
    return;
  }
  fail('handoff: use route, map ou review. Consulte --help.');
}
