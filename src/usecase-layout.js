import { umlWrap } from './uml-type.js';
import { label } from './uml-render.js';
import { systemCaption } from './uml-system-mark.js';
import { groupLabel } from './groups.js';

function tracks(links, interval) {
  const used = [];
  for (const link of links) {
    const [a, b] = interval(link), range = [Math.min(a, b), Math.max(a, b)];
    let track = used.findIndex(ranges => ranges.every(([lo, hi]) => range[1] + 8 < lo || range[0] > hi + 8));
    if (track < 0) { track = used.length; used.push([]); }
    used[track].push(range); link.track = track;
  }
  return used.length;
}

// Keep dependency components together, then place independent components near
// their primary actor. Ordering is visual only and introduces no sequence edge.
function orderCases(model) {
  const seen = new Set(), components = [];
  const actorOrder = new Map(model.actors.map((actor, index) => [actor.id, index]));
  const caseActors = new Map(model.useCases.map(c => [c.id, []]));
  for (const rel of model.relationships.filter(r => r.type === 'association')) {
    const actor = actorOrder.has(rel.from) ? rel.from : rel.to;
    const useCase = actor === rel.from ? rel.to : rel.from;
    caseActors.get(useCase).push(actorOrder.get(actor));
  }
  const dependencies = model.relationships.filter(r => r.type !== 'association');
  const visit = (id, items) => {
    if (seen.has(id)) return;
    seen.add(id); items.push(model.useCases.find(c => c.id === id));
    for (const rel of dependencies) {
      if (rel.from === id) visit(rel.to, items);
      if (rel.to === id) visit(rel.from, items);
    }
  };
  for (const c of model.useCases) {
    if (seen.has(c.id)) continue;
    const items = [];
    visit(c.id, items);
    components.push({ items, actor: Math.min(...items.flatMap(item => caseActors.get(item.id)), Infinity), index: components.length });
  }
  return components.sort((a, b) => a.actor - b.actor || a.index - b.index).flatMap(component => component.items);
}

export function useCaseLayout(model, style) {
  const actorIds = new Set(model.actors.map(a => a.id));
  const relations = model.relationships.map(r => r.type === 'association' && !actorIds.has(r.from) ? { ...r, from: r.to, to: r.from } : { ...r });
  const systemTitle = umlWrap(model.system, style.icons ? 264 : 300, 18), header = 26 + systemTitle.length * 23;
  let y = header + 30;
  const systems = new Map((model.systems ?? []).map(s => [s.id, s]));
  const ordered = orderCases(model), cases = [], regions = [];
  const clusters = [...(model.groups ?? []).map(group => ({ group, items: ordered.filter(c => c.group === group.id) })), { items: ordered.filter(c => !c.group) }];
  for (const { group, items } of clusters) {
    if (!items.length) continue;
    const start = y;
    const heading = group ? umlWrap(group.name, 244, 17) : [];
    const note = group ? umlWrap([groupLabel(group), group.status, group.description].filter(Boolean).join(' · '), 264, 12, false) : [];
    const top = group ? 24 + heading.length * 22 + note.length * 17 : 0;
    y += top;
    for (const c of items) {
      const lines = umlWrap(c.name, style.icons && c.icon ? 184 : 216, 20), caption = systemCaption(systems.get(c.system), 188, style.icons);
      const height = Math.max(116, lines.length * 40 + 44) + (caption?.height ?? 0);
      cases.push({ ...c, type: 'usecase', width: 280, height, x: 30, y, lines, caption });
      y += height + 48;
    }
    if (group) { regions.push({ id: group.id, group, heading, note, x: 12, y: start, width: 316, height: y - 48 + 24 - start, headerHeight: top }); y += 12; }
  }
  const byId = new Map(cases.map(c => [c.id, c]));
  const cy = id => 24 + byId.get(id).y + byId.get(id).height / 2;
  let actorBottom = 0;
  const actors = model.actors.map((a, index) => {
    const linked = relations.filter(r => r.type === 'association' && r.from === a.id);
    const lines = umlWrap(a.name, 164, 18);
    return { ...a, index, type: 'actor', width: 196, height: 176 + lines.length * 23, x: 24,
      desiredY: linked.reduce((sum, r) => sum + cy(r.to), 0) / linked.length - 90, lines, anchor: { x: 132, y: 90 } };
  });
  for (const a of [...actors].sort((a, b) => a.desiredY - b.desiredY || a.index - b.index)) {
    a.y = Math.max(24, a.desiredY, actorBottom + 24); actorBottom = a.y + a.height;
  }
  const actorMap = new Map(actors.map(a => [a.id, a]));
  const associations = relations.filter(r => r.type === 'association');
  const associationTracks = tracks([...associations].sort((a, b) => {
    const distance = r => Math.abs(actorMap.get(r.from).y + 90 - cy(r.to));
    return distance(b) - distance(a);
  }), r => [actorMap.get(r.from).y + 90, cy(r.to)]);
  const dependencies = relations.filter(r => r.type !== 'association');
  const labels = new Map(dependencies.map(r => [r, label(`«${r.type}»${r.condition ? `\n[${r.condition}]` : ''}`)[0]]));
  const dependencyTracks = tracks(dependencies, r => {
    const from = cy(r.from), to = cy(r.to), middle = (from + to) / 2, halfLabel = labels.get(r).height / 2;
    return [Math.min(from, to, middle - halfLabel), Math.max(from, to, middle + halfLabel)];
  });
  // Keep multiline dependency labels inside the graph instead of clipping them
  // against the title or the PNG edge when a condition is taller than its gap.
  const labelTop = Math.min(...dependencies.map(r => (cy(r.from) + cy(r.to)) / 2 - labels.get(r).height / 2), 24);
  const topShift = Math.max(0, 24 - labelTop);
  if (topShift) {
    for (const item of cases) item.y += topShift;
    for (const region of regions) region.y += topShift;
    for (const actor of actors) actor.y += topShift;
    actorBottom += topShift;
    y += topShift;
  }
  const labelBottom = Math.max(0, ...dependencies.map(r => (cy(r.from) + cy(r.to)) / 2 + labels.get(r).height / 2));
  const railWidth = Math.max(90, ...[...labels.values()].map(l => l.width)) + 30;
  const systemX = 220 + 48 + associationTracks * 18, caseRight = systemX + 310;
  const systemWidth = (regions.length ? 352 : 340) + dependencyTracks * railWidth;
  const edges = relations.map((r, i) => {
    let points, edgeLabels = [];
    if (r.type === 'association') {
      const a = actorMap.get(r.from), start = { x: a.x + a.anchor.x, y: a.y + a.anchor.y }, rail = 238 + r.track * 18;
      points = [start, { x: rail, y: start.y }, { x: rail, y: cy(r.to) }, { x: systemX + 30, y: cy(r.to) }];
      r.color = style.theme === 'classic' ? '#42566a' : ['#326cbb', '#a46a14', '#27734c', '#7750a5'][a.index % 4];
    } else {
      const rail = caseRight + 24 + r.track * railWidth, entry = labels.get(r);
      points = [{ x: caseRight, y: cy(r.from) }, { x: rail, y: cy(r.from) }, { x: rail, y: cy(r.to) }, { x: caseRight, y: cy(r.to) }];
      edgeLabels = [{ ...entry, x: rail + 8, y: (cy(r.from) + cy(r.to)) / 2 - entry.height / 2 }];
      r.color = style.theme === 'classic' ? '#42566a' : r.type === 'include' ? '#247d68' : '#7750a5';
    }
    // Remove consecutive duplicates while retaining a final non-zero segment.
    points = points.filter((p, j) => !j || p.x !== points[j - 1].x || p.y !== points[j - 1].y);
    return { id: `$e${i}`, sources: [r.from], targets: [r.to], container: '$root', labels: edgeLabels,
      sections: [{ startPoint: points[0], bendPoints: points.slice(1, -1), endPoint: points.at(-1) }] };
  });
  const system = { id: '$system', x: systemX, y: 24, width: systemWidth, height: Math.max(y - 48 + 30, labelBottom), children: [...regions, ...cases] };
  const graph = { id: '$root', x: 0, y: 0, width: systemX + systemWidth + 24, height: Math.max(system.y + system.height, actorBottom, labelBottom) + 24, children: [...actors, system], edges };
  return { graph, relations, systemTitle, header, actors, cases, regions };
}
