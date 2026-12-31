import { createHash } from 'node:crypto';
import { InputError } from './model.js';
import { resolveView } from './diagram.js';
import { modelElements } from './incremental.js';
import { roles } from './catalog.js';
import { iconNames } from './uml-style.js';
import { groupKinds, groupLabel } from './groups.js';
import { purposes, groupingChoices } from './purpose.js';
import { getTechnologyCard, searchTechnologyCards, catalogCards } from './technology-catalog.js';

const fail = message => { throw new InputError(message); };
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const fields = (value, path, allowed) => {
  if (!record(value)) fail(path + ': esperado objeto.');
  for (const key of Object.keys(value)) if (!allowed.includes(key)) fail(path + '.' + key + ': campo desconhecido.');
};
const list = (value, path, max = 200) => {
  if (!Array.isArray(value) || value.length > max) fail(path + ': esperado array de até ' + max + ' itens.');
  return value;
};
const text = (value, path, max = 500) => {
  if (typeof value !== 'string' || !value.trim() || value.length > max || /[\x00-\x08\x0b-\x1f\x7f]/u.test(value))
    fail(path + ': esperado texto de 1 a ' + max + ' caracteres.');
  return value;
};
const identifier = (value, path) => {
  if (typeof value !== 'string' || !/^[a-zA-Z][a-zA-Z0-9_-]{0,63}$/u.test(value)) fail(path + ': ID inválido.');
  return value;
};
const idsOf = (items, path) => {
  const ids = new Set();
  for (const item of list(items, path)) {
    if (!record(item)) fail(path + ': esperado objeto.');
    const id = identifier(item.id, path + '.id');
    if (ids.has(id)) fail(path + ': ID duplicado ' + id + '.');
    ids.add(id);
  }
  return ids;
};
const refs = (values, known, path) => {
  const seen = new Set();
  for (const value of list(values ?? [], path)) {
    if (!known.has(value) || seen.has(value)) fail(path + ': referência ausente ou duplicada ' + String(value) + '.');
    seen.add(value);
  }
  return seen;
};
export const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const catalogVersion = () => digest(JSON.stringify(catalogCards()));
const deploymentRoles = Object.keys(roles).filter(key => key !== 'user');
const shapes = {
  deployment: [
    { type: 'node', name: 'Nó de implantação', collection: 'nodes', technologyRole: '*' },
    { type: 'system', name: 'Sistema', collection: 'instances', technologyRole: '*' },
    { type: 'container', name: 'Contêiner', collection: 'instances', technologyRole: '*' },
    { type: 'external', name: 'Dependência externa', collection: 'externals', technologyRole: '*' },
    { type: 'person', name: 'Pessoa', collection: 'people' },
    ...deploymentRoles.map(role => ({ type: role, name: roles[role], collection: role === 'hosting' ? 'nodes ou instances' : 'instances', technologyRole: role }))
  ],
  activity: [
    ...['initial', 'final', 'action', 'decision', 'merge', 'fork', 'join'].map(type => ({ type, collection: 'nodes', ...(type === 'action' ? { icons: iconNames } : {}) })),
    { type: 'lane', name: 'Raia', collection: 'lanes' }, { type: 'system', name: 'Sistema responsável', collection: 'systems', technologyRole: '*' }
  ],
  usecase: [
    { type: 'actor', name: 'Ator', collection: 'actors' }, { type: 'usecase', name: 'Caso de uso', collection: 'useCases', icons: iconNames },
    { type: 'system', name: 'Sistema responsável', collection: 'systems', technologyRole: '*' }
  ]
};
export function modelingOptions(diagram, { type, query = '', limit = 8 } = {}) {
  if (!Object.hasOwn(shapes, diagram)) fail('diagram: use deployment, activity ou usecase.');
  const selected = type === undefined ? shapes[diagram] : shapes[diagram].filter(shape => shape.type === type);
  if (!selected.length) fail('type: tipo não disponível nesta notação.');
  const technologyRole = type === undefined ? undefined : selected[0].technologyRole;
  const technologies = technologyRole ? searchTechnologyCards({ role: technologyRole === '*' ? undefined : technologyRole, query, limit }) : [];
  if (!technologyRole && (query || limit !== 8)) fail('query e limit exigem um tipo com tecnologia.');
  return { diagram, ...(type ? { type } : {}), shapes: structuredClone(selected),
    relations: diagram === 'activity' ? ['flow'] : diagram === 'usecase' ? ['association', 'include', 'extend'] : ['relationship'],
    grouping: { kinds: { ...groupKinds, custom: 'Personalizado' }, purposes, choices: groupingChoices() },
    technologies, catalogVersion: catalogVersion() };
}

/** Convert explicit user selections into the existing native contract. */
export function createModel(draft) {
  fields(draft, 'rascunho', ['version', 'diagram', 'title', 'environment', 'system', 'summary', 'direction', 'presentation', 'view', 'groupingOptions', 'groups', 'elements', 'relationships']);
  const diagram = draft.diagram;
  if (!Object.hasOwn(shapes, diagram)) fail('diagram: use deployment, activity ou usecase.');
  const { elements, relationships, ...model } = structuredClone(draft);
  list(elements, 'elements', 100); list(relationships, 'relationships', 160);
  const collections = diagram === 'deployment' ? ['nodes', 'instances', 'externals', 'people'] :
    diagram === 'activity' ? ['systems', 'lanes', 'nodes'] : ['systems', 'actors', 'useCases'];
  for (const name of collections) model[name] = [];
  for (const [index, element] of elements.entries()) {
    if (!record(element)) fail('elements[' + index + ']: esperado objeto.');
    const { type, technologyId, ...item } = element;
    const shape = shapes[diagram].find(entry => entry.type === type);
    if (!shape) fail('elements[' + index + '].type: tipo desconhecido para ' + diagram + '.');
    let collection = shape.collection;
    if (diagram === 'deployment') {
      if (type === 'system' || type === 'container') {
        if (item.kind !== undefined && item.kind !== type) fail('elements[' + index + ']: kind diverge do tipo.');
        item.kind = type;
      }
      if (deploymentRoles.includes(type)) {
        collection = type === 'hosting' && item.kind === undefined ? 'nodes' : 'instances';
        if (item.role !== undefined && item.role !== type) fail('elements[' + index + ']: role diverge do tipo.');
        item.role = type;
      }
    } else if (diagram === 'activity' && collection === 'nodes') item.type = type;
    if (technologyId !== undefined) {
      if (!shape.technologyRole && !(diagram === 'deployment' && ['node', 'system', 'container', 'external'].includes(type)))
        fail('elements[' + index + ']: selecione tecnologia no sistema responsável ou no componente.');
      const card = getTechnologyCard(technologyId);
      if (shape.technologyRole && shape.technologyRole !== '*' && card.diagramRole && card.diagramRole !== shape.technologyRole)
        fail('elements[' + index + ']: tecnologia incompatível com ' + type + '.');
      if (diagram === 'deployment') {
        if (item.technology !== undefined || item.icons !== undefined) fail('elements[' + index + ']: technologyId substitui technology e icons; escolha uma opção.');
        item.technology = card.name;
        if (card.iconKey) item.icons = [card.iconKey];
      } else {
        if (item.icon !== undefined || item.mark !== undefined) fail('elements[' + index + ']: technologyId substitui icon e mark.');
        if (card.iconKey) item.icon = card.iconKey;
      }
    }
    model[collection].push(item);
  }
  if (diagram === 'activity') model.flows = structuredClone(relationships);
  else model.relationships = structuredClone(relationships);
  resolveView(model, { preferences: {}, overrides: {} });
  return model;
}

function validateContext(context, model) {
  fields(context, 'contexto', ['version', 'project', 'revision', 'sources', 'annotations', 'decisions']);
  if (context.version !== 1) fail('contexto.version: use 1.');
  if (context.project !== undefined) {
    fields(context.project, 'project', ['id', 'name']);
    identifier(context.project.id, 'project.id'); text(context.project.name, 'project.name', 100);
  }
  if (context.revision !== undefined) text(context.revision, 'revision', 100);
  const sources = context.sources ?? [], sourceIds = idsOf(sources, 'sources');
  for (const source of sources) {
    fields(source, 'source', ['id', 'reference', 'revision']);
    text(source.reference, 'source.reference');
    if (source.revision !== undefined) text(source.revision, 'source.revision', 100);
  }
  const elements = new Map(modelElements(model).map(entry => [entry.id, entry]));
  const decisions = context.decisions ?? [], decisionIds = idsOf(decisions, 'decisions');
  const approved = new Map();
  for (const decision of decisions) {
    fields(decision, 'decision', ['id', 'status', 'statement', 'rationale', 'technologyId', 'alternatives', 'elementIds', 'sourceIds']);
    if (!['approved', 'proposed', 'superseded'].includes(decision.status)) fail('decision.status: use approved, proposed ou superseded.');
    text(decision.statement, 'decision.statement'); text(decision.rationale, 'decision.rationale');
    refs(decision.sourceIds, sourceIds, 'decision.sourceIds');
    const targets = refs(decision.elementIds, new Set(elements.keys()), 'decision.elementIds');
    if (decision.technologyId !== undefined) getTechnologyCard(decision.technologyId);
    const alternatives = new Set();
    for (const alternative of list(decision.alternatives ?? [], 'decision.alternatives', 20)) {
      getTechnologyCard(alternative);
      if (alternatives.has(alternative) || alternative === decision.technologyId) fail('decision.alternatives: tecnologia repetida.');
      alternatives.add(alternative);
    }
    if (decision.status === 'approved' && decision.technologyId && (!targets.size || !(decision.sourceIds ?? []).length))
      fail('Decisão tecnológica aprovada exige elementos e fontes explícitos.');
    if (decision.status === 'approved' && decision.technologyId) for (const target of targets) {
      if (approved.has(target) && approved.get(target) !== decision.technologyId) fail(target + ': decisões aprovadas conflitantes.');
      approved.set(target, decision.technologyId);
    }
  }
  const seen = new Set();
  for (const note of list(context.annotations ?? [], 'annotations')) {
    fields(note, 'annotation', ['elementId', 'module', 'responsibility', 'technologyIds', 'sourceIds', 'decisionIds', 'implementation']);
    if (!elements.has(note.elementId) || seen.has(note.elementId)) fail('annotation.elementId: elemento ausente ou duplicado.');
    seen.add(note.elementId);
    for (const key of ['module', 'responsibility']) if (note[key] !== undefined) text(note[key], 'annotation.' + key);
    const technologies = new Set();
    for (const id of list(note.technologyIds ?? [], 'annotation.technologyIds', 20)) {
      getTechnologyCard(id);
      if (technologies.has(id)) fail('annotation.technologyIds: tecnologia repetida.');
      technologies.add(id);
    }
    refs(note.sourceIds, sourceIds, 'annotation.sourceIds'); refs(note.decisionIds, decisionIds, 'annotation.decisionIds');
    for (const decisionId of note.decisionIds ?? []) {
      const decision = decisions.find(item => item.id === decisionId);
      if (decision.elementIds?.length && !decision.elementIds.includes(note.elementId)) fail(note.elementId + ': decisão vinculada a outro elemento.');
    }
    if (note.implementation !== undefined && !['planned', 'implemented', 'pending', 'unknown'].includes(note.implementation))
      fail('annotation.implementation: use planned, implemented, pending ou unknown.');
    const selected = approved.get(note.elementId);
    if (selected && technologies.size && !technologies.has(selected)) fail(note.elementId + ': tecnologia diverge da decisão aprovada.');
  }
  return { sources, decisions, elements, approved };
}

/** Preserve explicit catalog selections in a reusable document context. */
export function contextForDraft(draft, supplied) {
  if (!record(draft)) fail('rascunho: esperado objeto.');
  if (supplied !== undefined && !record(supplied)) fail('contexto: esperado objeto.');
  const selected = list(draft.elements, 'elements', 100).filter(element => {
    if (!record(element)) fail('elements: esperado objeto.');
    return element.technologyId !== undefined;
  });
  if (!supplied && !selected.length) return undefined;
  const context = structuredClone(supplied ?? { version: 1 });
  if (context.annotations === undefined) context.annotations = [];
  for (const annotation of list(context.annotations, 'annotations')) if (!record(annotation)) fail('annotation: esperado objeto.');
  for (const element of selected) {
    let annotation = context.annotations.find(note => note.elementId === element.id);
    if (!annotation) { annotation = { elementId: element.id }; context.annotations.push(annotation); }
    if (annotation.technologyIds?.length && !annotation.technologyIds.includes(element.technologyId))
      fail(element.id + ': tecnologia do rascunho diverge do contexto.');
    if (!annotation.technologyIds?.includes(element.technologyId))
      annotation.technologyIds = [...(annotation.technologyIds ?? []), element.technologyId];
  }
  return context;
}

/** Apply explicitly bound approved choices to a copy. Conflicts are errors. */
export function withApprovedTechnologies(input, context) {
  const model = structuredClone(input);
  if (context === undefined) return model;
  const { elements, approved } = validateContext(context, model);
  for (const [id, technologyId] of approved) {
    const entry = elements.get(id), item = entry.item, card = getTechnologyCard(technologyId);
    if (model.diagram === 'activity' || model.diagram === 'usecase') {
      if (entry.collection !== 'systems') fail(id + ': associe a decisão tecnológica ao sistema responsável.');
      if (item.mark || item.icon && item.icon !== card.iconKey) fail(id + ': ícone diverge da decisão aprovada.');
      if (card.iconKey) item.icon = card.iconKey;
    } else {
      if (!['nodes', 'instances', 'externals'].includes(entry.collection)) fail(id + ': decisão deve apontar para um componente.');
      if (item.role && item.role !== 'user' && card.diagramRole && item.role !== card.diagramRole) fail(id + ': papel diverge da tecnologia aprovada.');
      if (item.technology && item.technology.toLowerCase() !== card.name.toLowerCase()) fail(id + ': tecnologia diverge da decisão aprovada.');
      item.technology = card.name;
      if (card.iconKey && !(item.icons ?? []).includes(card.iconKey)) item.icons = [...(item.icons ?? []), card.iconKey];
    }
  }
  resolveView(model, { preferences: {}, overrides: {} });
  return model;
}

const md = value => String(value ?? '').replace(/[\r\n]+/gu, ' ').replace(/[\\\x60*_{}\[\]<>|]/gu, '\\$&');
const label = item => item.name ?? item.type ?? item.id;
const notationNames = { deployment: 'Implantação C4', activity: 'Atividades UML', usecase: 'Casos de uso UML' };
const collectionNames = { nodes: 'nó', instances: 'componente', externals: 'dependência externa', people: 'pessoa', systems: 'sistema', actors: 'ator', useCases: 'caso de uso' };
const implementationNames = { planned: 'planejado', implemented: 'implementado', pending: 'pendente', unknown: 'não informado' };
const decisionNames = { approved: 'aprovada', proposed: 'proposta', superseded: 'substituída' };
const section = (lines, title, entries) => {
  lines.push('## ' + title, '');
  if (!entries.length) lines.push('Não informado.', '');
  else { lines.push(...entries.map(entry => '- ' + entry), ''); }
};

/** Stable documentation derived from the native model and explicitly supplied evidence. */
export function contextualMarkdown(model, { context, trace, passage } = {}) {
  resolveView(model, { preferences: {}, overrides: {} });
  const metadata = context === undefined ? { sources: [], decisions: [] } : validateContext(context, model);
  const entries = modelElements(model), notes = new Map((context?.annotations ?? []).map(note => [note.elementId, note]));
  const byId = new Map(entries.map(e => [e.id, e.item]));
  const name = id => md(label(byId.get(id) ?? { id }));
  const lines = ['# ' + md(model.title), '', 'Notação · ' + md(notationNames[model.diagram ?? 'deployment']), 'Catálogo · ' + catalogVersion(), ''];
  const project = context?.project ?? trace?.project, revision = context?.revision ?? trace?.revision;
  if (project) lines.push('Projeto · ' + md(project.name) + ' (' + md(project.id) + ')', '');
  if (revision) lines.push('Revisão da referência · ' + md(revision), '');
  if (model.environment) lines.push('Ambiente · ' + md(model.environment), '');
  if (model.system && typeof model.system === 'string') lines.push('Sistema · ' + md(model.system), '');
  if (model.summary) lines.push(md(model.summary), '');
  section(lines, 'Grupos e módulos', entries.filter(e => ['groups', 'lanes'].includes(e.collection)).map(({ id, item }) =>
    md(id) + ' · ' + md(item.name) + (item.kind ? ' · ' + md(groupLabel(item)) : '') + (item.description ? ' · ' + md(item.description) : '')));
  const edgeCollection = model.diagram === 'activity' ? 'flows' : 'relationships';
  const components = entries.filter(e => !['groups', 'lanes', edgeCollection].includes(e.collection));
  section(lines, 'Elementos e responsabilidades', components.map(({ id, item, collection }) => {
    const note = notes.get(id), link = trace?.elements?.find(e => e.nativeId === id);
    const detail = [collectionNames[collection] ?? collection, item.responsibility ?? item.description,
      note?.responsibility !== (item.responsibility ?? item.description) ? note?.responsibility : undefined, item.technology, item.group ? 'grupo ' + item.group : undefined, item.parent ? 'nó ' + item.parent : undefined,
      item.system ? 'sistema ' + item.system : undefined, item.lane ? 'raia ' + item.lane : undefined,
      item.status ? 'estado: ' + item.status : undefined, note?.module, note?.implementation ? 'implementação: ' + implementationNames[note.implementation] : undefined,
      ...(note?.technologyIds ?? []).map(t => getTechnologyCard(t).name),
      ...(note?.sourceIds ?? []).map(s => 'fonte ' + s), ...(note?.decisionIds ?? []).map(d => 'decisão ' + d),
      ...(link?.architectureIds ?? []).map(a => 'arquitetura ' + a), ...(link?.requirementIds ?? []).map(r => 'requisito ' + r)
    ].filter(Boolean).map(md);
    return md(id) + ' · ' + md(label(item)) + (detail.length ? ' · ' + [...new Set(detail)].join(' · ') : '');
  }));
  section(lines, 'Relações', entries.filter(e => e.collection === edgeCollection).map(({ id, item: edge }) => md(id) + ' · ' + name(edge.from) + ' → ' + name(edge.to) +
    ' · ' + md([edge.type, edge.label, edge.guard, edge.condition, edge.technology].filter(Boolean).join(' · ') || 'sem rótulo')));
  section(lines, 'Decisões e alternativas', metadata.decisions.map(d => md(d.id) + ' · ' + md(decisionNames[d.status]) + ' · ' + md(d.statement) +
    ' · ' + md(d.rationale) + (d.technologyId ? ' · ' + md(getTechnologyCard(d.technologyId).name) : '') +
    (d.alternatives?.length ? ' · alternativas: ' + d.alternatives.map(id => md(getTechnologyCard(id).name)).join(', ') : '') +
    (d.sourceIds?.length ? ' · fontes: ' + d.sourceIds.map(md).join(', ') : '')));
  const selected = new Set((trace?.elements ?? []).flatMap(e => [...(e.architectureIds ?? []), ...(e.requirementIds ?? []), ...(e.useCaseIds ?? [])]));
  const facts = passage ? [...(passage.architecture ?? []), ...(passage.requirements ?? []), ...(passage.useCases ?? [])]
    .filter(item => selected.has(item.id)).map(item => md(item.id) + ' · ' + md(item.statement ?? item.name)) : [];
  section(lines, 'Fatos da passagem', facts);
  const sources = new Map();
  for (const source of [...(trace?.sources ?? []), ...metadata.sources]) {
    const previous = sources.get(source.id);
    if (previous && (previous.reference !== source.reference || previous.revision && source.revision && previous.revision !== source.revision))
      fail('Fonte ' + source.id + ': referência ou revisão conflitante.');
    sources.set(source.id, { ...previous, ...source });
  }
  section(lines, 'Fontes', [...sources.values()].map(s => md(s.id) + ' · ' + md(s.reference) + (s.revision ? ' · ' + md(s.revision) : '')));
  section(lines, 'Pendências da passagem', (trace?.openQuestions ?? []).filter(q => q.sharesSourceWithSelection)
    .map(q => md(q.id) + ' · ' + md(q.question)));
  lines.push('A validação estrutural não comprova fatos, aprovação ou evidências.', '');
  return lines.join('\n');
}
