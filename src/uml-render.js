import ELK from 'elkjs/lib/elk.bundled.js';
import { Resvg } from '@resvg/resvg-js';
import { fileURLToPath } from 'node:url';
import { wrap, textWidth, arrowHead } from './render.js';
import { InputError } from './model.js';
import { validateActivity } from './activity.js';
import { presentation, palette, laneColors, glyph } from './uml-style.js';

const escape = value => String(value).replace(/[&<>"']/gu, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]);
const fonts = ['SourceSans3-Semibold.ttf', 'SourceSans3-Bold.ttf'].map(name => fileURLToPath(new URL('../assets/' + name, import.meta.url)));
export function text(lines, x, y, size = 14, bold = false, center = false) {
  return lines.map((line, i) => `<text x="${x}" y="${y + i * (size + 5)}" font-family="${bold ? 'Source Sans 3' : 'Source Sans 3 Semibold'}" font-weight="${bold ? 700 : 600}" font-size="${size}" fill="#20364b"${center ? ' text-anchor="middle"' : ''}>${escape(line)}</text>`).join('');
}
export function label(value) {
  if (!value) return [];
  const lines = wrap(value, 150, 12);
  return [{ text: lines.join('\n'), width: Math.max(...lines.map(line => textWidth(line, 12))) + 12, height: lines.length * 17 + 10 }];
}
export async function layoutGraph(children, edges, direction) {
  const graph = await new ELK().layout({ id: '$root', children, edges, layoutOptions: {
    'elk.algorithm': 'layered', 'elk.direction': direction === 'vertical' ? 'DOWN' : 'RIGHT',
    'elk.edgeRouting': 'ORTHOGONAL', 'elk.hierarchyHandling': 'INCLUDE_CHILDREN',
    'elk.padding': '[top=24,left=24,bottom=24,right=24]', 'elk.spacing.nodeNode': '40',
    'elk.layered.spacing.nodeNodeBetweenLayers': '60', 'elk.spacing.edgeNode': '24',
    'elk.layered.considerModelOrder.strategy': 'NODES_AND_EDGES', 'elk.randomSeed': '1'
  } });
  if (graph.width > 8000 || graph.height > 12000 || graph.width * graph.height > 12000000) throw new InputError('Diagrama excede a área máxima; divida o escopo.');
  return graph;
}
export function positions(graph) {
  const result = new Map();
  const visit = (node, ox = 0, oy = 0) => {
    const box = { ...node, x: ox + (node.x ?? 0), y: oy + (node.y ?? 0) };
    result.set(node.id, box);
    for (const child of node.children ?? []) visit(child, box.x, box.y);
  };
  visit(graph);
  return result;
}
// Project a rectangular ELK endpoint onto the actual ellipse/diamond boundary,
// preserving the axis of the adjacent segment.
export function boundary(point, neighbor, box, type) {
  // ELK places EAST ports on the actor's layout box. Extend the first segment
  // to the stick figure's hand, keeping it away from the name below the feet.
  if (type === 'actor') return { x: box.x + box.width / 2 + 22, y: box.y + 38 };
  if (!['decision', 'merge', 'usecase'].includes(type)) return point;
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2, rx = box.width / 2, ry = box.height / 2;
  if (Math.abs(point.x - neighbor.x) < 1) {
    const ratio = Math.min(1, Math.abs(point.x - cx) / rx);
    return { x: point.x, y: cy + (point.y < cy ? -1 : 1) * ry * (type === 'usecase' ? Math.sqrt(1 - ratio ** 2) : 1 - ratio) };
  }
  const ratio = Math.min(1, Math.abs(point.y - cy) / ry);
  return { x: cx + (point.x < cx ? -1 : 1) * rx * (type === 'usecase' ? Math.sqrt(1 - ratio ** 2) : 1 - ratio), y: point.y };
}
export function paths(graph, boxes, data, relations) {
  const strokes = [], labels = [], routes = [];
  const visit = node => {
    for (const edge of node.edges ?? []) {
      const rel = relations[Number(edge.id.slice(2))], origin = boxes.get(edge.container ?? node.id);
      for (const section of edge.sections ?? []) {
        const points = [section.startPoint, ...(section.bendPoints ?? []), section.endPoint].map(p => ({ x: origin.x + p.x, y: origin.y + p.y }));
        for (let i = 1; i < points.length; i++) {
          if (Math.abs(points[i].x - points[i - 1].x) < 1) points[i].x = points[i - 1].x;
          else if (Math.abs(points[i].y - points[i - 1].y) < 1) points[i].y = points[i - 1].y;
          else throw new InputError('Rota UML não ortogonal; simplifique as relações.');
        }
        if (section.incomingShape === rel.from || !section.incomingSections?.length) points[0] = boundary(points[0], points[1], boxes.get(rel.from), data.get(rel.from)?.type);
        const last = points.length - 1;
        if (section.outgoingShape === rel.to || !section.outgoingSections?.length) points[last] = boundary(points[last], points[last - 1], boxes.get(rel.to), data.get(rel.to)?.type);
        const dashed = ['include', 'extend'].includes(rel.type);
        strokes.push(`<path data-flow="${edge.id}" d="${points.map((p, i) => `${i ? 'L' : 'M'}${p.x},${p.y}`).join(' ')}" fill="none" stroke="#526b7e" stroke-width="1.6"${dashed ? ' stroke-dasharray="6 4"' : ''}/>`);
        if (rel.type !== 'association' && (!section.outgoingSections?.length)) strokes.push(`<path data-arrow="${edge.id}" d="${arrowHead(points)}" fill="none" stroke="#526b7e" stroke-width="1.6"/>`);
        routes.push({ from: rel.from, to: rel.to, points });
      }
      for (const entry of edge.labels ?? []) {
        const x = origin.x + entry.x, y = origin.y + entry.y;
        labels.push(`<rect x="${x}" y="${y}" width="${entry.width}" height="${entry.height}" rx="4" fill="white"/>${text(entry.text.split('\n'), x + 6, y + 17, 12)}`);
      }
    }
    for (const child of node.children ?? []) visit(child);
  };
  visit(graph);
  return { strokes: strokes.join(''), labels: labels.join(''), routes };
}
export function image(model, graph, body, caption, footer) {
  const width = Math.ceil(Math.max(500, graph.width + 32));
  const title = wrap(model.title, width - 32, 20, 700), summary = wrap(model.summary, width - 32, 13);
  const top = 60 + title.length * 25 + summary.length * 18;
  const foot = wrap(footer, width - 32, 11), height = Math.ceil(top + graph.height + 30 + foot.length * 16);
  if (width * height > 12000000 || height > 12000 || width > 8000) throw new InputError('Diagrama excede a área máxima; divida o escopo.');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="white"/><rect width="100%" height="4" fill="#103c50"/>${text([caption], 16, 26, 12)}${text(title, 16, 56, 20, true)}${text(summary, 16, 56 + title.length * 25, 13)}<g transform="translate(16,${top})">${body}</g>${text(foot, 16, top + graph.height + 25, 11)}</svg>`;
  const png = new Resvg(svg, { font: { fontFiles: fonts, loadSystemFonts: false, defaultFontFamily: 'Source Sans 3 Semibold' }, fitTo: { mode: 'zoom', value: 1.5 } }).render().asPng();
  return { png, svg, graph, width, height, warnings: width > 1350 ? ['Diagrama amplo: abra o PNG em resolução original para conferir os detalhes.'] : [] };
}
export async function renderActivity(model) {
  validateActivity(model);
  const style = presentation(model), direction = model.direction ?? 'vertical';
  const data = new Map(model.nodes.map(n => [n.id, n]));
  const make = node => {
    const lines = wrap(node.name, node.type === 'decision' ? 100 : style.icons ? 156 : 180, 14, 700);
    let width = 28, height = 28;
    if (node.type === 'action') { width = 212; height = Math.max(58, lines.length * 19 + 26); }
    if (node.type === 'decision') { width = 200; height = Math.max(112, lines.length * 38 + 24); }
    if (node.type === 'merge') width = height = 32;
    if (['fork', 'join'].includes(node.type)) { width = direction === 'vertical' ? 90 : 8; height = direction === 'vertical' ? 8 : 90; }
    return { id: node.id, width, height, lines };
  };
  let children = model.nodes.map(make);
  if (model.lanes?.length) children = model.lanes.map(lane => {
    const top = 38 + wrap(lane.name, 210, 15, 700).length * 20;
    return { id: lane.id, children: model.nodes.filter(n => n.lane === lane.id).map(make), layoutOptions: {
      'elk.padding': `[top=${top},left=24,bottom=24,right=24]`,
      // ELK applies this minimum in its internal RIGHT-oriented coordinates.
      'elk.nodeSize.constraints': 'MINIMUM_SIZE', 'elk.nodeSize.minimum': direction === 'vertical' ? `(${top + 52},244)` : `(244,${top + 52})`
    } };
  });
  const edges = model.flows.map((f, i) => ({ id: `$e${i}`, sources: [f.from], targets: [f.to], labels: label([f.guard ? `[${f.guard}]` : '', f.label].filter(Boolean).join('\n')) }));
  const graph = await layoutGraph(children, edges, direction), boxes = positions(graph);
  const background = [], shapes = [], headers = [];
  for (const [index, lane] of (model.lanes ?? []).entries()) {
    const [fill, headerFill, border] = style.theme === 'classic' ? ['#ffffff', '#f0f2f4', '#96a3af'] : laneColors[index % laneColors.length];
    const b = boxes.get(lane.id), lines = wrap(lane.name, 210, 15, 700), headerHeight = 18 + lines.length * 20;
    background.push(`<g data-lane="${lane.id}"><rect x="${b.x}" y="${b.y}" width="${b.width}" height="${b.height}" fill="${fill}" stroke="${border}"/><path d="M${b.x},${b.y + headerHeight} H${b.x + b.width}" stroke="${border}"/></g>`);
    headers.push(`<rect x="${b.x + 1}" y="${b.y + 1}" width="${b.width - 2}" height="${headerHeight - 1}" fill="${headerFill}"/>${text(lines, b.x + 14, b.y + 24, 15, true)}`);
  }
  for (const n of model.nodes) {
    const b = boxes.get(n.id), cx = b.x + b.width / 2, cy = b.y + b.height / 2;
    const [fill, stroke] = palette(n.type === 'decision' || n.type === 'merge' ? 'review' : n.icon ?? 'action', style);
    const shapeStyle = `fill="${fill}" stroke="${stroke}" stroke-width="1.8"`;
    let shape;
    if (n.type === 'initial') shape = `<circle cx="${cx}" cy="${cy}" r="14" fill="${style.theme === 'classic' ? '#20364b' : '#7750a5'}"/>`;
    else if (n.type === 'final') shape = `<circle cx="${cx}" cy="${cy}" r="14" fill="white" stroke="#20364b" stroke-width="2"/><circle cx="${cx}" cy="${cy}" r="9" fill="#20364b"/>`;
    else if (['fork', 'join'].includes(n.type)) shape = `<rect x="${b.x}" y="${b.y}" width="${b.width}" height="${b.height}" fill="#20364b"/>`;
    else if (['decision', 'merge'].includes(n.type)) shape = `<path d="M${cx},${b.y} L${b.x + b.width},${cy} L${cx},${b.y + b.height} L${b.x},${cy} Z" ${shapeStyle}/>`;
    else shape = `<rect x="${b.x}" y="${b.y}" width="${b.width}" height="${b.height}" rx="14" ${shapeStyle}/>`;
    const lines = b.lines ?? [];
    const marked = n.type === 'action' && style.icons;
    shapes.push(`<g data-node="${n.id}" data-type="${n.type}">${shape}${marked ? glyph(n.icon ?? 'action', b.x + 14, cy - 11, stroke) : ''}${text(lines, cx + (marked ? 14 : 0), cy - (lines.length - 1) * 19 / 2 + 5, 14, true, true)}</g>`);
  }
  const routes = paths(graph, boxes, data, model.flows);
  return { ...image(model, graph, background.join('') + routes.strokes + shapes.join('') + headers.join('') + routes.labels, 'UML · DIAGRAMA DE ATIVIDADES', 'Nodiagranm · círculo cheio: início · alvo: fim da atividade · losango: decisão/merge · barra: fork/join · [texto]: guarda'), boxes, routes: routes.routes };
}
