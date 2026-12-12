import { InputError } from './model.js';
import { groupKinds } from './groups.js';

export const purposes = Object.freeze({
  objectives: { name: 'Mostrar objetivos aos stakeholders', recommended: ['business-process', 'capability'] },
  'modular-structure': { name: 'Explicar responsabilidades de um monólito modular', recommended: ['module'] },
  flow: { name: 'Explicar fluxo e decisões', recommended: ['business-process', 'stage'] },
  deployment: { name: 'Mostrar onde o sistema executa', recommended: ['none'] }
});
export const groupingStrategies = Object.freeze({
  ...groupKinds, custom: 'Personalizado', none: 'Sem grupos lógicos adicionais (preserva hospedagem e raias)'
});
// Add a groupable collection here when a new notation joins the shared dispatcher.
export const groupableCollections = Object.freeze({ deployment: 'instances', activity: 'nodes', usecase: 'useCases' });
const fail = message => { throw new InputError(message); };

export function validatePreferences(value, path = 'view') {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(`${path}: esperado objeto.`);
  for (const key of Object.keys(value)) if (!['purpose', 'grouping'].includes(key)) fail(`${path}.${key}: campo desconhecido.`);
  if (value.purpose !== undefined && (typeof value.purpose !== 'string' || !Object.hasOwn(purposes, value.purpose))) fail(`${path}.purpose: use ${Object.keys(purposes).join(', ')}.`);
  if (value.grouping !== undefined && (typeof value.grouping !== 'string' || !Object.hasOwn(groupingStrategies, value.grouping))) fail(`${path}.grouping: use ${Object.keys(groupingStrategies).join(', ')}.`);
  return value;
}

export function groupingChoices(purpose) {
  validatePreferences(purpose === undefined ? {} : { purpose });
  const recommended = purposes[purpose]?.recommended ?? [];
  return Object.entries(groupingStrategies).map(([id, name]) => ({ id, name, recommended: recommended.includes(id) }))
    .sort((a, b) => Number(b.recommended) - Number(a.recommended));
}

function plainModel(model) {
  const { view, groupingOptions, ...content } = model;
  return structuredClone(content);
}
function withoutGroups(model, collection) {
  delete model.groups;
  for (const item of model[collection] ?? []) delete item.group;
  return model;
}
function materialize(model, collection, option) {
  const content = withoutGroups(plainModel(model), collection);
  content.groups = structuredClone(option.groups);
  for (const item of content[collection] ?? []) if (Object.hasOwn(option.members, item.id)) item.group = option.members[item.id];
  return content;
}

/** Shared semantic configuration; no filesystem, inferred memberships or renderer dependencies. */
export function prepareView(model, { preferences = {}, overrides = {} } = {}) {
  validatePreferences(preferences, 'config'); validatePreferences(overrides, 'opções');
  if (!model || typeof model !== 'object' || Array.isArray(model)) return { model, alternatives: [], warnings: [], selection: {} };
  if (model.view !== undefined) validatePreferences(model.view);
  const local = model.view ?? {};
  const notation = model.diagram ?? 'deployment';
  const collection = groupableCollections[notation];
  const purpose = overrides.purpose ?? local.purpose ?? preferences.purpose;
  const explicitGrouping = overrides.grouping ?? (overrides.purpose !== undefined ? undefined : local.grouping);
  // A changed purpose selects its own recommendation instead of retaining a lower-level strategy.
  const inheritedGrouping = overrides.purpose !== undefined || local.purpose !== undefined ? undefined : preferences.grouping;
  let grouping = explicitGrouping ?? inheritedGrouping;
  const recommendations = purposes[purpose]?.recommended ?? [];
  const warnings = [], alternatives = [];
  const options = model.groupingOptions;
  if (options !== undefined) {
    if (!collection) fail('groupingOptions: notação sem coleção de agrupamento registrada.');
    if (!options || typeof options !== 'object' || Array.isArray(options) || !Object.keys(options).length) fail('groupingOptions: esperado objeto não vazio com alternativas.');
    if (model.groups !== undefined || (model[collection] ?? []).some(item => item.group !== undefined)) fail('groupingOptions: não combine alternativas com groups/group fixos.');
    const itemIds = new Set((model[collection] ?? []).map(item => item.id));
    for (const [kind, option] of Object.entries(options)) {
      if (!Object.hasOwn(groupingStrategies, kind) || kind === 'none') fail(`groupingOptions.${kind}: estratégia inválida; none não exige alternativa.`);
      if (!option || typeof option !== 'object' || Array.isArray(option) || Object.keys(option).some(key => !['groups', 'members'].includes(key))) fail(`groupingOptions.${kind}: use groups e members.`);
      if (!Array.isArray(option.groups) || !option.groups.length || option.groups.some(group => !group || group.kind !== kind)) fail(`groupingOptions.${kind}.groups: declare grupos não vazios do mesmo tipo.`);
      if (!option.members || typeof option.members !== 'object' || Array.isArray(option.members)) fail(`groupingOptions.${kind}.members: esperado mapa de ID de elemento para ID de grupo.`);
      for (const [id, group] of Object.entries(option.members)) if (!itemIds.has(id) || typeof group !== 'string') fail(`groupingOptions.${kind}.members.${id}: elemento ausente ou grupo inválido.`);
      alternatives.push(materialize(model, collection, option));
    }
    grouping ??= recommendations.find(kind => kind === 'none' || Object.hasOwn(options, kind));
    if (grouping === undefined) fail('view.grouping: escolha uma alternativa disponível ou none; use options para consultar recomendações.');
    if (grouping !== 'none' && !Object.hasOwn(options, grouping)) fail(`Agrupamento "${grouping}" indisponível no modelo. Disponíveis: ${Object.keys(options).join(', ')}, none. Declare a alternativa ou escolha outra.`);
  }
  let content = plainModel(model);
  if (options === undefined && grouping === undefined && purpose !== undefined) {
    const fixed = content.groups ?? [];
    if (recommendations.includes('none')) grouping = 'none';
    else {
      grouping = recommendations.find(kind => fixed.length && fixed.every(group => group.kind === kind));
      if (grouping === undefined) warnings.push(`Finalidade "${purpose}" não tem agrupamento recomendado compatível com os grupos fixos deste modelo; os agrupamentos existentes foram preservados.`);
    }
  }
  if (grouping === 'none' && collection) content = withoutGroups(content, collection);
  else if (options !== undefined) content = materialize(model, collection, options[grouping]);
  else if (grouping !== undefined) {
    const fixed = content.groups ?? [];
    const matches = fixed.length && fixed.every(group => group.kind === grouping);
    if (!matches && explicitGrouping !== undefined) fail(`Agrupamento "${grouping}" não declarado: forneça groupingOptions com os grupos e membros, ou escolha none.`);
    if (!matches) {
      warnings.push(`Preferência global "${grouping}" não aplicada: o modelo não declara essa alternativa. Agrupamentos existentes preservados.`);
      grouping = undefined;
    }
  }
  return { model: content, alternatives, warnings, selection: { purpose, grouping, recommended: recommendations, choices: groupingChoices(purpose) } };
}
