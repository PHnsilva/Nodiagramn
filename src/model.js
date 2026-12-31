import { technologyIcons } from './catalog.js';
import { validateGroups, validateMembership } from './groups.js';
export class InputError extends Error {}

const statuses = ['publicado', 'pendente', 'proposto'];
const fail = message => { throw new InputError(message); };
const object = (value, path, allowed) => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(`${path}: esperado objeto.`);
  for (const key of Object.keys(value)) if (!allowed.includes(key)) fail(`${path}.${key}: campo desconhecido.`);
};
function text(value, path, required = true, max = 200) {
  if (value === undefined && !required) return;
  if (typeof value !== 'string' || !value.trim() || value.length > max || /[\x00-\x08\x0B-\x1F\x7F]/u.test(value)) {
    fail(`${path}: esperado texto de 1 a ${max} caracteres, sem controles.`);
  }
}
function list(value, path, min, max) {
  if (!Array.isArray(value) || value.length < min || value.length > max) fail(`${path}: esperado array com ${min} a ${max} itens.`);
}
function status(item, path) {
  if (item.status !== undefined && !statuses.includes(item.status)) fail(`${path}.status: use ${statuses.join(', ')}.`);
}

/** Validate content only. Business facts and evidence remain the author's responsibility. */
export function validate(model) {
  object(model, 'entrada', ['version', 'title', 'environment', 'nodes', 'instances', 'externals', 'relationships', 'direction', 'summary', 'people', 'groups']);
  if (model.version !== 1) fail('version: use 1.');
  text(model.title, 'title', true, 100);
  text(model.environment, 'environment', true, 80);
  text(model.summary, 'summary', false, 300);
  if (model.direction !== undefined && !['horizontal', 'vertical', 'auto'].includes(model.direction)) fail('direction: use horizontal, vertical ou auto.');
  list(model.people === undefined ? [] : model.people, 'people', 0, 20);
  list(model.nodes, 'nodes', 1, 40);
  list(model.instances, 'instances', 1, 80);
  list(model.externals === undefined ? [] : model.externals, 'externals', 0, 40);
  list(model.relationships, 'relationships', 0, 160);
  const ids = new Map();
  for (const [category, items] of [['nodes', model.nodes], ['instances', model.instances], ['externals', model.externals ?? []], ['people', model.people ?? []]]) {
    items.forEach((item, i) => {
      const path = `${category}[${i}]`;
      const common = ['id', 'name', 'technology', 'status', 'role', 'icons'];
      const allowed = category === 'nodes' ? [...common, 'parent', 'description'] : [...common, 'responsibility', 'details', ...(category === 'instances' ? ['parent', 'kind', 'group'] : [])];
      object(item, path, allowed);
      if (typeof item.id !== 'string' || !/^[a-zA-Z][a-zA-Z0-9_-]{0,63}$/u.test(item.id)) fail(`${path}.id: use letra inicial, letras, números, _ ou - (até 64).`);
      if (ids.has(item.id)) fail(`${path}.id: ID duplicado "${item.id}".`);
      ids.set(item.id, { item, category });
      text(item.name, `${path}.name`, true, 80);
      text(item.technology, `${path}.technology`, false, 80);
      status(item, path);
      const allowedRoles = category === 'people' ? ['user'] : category === 'nodes' ? ['hosting'] : ['web', 'mobile', 'queue', 'database', 'cache', 'storage', 'hosting', 'data-grid', 'filesystem', 'network', 'security', 'event-stream', 'pubsub', 'block-storage'];
      if (item.role !== undefined && !allowedRoles.includes(item.role)) fail(`${path}.role: use ${allowedRoles.join(', ')}.`);
      if (item.icons !== undefined) {
        list(item.icons, `${path}.icons`, 0, 4);
        for (const key of item.icons) if (typeof key !== 'string' || !Object.hasOwn(technologyIcons, key)) fail(`${path}.icons: ícone desconhecido; consulte "nodiagranm catalog icons search <termo>".`);
        if (new Set(item.icons).size !== item.icons.length) fail(`${path}.icons: ícone duplicado.`);
      }
      if (category === 'nodes') {
        text(item.description, `${path}.description`, false, 200);
        text(item.parent, `${path}.parent`, false, 64);
      } else {
        text(item.responsibility, `${path}.responsibility`, true, 240);
        text(item.details, `${path}.details`, false, 360);
        if (category === 'instances') {
          text(item.parent, `${path}.parent`, true, 64);
          if (!['system', 'container'].includes(item.kind)) fail(`${path}.kind: use system ou container.`);
        }
      }
    });
  }
  if (ids.size > 80) fail('entrada: limite de 80 elementos; divida o diagrama por escopo.');
  const groups = validateGroups(model.groups, new Set(ids.keys()), fail);
  validateMembership(model.instances, groups, fail);
  for (const { item, category } of ids.values()) {
    if (item.parent !== undefined && ids.get(item.parent)?.category !== 'nodes') fail(`${item.id}.parent: nó de implantação "${item.parent}" ausente ou inválido.`);
    if (category === 'nodes') {
      const seen = new Set([item.id]);
      let parent = item.parent;
      while (parent !== undefined) {
        if (seen.has(parent)) fail(`${item.id}.parent: ciclo no aninhamento.`);
        seen.add(parent);
        parent = ids.get(parent)?.item.parent;
        if (seen.size > 12) fail(`${item.id}.parent: limite de 12 níveis de aninhamento.`);
      }
    }
  }
  const uniqueIds = new Set([...ids.keys(), ...groups.keys()]);
  const relations = new Set();
  model.relationships.forEach((rel, i) => {
    const path = `relationships[${i}]`;
    object(rel, path, ['id', 'from', 'to', 'label', 'technology', 'status']);
    if (rel.id !== undefined) {
      if (typeof rel.id !== 'string' || !/^[a-zA-Z][a-zA-Z0-9_-]{0,63}$/u.test(rel.id)) fail(`${path}.id: ID inválido.`);
      if (uniqueIds.has(rel.id)) fail(`${path}.id: ID duplicado "${rel.id}".`);
      uniqueIds.add(rel.id);
    }
    for (const key of ['from', 'to']) {
      text(rel[key], `${path}.${key}`, true, 64);
      if (!ids.has(rel[key])) fail(`${path}.${key}: referência "${rel[key]}" ausente.`);
      if (ids.get(rel[key]).category === 'nodes') fail(`${path}.${key}: relacione instâncias ou dependências externas, não grupos.`);
    }
    if (rel.from === rel.to) fail(`${path}: origem e destino devem ser diferentes.`);
    text(rel.label, `${path}.label`, true, 100);
    text(rel.technology, `${path}.technology`, false, 60);
    status(rel, path);
    const key = JSON.stringify([rel.from, rel.to, rel.label]);
    if (relations.has(key)) fail(`${path}: relação duplicada.`);
    relations.add(key);
  });
  return model;
}
