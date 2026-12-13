import { common, object, text, list, id, fail, reachable } from './uml-model.js';
import { validateIcon } from './uml-style.js';
import { validateSystems, validateSystemReference } from './uml-systems.js';
import { validateGroups, validateMembership } from './groups.js';

export function validateActivity(model) {
  common(model, ['lanes', 'nodes', 'flows', 'systems', 'groups']);
  if (model.diagram !== 'activity') fail('diagram: use activity.');
  list(model.lanes === undefined ? [] : model.lanes, 'lanes', 0, 12);
  list(model.nodes, 'nodes', 3, 80);
  list(model.flows, 'flows', 2, 160);
  const ids = new Set(), lanes = new Set();
  const systems = validateSystems(model.systems, ids);
  (model.lanes ?? []).forEach((lane, i) => {
    object(lane, `lanes[${i}]`, ['id', 'name']);
    id(lane.id, `lanes[${i}].id`, ids); lanes.add(lane.id);
    text(lane.name, `lanes[${i}].name`, true, 80);
  });
  const nodes = new Map();
  model.nodes.forEach((node, i) => {
    const path = `nodes[${i}]`;
    object(node, path, ['id', 'type', 'name', 'lane', 'icon', 'system', 'group']);
    id(node.id, `${path}.id`, ids);
    if (!['initial', 'final', 'action', 'decision', 'merge', 'fork', 'join'].includes(node.type)) fail(`${path}.type: use initial, final, action, decision, merge, fork ou join.`);
    validateIcon(node.icon, `${path}.icon`);
    if (node.icon !== undefined && node.type !== 'action') fail(`${path}.icon: disponível somente em action.`);
    validateSystemReference(node, path, systems);
    if (node.system !== undefined && node.type !== 'action') fail(`${path}.system: disponível somente em action.`);
    text(node.name, `${path}.name`, node.type === 'action' || node.type === 'decision', 100);
    if (!['action', 'decision'].includes(node.type) && node.name !== undefined) fail(`${path}.name: nó de controle sem nome; use label no fluxo.`);
    if (lanes.size ? !lanes.has(node.lane) : node.lane !== undefined) fail(`${path}.lane: raia ausente ou inválida.`);
    nodes.set(node.id, node);
  });
  for (const lane of lanes) if (!model.nodes.some(node => node.lane === lane)) fail(`${lane}: raia vazia.`);
  const groups = validateGroups(model.groups, new Set(ids), fail);
  validateMembership(model.nodes, groups, fail);
  for (const key of groups.keys()) ids.add(key);
  const initials = model.nodes.filter(n => n.type === 'initial'), finals = model.nodes.filter(n => n.type === 'final');
  if (initials.length !== 1 || !finals.length) fail('nodes: informe um initial e pelo menos um final de atividade.');
  const keys = new Set();
  model.flows.forEach((edge, i) => {
    const path = `flows[${i}]`;
    object(edge, path, ['id', 'from', 'to', 'guard', 'label']);
    if (edge.id !== undefined) id(edge.id, `${path}.id`, ids);
    for (const key of ['from', 'to']) if (!nodes.has(edge[key])) fail(`${path}.${key}: referência ausente ou inválida.`);
    if (edge.from === edge.to) fail(`${path}: origem e destino devem ser diferentes.`);
    text(edge.guard, `${path}.guard`, false, 100);
    text(edge.label, `${path}.label`, false, 100);
    if (edge.guard?.includes('[') || edge.guard?.includes(']')) fail(`${path}.guard: informe a guarda sem colchetes.`);
    const signature = JSON.stringify([edge.from, edge.to, edge.guard ?? '']);
    if (keys.has(signature)) fail(`${path}: fluxo duplicado.`);
    keys.add(signature);
  });
  for (const node of nodes.values()) {
    const incoming = model.flows.filter(e => e.to === node.id), outgoing = model.flows.filter(e => e.from === node.id);
    const a = incoming.length, b = outgoing.length;
    const valid = { initial: a === 0 && b === 1, final: a >= 1 && b === 0, action: a >= 1 && b === 1, decision: a === 1 && b >= 2, merge: a >= 2 && b === 1, fork: a === 1 && b >= 2, join: a >= 2 && b === 1 };
    if (!valid[node.type]) fail(`${node.id}: entradas/saídas inválidas para ${node.type}; use nós explícitos de controle.`);
    if (node.type === 'decision' && (outgoing.some(e => !e.guard) || new Set(outgoing.map(e => e.guard.trim())).size !== b)) fail(`${node.id}: cada saída de decision exige uma guarda distinta.`);
    if (node.type === 'fork' && outgoing.some(e => e.guard)) fail(`${node.id}: fork não aceita guardas nas saídas.`);
  }
  const forward = reachable([initials[0].id], model.flows), back = reachable(finals.map(n => n.id), model.flows, true);
  for (const node of nodes.values()) if (!forward.has(node.id) || !back.has(node.id)) fail(`${node.id}: nó sem caminho entre initial e final.`);
  return model;
}
