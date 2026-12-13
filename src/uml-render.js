import ELK from 'elkjs/lib/elk.bundled.js';
import { Resvg } from '@resvg/resvg-js';
import { arrowHead } from './render.js';
import { InputError } from './model.js';
import { validateActivity } from './activity.js';
import { umlFont, regularFont, umlWidth, umlWrap } from './uml-type.js';
import { presentation, palette, laneColors, glyph } from './uml-style.js';
import { groupLabel } from './groups.js';
import { systemCaption, systemMark } from './uml-system-mark.js';

const escape = value => String(value).replace(/[&<>"']/gu, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]);
const fonts = [umlFont, regularFont];
export function text(lines, x, y, size = 14, bold = false, center = false) {
  return lines.map((line, i) => `<text x="${x}" y="${y + i * (size + 5)}" font-family="${bold ? 'Inter SemiBold' : 'Inter'}" font-weight="${bold ? 600 : 400}" font-size="${size}" fill="#20364b"${center ? ' text-anchor="middle"' : ''}>${escape(line)}</text>`).join('');
}
export function label(value) {
  if (!value) return [];
  const lines = umlWrap(value, 180, 14);
  return [{ text: lines.join('\n'), width: Math.max(...lines.map(line => umlWidth(line, 14))) + 12, height: lines.length * 19 + 12 }];
}
export async function layoutGraph(children, edges, direction, padding = {}) {
  const graph = await new ELK().layout({ id: '$root', children, edges, layoutOptions: {
    'elk.algorithm': 'layered', 'elk.direction': direction === 'vertical' ? 'DOWN' : 'RIGHT',
    'elk.edgeRouting': 'ORTHOGONAL', 'elk.hierarchyHandling': 'INCLUDE_CHILDREN',
    'elk.padding': `[top=24,left=24,bottom=${padding.bottom ?? 24},right=${padding.right ?? 24}]`, 'elk.spacing.nodeNode': '40',
    'elk.layered.spacing.nodeNodeBetweenLayers': '60', 'elk.spacing.edgeNode': '24',
    'elk.layered.considerModelOrder.strategy': 'NODES_AND_EDGES',
    'elk.layered.considerModelOrder.groupModelOrder.cbGroupOrderStrategy': 'MODEL_ORDER',
    'elk.layered.considerModelOrder.groupModelOrder.cmGroupOrderStrategy': 'MODEL_ORDER',
    'elk.layered.cycleBreaking.strategy': 'MODEL_ORDER', 'elk.randomSeed': '1'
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
function feedbackIndices(nodes, flows) {
  const colors = new Map(nodes.map(node => [node.id, 0])), feedback = new Set();
  const outgoing = new Map(nodes.map(node => [node.id, []]));
  flows.forEach((flow, index) => outgoing.get(flow.from).push({ flow, index }));
  const visit = id => {
    colors.set(id, 1);
    for (const { flow, index } of outgoing.get(id)) {
      if (colors.get(flow.to) === 1) feedback.add(index);
      else if (colors.get(flow.to) === 0) visit(flow.to);
    }
    colors.set(id, 2);
  };
  for (const node of nodes) if (colors.get(node.id) === 0) visit(node.id);
  return feedback;
}
function feedbackLayout(model, indices, direction) {
  const nodes = new Map(model.nodes.map(node => [node.id, node])), containers = new Map(), reserves = new Map();
  for (const index of indices) {
    const flow = model.flows[index], from = nodes.get(flow.from), to = nodes.get(flow.to);
    const container = from.group && from.group === to.group ? from.group : null;
    const entry = label([flow.guard ? `[${flow.guard}]` : '', flow.label].filter(Boolean).join('\n'))[0] ?? null;
    const step = direction === 'vertical' ? Math.max(26, (entry?.width ?? 0) + 24) : Math.max(28, (entry?.height ?? 0) + 16);
    if (!containers.has(container)) containers.set(container, []);
    containers.get(container).push({ index, entry, step });
    reserves.set(container, (reserves.get(container) ?? (direction === 'vertical' ? 32 : 36)) + step);
  }
  return { containers, reserves };
}
function feedbackRoutes(model, boxes, feedback, graph, direction, partitions) {
  if (!feedback.containers.size) return { strokes: '', labels: '', routes: [] };
  const strokes = [], labels = [], routes = [];
  for (const [container, entries] of feedback.containers) {
    const containerNodes = model.nodes.filter(node => container === null || node.group === container).map(node => boxes.get(node.id));
    const containerBox = container === null ? { x: 0, y: 0, width: graph.width, height: graph.height } : boxes.get(container);
    const lanePrefix = container === null ? '$lane-u-' : `$lane-g-${container.length}-${container}-`;
    const boundedParts = partitions.filter(part => container === null
      ? (part.logical || !model.groups?.length || part.id.startsWith('$lane-u-'))
      : !part.logical && part.id.startsWith(lanePrefix));
    const routeBounds = boundedParts.map(part => boxes.get(part.id)).filter(Boolean);
    const rightEdge = Math.max(...(routeBounds.length ? routeBounds : containerNodes).map(box => box.x + box.width));
    const bottomEdge = Math.max(...(routeBounds.length ? routeBounds : containerNodes).map(box => box.y + box.height));
    if (direction === 'vertical') {
      let channelX = rightEdge + 16;
      for (const { index, entry, step } of entries) {
        const flow = model.flows[index], source = boxes.get(flow.from), target = boxes.get(flow.to);
        const start = { x: source.x + source.width, y: source.y + source.height / 2 };
        const end = { x: target.x + target.width, y: target.y + target.height / 2 };
        const points = [start, { x: channelX, y: start.y }, { x: channelX, y: end.y }, end];
        strokes.push(`<path data-feedback-flow="${flow.from}->${flow.to}" data-feedback-index="${index}" d="${points.map((point, i) => `${i ? 'L' : 'M'}${point.x},${point.y}`).join(' ')}" fill="none" stroke="#526b7e" stroke-width="1.6"/><path data-feedback-arrow="${flow.from}->${flow.to}" d="${arrowHead(points)}" fill="none" stroke="#526b7e" stroke-width="1.6"/>`);
        let labelBox = null;
        if (entry) {
          labelBox = { x: channelX + 8, y: (start.y + end.y - entry.height) / 2, width: entry.width, height: entry.height };
          labels.push(`<g data-feedback-label="${index}"><rect x="${labelBox.x}" y="${labelBox.y}" width="${entry.width}" height="${entry.height}" rx="4" fill="white"/>${text(entry.text.split('\n'), labelBox.x + 6, labelBox.y + 19, 14, true)}</g>`);
        }
        routes.push({ index, from: flow.from, to: flow.to, container, points, channel: channelX, labelBox });
        channelX += step;
      }
      if (entries.length) {
        const last = routes.at(-1), right = Math.max(last.channel + 8, last.labelBox ? last.labelBox.x + last.labelBox.width : 0);
        if (container !== null && right > containerBox.x + containerBox.width - 12) throw new InputError('Espaço de retorno excede o grupo; reduza as guardas ou divida o escopo.');
        if (container === null) graph.width = Math.max(graph.width, right + 24);
      }
    } else {
      let channelY = bottomEdge + 20;
      for (const { index, entry, step } of entries) {
        const flow = model.flows[index], source = boxes.get(flow.from), target = boxes.get(flow.to);
        const start = { x: source.x + source.width / 2, y: source.y + source.height };
        const end = { x: target.x + target.width / 2, y: target.y + target.height };
        const points = [start, { x: start.x, y: channelY }, { x: end.x, y: channelY }, end];
        strokes.push(`<path data-feedback-flow="${flow.from}->${flow.to}" data-feedback-index="${index}" d="${points.map((point, i) => `${i ? 'L' : 'M'}${point.x},${point.y}`).join(' ')}" fill="none" stroke="#526b7e" stroke-width="1.6"/><path data-feedback-arrow="${flow.from}->${flow.to}" d="${arrowHead(points)}" fill="none" stroke="#526b7e" stroke-width="1.6"/>`);
        let labelBox = null;
        if (entry) {
          labelBox = { x: (start.x + end.x - entry.width) / 2, y: channelY + 8, width: entry.width, height: entry.height };
          labels.push(`<g data-feedback-label="${index}"><rect x="${labelBox.x}" y="${labelBox.y}" width="${entry.width}" height="${entry.height}" rx="4" fill="white"/>${text(entry.text.split('\n'), labelBox.x + 6, labelBox.y + 19, 14, true)}</g>`);
        }
        routes.push({ index, from: flow.from, to: flow.to, container, points, channel: channelY, labelBox });
        channelY += step;
      }
      if (entries.length) {
        const last = routes.at(-1), bottom = Math.max(last.channel + 24, last.labelBox ? last.labelBox.y + last.labelBox.height : 0);
        if (container !== null && bottom > containerBox.y + containerBox.height - 12) throw new InputError('Espaço de retorno excede o grupo; reduza o número de ciclos ou divida o escopo.');
        if (container === null) graph.height = Math.max(graph.height, bottom + 24);
      }
    }
  }
  return { strokes: strokes.join(''), labels: labels.join(''), routes };
}
// Project a rectangular ELK endpoint onto the actual ellipse/diamond boundary,
// preserving the axis of the adjacent segment.
export function boundary(point, neighbor, box, type) {
  if (type === 'actor') return { x: box.x + box.anchor.x, y: box.y + box.anchor.y };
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
        const dashed = ['include', 'extend'].includes(rel.type), color = rel.color ?? '#526b7e';
        strokes.push(`<path data-flow="${edge.id}" d="${points.map((p, i) => `${i ? 'L' : 'M'}${p.x},${p.y}`).join(' ')}" fill="none" stroke="${color}" stroke-width="1.6"${dashed ? ' stroke-dasharray="6 4"' : ''}/>`);
        if (rel.type !== 'association' && (!section.outgoingSections?.length)) strokes.push(`<path data-arrow="${edge.id}" d="${arrowHead(points)}" fill="none" stroke="${color}" stroke-width="1.6"/>`);
        routes.push({ from: rel.from, to: rel.to, points });
      }
      for (const entry of edge.labels ?? []) {
        const x = origin.x + entry.x, y = origin.y + entry.y;
        labels.push(`<rect x="${x}" y="${y}" width="${entry.width}" height="${entry.height}" rx="4" fill="white"/>${text(entry.text.split('\n'), x + 6, y + 19, 14, true)}`);
      }
    }
    for (const child of node.children ?? []) visit(child);
  };
  visit(graph);
  return { strokes: strokes.join(''), labels: labels.join(''), routes };
}
export function image(model, graph, body, caption, footer) {
  const width = Math.ceil(Math.max(500, graph.width + 32));
  const title = umlWrap(model.title, width - 32, 24), summary = umlWrap(model.summary, width - 32, 14, false);
  const top = 70 + title.length * 29 + summary.length * 19;
  const foot = umlWrap(footer, width - 32, 11, false), height = Math.ceil(top + graph.height + 30 + foot.length * 16);
  if (width * height > 12000000 || height > 12000 || width > 8000) throw new InputError('Diagrama excede a área máxima; divida o escopo.');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="white"/><rect width="100%" height="4" fill="#103c50"/>${text([caption], 16, 28, 14, true)}${text(title, 16, 60, 24, true)}${text(summary, 16, 60 + title.length * 29, 14)}<g transform="translate(16,${top})">${body}</g>${text(foot, 16, top + graph.height + 25, 11)}</svg>`;
  const png = new Resvg(svg, { font: { fontFiles: fonts, loadSystemFonts: false, defaultFontFamily: 'Inter' }, fitTo: { mode: 'zoom', value: 1.5 } }).render().asPng();
  return { png, svg, graph, width, height, warnings: width > 1350 ? ['Diagrama amplo: abra o PNG em resolução original para conferir os detalhes.'] : [] };
}
export async function renderActivity(model) {
  validateActivity(model);
  const style = presentation(model), direction = model.direction ?? 'vertical';
  const data = new Map(model.nodes.map(n => [n.id, n]));
  const systems = new Map((model.systems ?? []).map(s => [s.id, s]));
  const feedback = feedbackIndices(model.nodes, model.flows), feedbackPlan = feedbackLayout(model, feedback, direction);
  const make = node => {
    const marked = style.icons && Boolean(node.icon);
    const lines = umlWrap(node.name, node.type === 'decision' ? 120 : marked ? 184 : 212);
    const caption = systemCaption(systems.get(node.system), 216, style.icons);
    let width = 28, height = 28;
    if (node.type === 'action') { width = 244; height = Math.max(70, lines.length * 23 + 30) + (caption?.height ?? 0); }
    if (node.type === 'decision') { width = 224; height = Math.max(128, lines.length * 46 + 32); }
    if (node.type === 'merge') width = height = 32;
    if (['fork', 'join'].includes(node.type)) { width = direction === 'vertical' ? 90 : 8; height = direction === 'vertical' ? 8 : 90; }
    return { id: node.id, width, height, lines, caption };
  };
  const partitions = [];
  const partition = (id, name, items, logical, note = '') => {
    const lines = umlWrap(name, 244, 17), info = umlWrap(note, 244, 12, false);
    const top = 38 + lines.length * 22 + info.length * 17;
    const reserve = logical ? feedbackPlan.reserves.get(id) ?? 0 : 0;
    const right = 24 + (direction === 'vertical' ? reserve : 0), bottom = 24 + (direction === 'horizontal' ? reserve : 0);
    partitions.push({ id, lines, info, logical, headerHeight: 22 + lines.length * 22 + info.length * 17 });
    return { id, children: items, layoutOptions: { 'elk.padding': `[top=${top},left=24,bottom=${bottom},right=${right}]`, 'elk.nodeSize.constraints': 'MINIMUM_SIZE', 'elk.nodeSize.minimum': direction === 'vertical' ? `(${top + 52},292)` : `(292,${top + 52})` } };
  };
  const laneNodes = (nodes, groupId) => model.lanes?.length ? model.lanes.filter(lane => nodes.some(n => n.lane === lane.id)).map(lane => {
    const id = groupId === undefined ? lane.id : groupId === null
      ? `$lane-u-${lane.id.length}-${lane.id}`
      : `$lane-g-${groupId.length}-${groupId}-${lane.id.length}-${lane.id}`;
    return partition(id, lane.name, nodes.filter(n => n.lane === lane.id).map(make), false);
  }) : nodes.map(make);
  let children;
  if (model.groups?.length) {
    children = model.groups.map(g => partition(g.id, g.name, laneNodes(model.nodes.filter(n => n.group === g.id), g.id), true, [groupLabel(g), g.status, g.description].filter(Boolean).join(' · ')));
    children.push(...laneNodes(model.nodes.filter(n => !n.group), null));
  } else children = laneNodes(model.nodes);
  const edges = model.flows.flatMap((f, i) => feedback.has(i) ? [] : [{ id: `$e${i}`, sources: [f.from], targets: [f.to], labels: label([f.guard ? `[${f.guard}]` : '', f.label].filter(Boolean).join('\n')) }]);
  const rootReserve = feedbackPlan.reserves.get(null) ?? 0;
  const rootPadding = { right: 24 + (direction === 'vertical' ? rootReserve : 0), bottom: 24 + (direction === 'horizontal' ? rootReserve : 0) };
  const graph = await layoutGraph(children, edges, direction, rootPadding), boxes = positions(graph);
  const feedbackGraphics = feedbackRoutes(model, boxes, feedbackPlan, graph, direction, partitions);
  const background = [], shapes = [], headers = [];
  for (const [index, part] of [...partitions].sort((a,b) => Number(b.logical)-Number(a.logical)).entries()) {
    const [fill, headerFill, border] = style.theme === 'classic' ? ['#fff', '#f0f2f4', '#96a3af'] : part.logical ? ['#fafbfd', '#e8edf4', '#637b95'] : laneColors[index % laneColors.length];
    const b = boxes.get(part.id), headerHeight = part.headerHeight;
    background.push(`<g ${part.logical ? 'data-logical-group' : 'data-lane'}="${part.id}"><rect x="${b.x}" y="${b.y}" width="${b.width}" height="${b.height}" fill="${fill}" stroke="${border}" stroke-width="${part.logical ? 1.8 : 1}"/></g>`);
    headers.push(`<rect x="${b.x + 1}" y="${b.y + 1}" width="${b.width - 2}" height="${headerHeight - 1}" fill="${headerFill}"/>${text(part.lines, b.x + 14, b.y + 26, 17, true)}${text(part.info, b.x + 14, b.y + 26 + part.lines.length * 22, 12)}`);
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
    const marked = n.type === 'action' && style.icons && Boolean(n.icon), titleCy = cy - (b.caption?.height ?? 0) / 2;
    shapes.push(`<g data-node="${n.id}" data-type="${n.type}">${shape}${marked ? glyph(n.icon, b.x + 14, titleCy - 11, stroke) : ''}${text(lines, cx + (marked ? 14 : 0), titleCy - (lines.length - 1) * 23 / 2 + 6, 18, true, true)}${systemMark(b.caption, b.x + 14, b.y + b.height - (b.caption?.height ?? 0), stroke, n.id)}</g>`);
  }
  const routes = paths(graph, boxes, data, model.flows);
  return { ...image(model, graph, background.join('') + routes.strokes + feedbackGraphics.strokes + shapes.join('') + headers.join('') + routes.labels + feedbackGraphics.labels, 'UML · DIAGRAMA DE ATIVIDADES', 'Nodiagranm · círculo cheio: início · alvo: fim da atividade · losango: decisão/merge · barra: fork/join · [texto]: guarda'), boxes, routes: routes.routes, feedbackRoutes: feedbackGraphics.routes };
}
