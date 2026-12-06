import { validateUseCase } from './usecase.js';
import { wrap } from './render.js';
import { layoutGraph, positions, label, text, paths, image } from './uml-render.js';

export async function renderUseCase(model) {
  validateUseCase(model);
  const data = new Map([
    ...model.actors.map(a => [a.id, { ...a, type: 'actor' }]),
    ...model.useCases.map(c => [c.id, { ...c, type: 'usecase' }])
  ]);
  const actors = model.actors.map(a => {
    const lines = wrap(a.name, 140, 14, 700);
    return { id: a.id, width: 160, height: 100 + lines.length * 19, lines,
      layoutOptions: { 'elk.portConstraints': 'FIXED_POS' },
      ports: [{ id: `$port-${a.id}`, x: 102, y: 38, width: 0, height: 0, layoutOptions: { 'elk.port.side': 'EAST' } }]
    };
  });
  const cases = model.useCases.map(c => {
    const lines = wrap(c.name, 156, 14, 700);
    return { id: c.id, width: 240, height: Math.max(88, lines.length * 30 + 34), lines };
  });
  const systemTitle = wrap(model.system, 250, 16, 700), header = 20 + systemTitle.length * 21;
  const system = { id: '$system', children: cases, layoutOptions: {
    'elk.padding': `[top=${header + 24},left=28,bottom=28,right=28]`,
    'elk.nodeSize.constraints': 'MINIMUM_SIZE', 'elk.nodeSize.minimum': `(310,${header + 150})`
  } };
  // Associations have no direction in UML. Normalize only their layout to put
  // the actor outside the subject; include/extend retain semantic direction.
  const relations = model.relationships.map(r => r.type === 'association' && data.get(r.from).type === 'usecase' ? { ...r, from: r.to, to: r.from } : r);
  const edges = relations.map((r, i) => ({ id: `$e${i}`, sources: [r.type === 'association' ? `$port-${r.from}` : r.from], targets: [r.to],
    labels: label(r.type === 'association' ? '' : `«${r.type}»${r.condition ? `\n[${r.condition}]` : ''}`)
  }));
  const graph = await layoutGraph([...actors, system], edges, model.direction), boxes = positions(graph), b = boxes.get('$system');
  const background = `<rect data-system="boundary" x="${b.x}" y="${b.y}" width="${b.width}" height="${b.height}" fill="#f4f8fb" stroke="#7996aa" stroke-width="1.8"/>`;
  const shapes = [];
  for (const actor of actors) {
    const n = boxes.get(actor.id), cx = n.x + n.width / 2;
    shapes.push(`<g data-actor="${actor.id}" fill="none" stroke="#20364b" stroke-width="2"><circle cx="${cx}" cy="${n.y + 14}" r="11"/><path d="M${cx},${n.y + 25} V${n.y + 59} M${cx - 22},${n.y + 38} H${cx + 22} M${cx},${n.y + 59} L${cx - 19},${n.y + 84} M${cx},${n.y + 59} L${cx + 19},${n.y + 84}"/></g>${text(n.lines, cx, n.y + 105, 14, true, true)}`);
  }
  for (const c of cases) {
    const n = boxes.get(c.id), cx = n.x + n.width / 2, cy = n.y + n.height / 2;
    shapes.push(`<g data-usecase="${c.id}"><ellipse cx="${cx}" cy="${cy}" rx="${n.width / 2}" ry="${n.height / 2}" fill="#eff7fc" stroke="#39749b" stroke-width="1.8"/>${text(n.lines, cx, cy - (n.lines.length - 1) * 19 / 2 + 5, 14, true, true)}</g>`);
  }
  const routed = paths(graph, boxes, data, relations);
  const title = `<rect x="${b.x + 1}" y="${b.y + 1}" width="${b.width - 2}" height="${header}" fill="#e9f1f7"/>${text(systemTitle, b.x + 16, b.y + 28, 16, true)}`;
  return { ...image(model, graph, background + routed.strokes + shapes.join('') + title + routed.labels, 'UML · DIAGRAMA DE CASOS DE USO', 'Nodiagranm · linha: associação · «include»: aponta ao caso incluído · «extend»: aponta ao caso base · não representa ordem de execução'), boxes, routes: routed.routes };
}
