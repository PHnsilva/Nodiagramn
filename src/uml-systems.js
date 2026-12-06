import { technologyIcons } from './catalog.js';
import { object, text, list, id, fail } from './uml-model.js';

export const systemIcons = Object.freeze({ ...technologyIcons, entra: { name: 'Microsoft Entra ID', file: 'entra.svg' } });
export function validateSystems(value, ids) {
  if (value === undefined) return new Map();
  list(value, 'systems', 0, 20);
  const systems = new Map();
  value.forEach((system, i) => {
    const path = `systems[${i}]`;
    object(system, path, ['id', 'name', 'icon', 'mark', 'external']);
    id(system.id, `${path}.id`, ids); text(system.name, `${path}.name`, true, 80);
    if (system.icon !== undefined && (typeof system.icon !== 'string' || !Object.hasOwn(systemIcons, system.icon))) fail(`${path}.icon: tecnologia fora do catálogo local.`);
    if (system.mark !== undefined && (typeof system.mark !== 'string' || !/^[A-Z0-9]{1,3}$/u.test(system.mark))) fail(`${path}.mark: use de 1 a 3 letras maiúsculas ou números.`);
    if (system.icon !== undefined && system.mark !== undefined) fail(`${path}: escolha icon ou mark.`);
    if (system.external !== undefined && typeof system.external !== 'boolean') fail(`${path}.external: use true ou false.`);
    if (system.icon === 'entra' && !/Microsoft Entra ID/iu.test(system.name)) fail(`${path}.name: identifique Microsoft Entra ID junto ao logo.`);
    systems.set(system.id, system);
  });
  return systems;
}
export function validateSystemReference(item, path, systems) {
  if (item.system !== undefined && !systems.has(item.system)) fail(`${path}.system: sistema responsável ausente ou inválido.`);
}
