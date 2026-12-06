export const groupKinds = Object.freeze({
  'business-process': 'Processo de negócio', 'runtime-process': 'Processo em execução',
  module: 'Módulo', capability: 'Capacidade', layer: 'Camada', system: 'Sistema', stage: 'Etapa'
});
export const groupLabel = group => group.kind === 'custom' ? group.label : groupKinds[group.kind];
export function validateGroups(value, occupied, fail) {
  if (value === undefined) return new Map();
  if (!Array.isArray(value) || value.length > 12) fail('groups: esperado array com 0 a 12 itens.');
  const result = new Map();
  const validText = (text, max) => typeof text === 'string' && Boolean(text.trim()) && text.length <= max && !/[\x00-\x08\x0B-\x1F\x7F]/u.test(text);
  value.forEach((group, i) => {
    const path = `groups[${i}]`;
    if (!group || typeof group !== 'object' || Array.isArray(group)) fail(`${path}: esperado objeto.`);
    for (const key of Object.keys(group)) if (!['id', 'name', 'kind', 'label', 'description', 'status'].includes(key)) fail(`${path}.${key}: campo desconhecido.`);
    if (typeof group.id !== 'string' || !/^[a-zA-Z][a-zA-Z0-9_-]{0,63}$/u.test(group.id)) fail(`${path}.id: ID inválido.`);
    if (occupied.has(group.id)) fail(`${path}.id: ID duplicado "${group.id}".`);
    occupied.add(group.id);
    if (!validText(group.name, 80)) fail(`${path}.name: esperado texto de 1 a 80 caracteres.`);
    if (!Object.hasOwn(groupKinds, group.kind) && group.kind !== 'custom') fail(`${path}.kind: tipo de agrupamento desconhecido.`);
    if (group.kind === 'custom' ? !validText(group.label, 40) : group.label !== undefined) fail(`${path}.label: obrigatório somente em custom, até 40 caracteres.`);
    if (group.description !== undefined && !validText(group.description, 120)) fail(`${path}.description: esperado texto de 1 a 120 caracteres.`);
    if (group.status !== undefined && !['publicado', 'pendente', 'proposto'].includes(group.status)) fail(`${path}.status: use publicado, pendente ou proposto.`);
    result.set(group.id, group);
  });
  return result;
}
export function validateMembership(items, groups, fail) {
  for (const item of items) if (item.group !== undefined && !groups.has(item.group)) fail(`${item.id}.group: agrupamento ausente ou inválido.`);
  for (const group of groups.values()) if (!items.some(item => item.group === group.id)) fail(`${group.id}: agrupamento vazio.`);
}
