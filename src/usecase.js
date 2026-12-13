import { common, object, text, list, id, fail } from './uml-model.js';
import { validateIcon } from './uml-style.js';
import { validateSystems, validateSystemReference } from './uml-systems.js';
import { validateGroups, validateMembership } from './groups.js';

export function validateUseCase(model) {
  common(model, ['system', 'actors', 'useCases', 'relationships', 'systems', 'groups']);
  if (model.diagram !== 'usecase') fail('diagram: use usecase.');
  if (model.direction !== undefined && model.direction !== 'vertical') fail('direction: casos de uso usam vertical; omita o campo ou use vertical.');
  text(model.system, 'system', true, 100);
  list(model.actors, 'actors', 1, 20);
  list(model.useCases, 'useCases', 1, 60);
  list(model.relationships, 'relationships', 1, 160);
  const ids = new Set(), actors = new Set(), cases = new Set();
  const systems = validateSystems(model.systems, ids);
  for (const [key, set] of [['actors', actors], ['useCases', cases]]) model[key].forEach((item, i) => {
    const path = `${key}[${i}]`;
    object(item, path, key === 'useCases' ? ['id', 'name', 'icon', 'system', 'group'] : ['id', 'name']);
    id(item.id, `${path}.id`, ids); text(item.name, `${path}.name`, true, 100); set.add(item.id);
    if (key === 'useCases') validateIcon(item.icon, `${path}.icon`);
    if (key === 'useCases') validateSystemReference(item, path, systems);
  });
  const groups = validateGroups(model.groups, new Set(ids), fail);
  validateMembership(model.useCases, groups, fail);
  for (const key of groups.keys()) ids.add(key);
  const keys = new Set();
  model.relationships.forEach((rel, i) => {
    const path = `relationships[${i}]`;
    object(rel, path, ['id', 'from', 'to', 'type', 'condition']);
    if (rel.id !== undefined) id(rel.id, `${path}.id`, ids);
    if (!['association', 'include', 'extend'].includes(rel.type)) fail(`${path}.type: use association, include ou extend.`);
    for (const key of ['from', 'to']) if (!ids.has(rel[key])) fail(`${path}.${key}: referência ausente ou inválida.`);
    if (rel.from === rel.to) fail(`${path}: origem e destino devem ser diferentes.`);
    if (rel.type === 'association') {
      if (!(actors.has(rel.from) && cases.has(rel.to) || cases.has(rel.from) && actors.has(rel.to))) fail(`${path}: association exige ator e caso de uso.`);
    } else if (!cases.has(rel.from) || !cases.has(rel.to)) fail(`${path}: ${rel.type} exige dois casos de uso.`);
    text(rel.condition, `${path}.condition`, false, 100);
    if (rel.condition !== undefined && rel.type !== 'extend') fail(`${path}.condition: permitido somente em extend.`);
    if (rel.condition?.includes('[') || rel.condition?.includes(']')) fail(`${path}.condition: informe a condição sem colchetes.`);
    const pair = rel.type === 'association' ? [rel.from, rel.to].sort() : [rel.from, rel.to];
    const signature = JSON.stringify([rel.type, ...pair]);
    if (keys.has(signature)) fail(`${path}: relação duplicada.`);
    keys.add(signature);
  });
  // Included behavior cannot recursively include itself, even through other cases.
  const visiting = new Set(), done = new Set();
  const visit = key => {
    if (visiting.has(key)) fail(`${key}: ciclo em include.`);
    if (done.has(key)) return;
    visiting.add(key);
    for (const rel of model.relationships) if (rel.type === 'include' && rel.from === key) visit(rel.to);
    visiting.delete(key); done.add(key);
  };
  for (const key of cases) visit(key);
  for (const key of [...actors, ...cases]) if (!model.relationships.some(r => r.from === key || r.to === key)) fail(`${key}: elemento sem relação.`);
  return model;
}
