import { groupLabel } from './groups.js';
import { technologyIconName, roles, readTechnologyIcon } from './catalog.js';
import ELK from 'elkjs/lib/elk.bundled.js';
import { Resvg } from '@resvg/resvg-js';
import { fileURLToPath } from 'node:url';
import { validate, InputError } from './model.js';
import opentype from 'opentype.js';

const FONT = fileURLToPath(new URL('../assets/SourceSans3-Semibold.ttf', import.meta.url));
const BOLD_FONT = fileURLToPath(new URL('../assets/SourceSans3-Bold.ttf', import.meta.url));
const fontMetrics = opentype.loadSync(FONT), boldMetrics = opentype.loadSync(BOLD_FONT);
export const textWidth = (value, size = 14, weight = 600) => (weight >= 700 ? boldMetrics : fontMetrics).getAdvanceWidth(value, size);
const overlaps = (a, b) => Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) > 0.1 && Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) > 0.1;
const WIDTH = 244;
function logo(key, x, y, size = 28) {
  // Read only selected logos. The full local catalog remains lightweight at render time.
  // Namespace gradients, clip paths and internal links when a logo is repeated.
  const prefix = `${key.replace(/[^a-zA-Z0-9_-]/gu, '-')}-${x}-${y}-${size}-`;
  const svg = readTechnologyIcon(key).replace(/<\?xml[^>]*\?>/giu, '').replace(/<!doctype[^>]*>/giu, '')
    .replace(/\bid=(['"])([^'"]+)\1/gu, (_, quote, id) => `id="${prefix}${id}"`)
    .replace(/url\(\s*#([^)\s]+)\s*\)/gu, (_, id) => `url(#${prefix}${id})`)
    .replace(/((?:xlink:)?href)=(['"])#([^'"]+)\2/giu, (_, attribute, quote, id) => `${attribute}=${quote}#${prefix}${id}${quote}`);
  return svg.replace(/<svg\b[^>]*>/u, root => {
    const viewBox = root.match(/viewBox=(['"])(.*?)\1/u)?.[2] ?? '0 0 128 128';
    const retained = root.slice(4, -1).replace(/\s+(?:x|y|width|height|viewBox)=(?:"[^"]*"|'[^']*')/giu, '');
    return `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="${viewBox}"${retained}><title>${escape(technologyIconName(key))}</title>`;
  });
}
const colors = { publicado: '#24654c', pendente: '#8b570d', proposto: '#63528d' };
const escape = value => String(value).replace(/[&<>"']/gu, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]);

// Measure the bundled font itself; proportional letters do not have a fixed advance.
export function wrap(value, width, size = 14, weight = 600) {
  if (!value) return [];
  const lines = [];
  for (const paragraph of value.trim().split(/\n/u)) {
    let line = '';
    for (const word of paragraph.trim().split(/\s+/u)) {
      if (line && textWidth(line + ' ' + word, size, weight) > width) { lines.push(line); line = ''; }
      if (line) line += ' ';
      for (const char of word) {
        if (line && textWidth(line + char, size, weight) > width) { lines.push(line); line = ''; }
        line += char;
      }
    }
    if (line.trim()) lines.push(line.trim());
  }
  return lines;
}

function blocks(item, group = false) {
  const queue = !group && item.role === 'queue';
  const profiles = { queue: [300, 360], web: [256, 304], mobile: [164, 188], database: [180, 216], cache: [184, 248], storage: [184, 256], user: [152, 196],
    'data-grid': [196, 264], filesystem: [196, 264], network: [196, 264], security: [196, 264], 'event-stream': [224, 288], pubsub: [196, 264], 'block-storage': [196, 264] };
  const [minWidth, maxWidth] = profiles[item.role] ?? [180, WIDTH];
  const natural = Math.max(textWidth(item.name, 16, 700) + 58, textWidth(item.technology ?? '', 12) + 32, textWidth(item.responsibility ?? '', 14) + 32);
  const nodeWidth = group ? WIDTH : Math.ceil(Math.min(maxWidth, Math.max(minWidth, natural)));
  const width = nodeWidth - (queue ? 64 : 32);
  const multiple = (item.icons?.length ?? 0) > 1;
  const sections = [
    { lines: wrap(item.name, Math.max(60, width - 28), queue ? 15 : 16, 700), size: queue ? 15 : 16, color: '#20364b' },
    { stack: queue || !item.technology, lines: wrap(queue ? ['Fila', item.technology].filter(Boolean).join(' · ') : item.role ? roles[item.role] : item.typeLabel, width, queue ? 11 : 12), size: queue ? 11 : 12, color: '#526578' },
    { stack: true, lines: wrap(queue ? undefined : item.technology, width, 12), size: 12, color: '#526578' },
    { lines: wrap(group ? item.description : item.responsibility, width, queue ? 12 : 14), size: queue ? 12 : 14, color: '#263e50' },
    { lines: wrap(item.details, width, queue ? 11 : 12), size: queue ? 11 : 12, color: '#526578' },
    { lines: item.status ? [item.status] : [], size: queue ? 11 : 12, color: colors[item.status] }
  ].filter(section => section.lines.length);
  const topInset = !group && ['database', 'web', 'mobile', 'cache', 'storage', 'data-grid', 'filesystem', 'network', 'security', 'event-stream', 'pubsub', 'block-storage'].includes(item.role) ? 30 : 0;
  let y = (queue ? 10 : 18) + topInset;
  const badges = [];
  sections.forEach((section, i) => {
    section.y = y;
    y += section.lines.length * (section.size + (queue ? 3 : 5)) + (i === 0 ? 4 : queue ? 2 : 3);
    if (multiple && section.stack) {
      let bx = 0, by = y + 2;
      for (const key of item.icons) {
        const label = technologyIconName(key);
        const badgeWidth = Math.ceil(textWidth(label, 11) + 34);
        if (bx && bx + badgeWidth > width) { bx = 0; by += 28; }
        badges.push({ key, label, x: bx, y: by, width: badgeWidth });
        bx += badgeWidth + 6;
      }
      y = by + 32;
    }
  });
  const height = y + (queue ? 10 : 12);
  const inset = queue ? 32 : 16;
  const headerIcon = { x: inset, y: (queue ? 8 : 14) + topInset, width: item.icons?.length === 1 ? (queue ? 18 : 22) : 18, height: item.icons?.length === 1 ? (queue ? 18 : 22) : 20, key: item.icons?.length === 1 ? item.icons[0] : undefined };
  const textRegions = sections.flatMap((section, i) => {
    section.x = i === 0 ? inset + 26 : inset;
    section.weight = i === 0 ? 700 : 600;
    section.lineHeight = section.size + (queue ? 3 : 5);
    return section.lines.map((line, index) => {
      const box = (section.weight === 700 ? boldMetrics : fontMetrics).getPath(line, section.x, section.y + section.size - 2 + index * section.lineHeight, section.size).getBoundingBox();
      return { x: box.x1, y: box.y1, width: box.x2 - box.x1, height: box.y2 - box.y1 };
    });
  });
  const iconRegions = [headerIcon, ...badges.map(badge => ({ x: inset + badge.x, y: badge.y, width: badge.width, height: 24 }))];
  if (textRegions.some(text => iconRegions.some(mark => overlaps(text, mark)))) throw new InputError(`${item.name}: colisão entre ícone e texto no componente.`);
  if (iconRegions.some((mark, index) => iconRegions.slice(index + 1).some(other => overlaps(mark, other)))) throw new InputError(`${item.name}: colisão entre ícones no componente.`);
  return { sections, badges, headerIcon, textRegions, iconRegions, topInset, width: nodeWidth, height: item.role === 'mobile' && !group ? Math.max(nodeWidth * 1.55, height + 32) : height };
}

function textLines(lines, x, y, size, color, extra = '', lineHeight = size + 5, weight = 600) {
  const family = weight >= 700 ? 'Source Sans 3' : 'Source Sans 3 Semibold';
  return lines.map((line, i) => `<text x="${x}" y="${y + i * lineHeight}" font-family="${family}" font-weight="${weight}" font-size="${size}" fill="${color}" ${extra}>${escape(line)}</text>`).join('');
}

function icon(type, x, y) {
  if (type === 'logical-group') return `<rect x="${x}" y="${y}" width="18" height="16" fill="none" stroke="#637b95" stroke-dasharray="3 2"/>`;
  const base = `fill="none" stroke="#526578" stroke-width="1.5"`;
  const symbols = {
    user: '<circle cx="9" cy="4" r="3"/><path d="M2 18v-5c0-6 14-6 14 0v5M5 18v-5M13 18v-5"/>',
    web: '<rect x="1" y="2" width="17" height="14" rx="1"/><path d="M1 6h17M4 4h1M7 4h1"/>',
    mobile: '<rect x="4" y="0" width="11" height="19" rx="2"/><path d="M7 3h5M8 16h3"/>',
    queue: '<rect x="0" y="3" width="4" height="13"/><rect x="7" y="3" width="4" height="13"/><rect x="14" y="3" width="4" height="13"/>',
    database: '<ellipse cx="9" cy="4" rx="8" ry="3"/><path d="M1 4v11c0 4 16 4 16 0V4M1 10c0 4 16 4 16 0"/>',
    cache: '<path d="M2 3h13v4H2zM4 8h13v4H4zM2 13h13v4H2zM5 4v2m5-2v2m-3 5v2m5-2v2m-5 3v2m5-2v2"/>',
    storage: '<path d="M2 5q7-5 14 0l-2 12H4zM2 5q7 5 14 0M4 10q5 3 10 0"/>',
    hosting: '<path d="M2 15h14c5 0 5-8 0-8C16-1 5-1 5 7c-7-1-7 8-3 8Z"/>',
    'data-grid': '<path d="M1 2h16v15H1zM1 7h16M1 12h16M6 2v15M12 2v15"/>',
    filesystem: '<path d="M1 5V2h6l3 3h7v12H1zM1 8h16"/>',
    network: '<path d="M9 5v6M3 14v-3h12v3"/><rect x="6" y="1" width="6" height="4" rx="1"/><rect x="0" y="14" width="6" height="4" rx="1"/><rect x="12" y="14" width="6" height="4" rx="1"/>',
    security: '<path d="M9 1 17 4v5c0 4-4 7-8 9-4-2-8-5-8-9V4zM5 9l3 3 5-6"/>',
    'event-stream': '<path d="M1 4h16M1 9h16M1 14h16M5 2v4m6 1v4m3 1v4"/>',
    pubsub: '<circle cx="4" cy="9" r="3"/><path d="M7 9h4l5-6m-5 6 5 6"/><circle cx="16" cy="3" r="1.5"/><circle cx="16" cy="15" r="1.5"/>',
    'block-storage': '<path d="M1 5 9 1l8 4-8 4zM1 9l8 4 8-4M1 13l8 4 8-4"/>'
  };
  if (symbols[type]) return `<g transform="translate(${x},${y})" ${base}>${symbols[type]}</g>`;
  if (type === 'external') return `<g transform="translate(${x},${y})" ${base}><circle cx="9" cy="9" r="8"/><path d="M1 9h16M9 1c-6 5-6 11 0 16M9 1c6 5 6 11 0 16"/></g>`;
  if (type === 'node') return `<g transform="translate(${x},${y})" ${base}><rect x="1" y="1" width="17" height="15" rx="2"/><path d="M4 5h10M4 9h10M4 13h3"/></g>`;
  return `<g transform="translate(${x},${y})" ${base}><rect x="1" y="1" width="17" height="15" rx="2"/><path d="M1 5h17"/></g>`;
}

export function elementShape(role, x, y, w, h, fill, stroke, dashed = false) {
  const attrs = `fill="${fill}" stroke="${stroke}" stroke-width="1.3" ${dashed ? 'stroke-dasharray="6 4"' : ''}`;
  let shell, details = '';
  if (role === 'database') {
    // One cylinder silhouette, not a rectangle with curved decorations on top.
    shell = `<path d="M${x},${y + 16} C${x},${y - 5.3333333333} ${x + w},${y - 5.3333333333} ${x + w},${y + 16} V${y + h - 16} C${x + w},${y + h + 5.3333333333} ${x},${y + h + 5.3333333333} ${x},${y + h - 16} Z" ${attrs}/>`;
    details = `<path d="M${x},${y + 16} C${x},${y + 37.3333333333} ${x + w},${y + 37.3333333333} ${x + w},${y + 16}" fill="none" stroke="${stroke}"/>`;
  } else if (role === 'queue') {
    shell = `<path d="M${x + 14},${y} H${x + w - 14} C${x + w + 4.6666666667},${y} ${x + w + 4.6666666667},${y + h} ${x + w - 14},${y + h} H${x + 14} C${x - 4.6666666667},${y + h} ${x - 4.6666666667},${y} ${x + 14},${y} Z" ${attrs}/>`;
    details = `<path d="M${x + 14},${y} C${x + 32.6666666667},${y} ${x + 32.6666666667},${y + h} ${x + 14},${y + h}" fill="none" stroke="${stroke}"/><path d="M${x + 9},${y + h / 2 - 10}v20m5-20v20m5-20v20" fill="none" stroke="${stroke}" stroke-width="2"/>`;
  } else if (role === 'cache') {
    // Beveled memory module with a visible row of cache slots; separate from the database cylinder.
    shell = `<path d="M${x + 16},${y + 8} H${x + w - 24} L${x + w - 8},${y + 24} V${y + h - 18} L${x + w - 14},${y + h - 6} H${x + 14} L${x + 8},${y + h - 18} V${y + 20} Z" ${attrs}/>`;
    const slotY = y + 13, slotWidth = 14, gap = 7, startX = x + 22;
    const slotCount = Math.max(3, Math.min(7, Math.floor((w - 48) / (slotWidth + gap))));
    details = `<path d="M${x + 18},${y + 29} H${x + w - 18}" fill="none" stroke="${stroke}"/>${Array.from({ length: slotCount }, (_, i) => `<rect x="${startX + i * (slotWidth + gap)}" y="${slotY}" width="${slotWidth}" height="9" rx="2" fill="none" stroke="${stroke}"/>`).join('')}`;
  } else if (role === 'storage') {
    // Tapered object-storage bucket with a curved rim, distinct from the database cylinder.
    shell = `<path d="M${x + 14},${y + 16} Q${x + w / 2},${y - 4} ${x + w - 14},${y + 16} L${x + w - 12},${y + h - 20} Q${x + w / 2},${y + h + 3} ${x + 12},${y + h - 20} Z" ${attrs}/>`;
    details = `<path d="M${x + 14},${y + 16} Q${x + w / 2},${y + 34} ${x + w - 14},${y + 16} M${x + 20},${y + 30} Q${x + w / 2},${y + 39} ${x + w - 20},${y + 30}" fill="none" stroke="${stroke}"/>`;
  } else if (['data-grid', 'filesystem', 'network', 'security', 'event-stream', 'pubsub', 'block-storage'].includes(role)) {
    // Header symbols occupy the reserved top band. Text remains inside the body.
    if (role === 'data-grid') {
      shell = `<path d="M${x + 12},${y + 4} H${x + w - 12} L${x + w - 4},${y + 12} V${y + h - 8} L${x + w - 12},${y + h} H${x + 12} L${x + 4},${y + h - 8} V${y + 12} Z" ${attrs}/>`;
      details = `<path d="M${x + 14},${y + 30}h${w - 28}" stroke="${stroke}"/>${Array.from({ length: 5 }, (_, i) => `<rect x="${x + 18 + i * (w - 36) / 5}" y="${y + 10}" width="${(w - 36) / 5 - 4}" height="14" rx="2" fill="none" stroke="${stroke}"/>`).join('')}`;
    } else if (role === 'filesystem') {
      shell = `<path d="M${x + 4},${y + 12} Q${x + 4},${y + 5} ${x + 12},${y + 5} H${x + w * 0.4} l10,10 H${x + w - 12} Q${x + w - 4},${y + 15} ${x + w - 4},${y + 23} V${y + h - 8} Q${x + w - 4},${y + h} ${x + w - 12},${y + h} H${x + 12} Q${x + 4},${y + h} ${x + 4},${y + h - 8} Z" ${attrs}/>`;
      details = `<path d="M${x + 12},${y + 30}h${w - 24}" stroke="${stroke}"/>`;
    } else if (role === 'network') {
      shell = `<path d="M${x + 14},${y + 4} H${x + w - 14} L${x + w - 4},${y + 14} V${y + h - 10} L${x + w - 14},${y + h} H${x + 14} L${x + 4},${y + h - 10} V${y + 14} Z" ${attrs}/>`;
      details = `<path d="M${x + 16},${y + 27}h${w - 32}M${x + w / 2},${y + 10}v12m-5-5 5 5 5-5" stroke="${stroke}" fill="none"/>`;
    } else if (role === 'event-stream') {
      shell = `<path d="M${x + 6},${y + 5} H${x + w - 6} V${y + h - 5} H${x + 6} Z" ${attrs}/>`;
      details = `<path d="M${x + 12},${y + 13}h${w - 24}m-${w - 24},6h${w - 24}m-${w - 24},6h${w - 24}" stroke="${stroke}" fill="none"/>`;
    } else if (role === 'block-storage') {
      shell = `<path d="M${x + 12},${y + 4} H${x + w - 12} L${x + w - 4},${y + 12} V${y + h - 8} L${x + w - 12},${y + h} H${x + 12} L${x + 4},${y + h - 8} V${y + 12} Z" ${attrs}/>`;
      details = `<path d="M${x + w / 2 - 16},${y + 14}l16-8 16 8-16 8z m0 5 16 8 16-8" stroke="${stroke}" fill="none"/>`;
    } else if (role === 'pubsub') {
      shell = `<path d="M${x + 14},${y + 4} H${x + w - 14} L${x + w - 4},${y + 14} V${y + h - 10} L${x + w - 14},${y + h} H${x + 14} L${x + 4},${y + h - 10} V${y + 14} Z" ${attrs}/>`;
      details = `<path d="M${x + 14},${y + 30}h${w - 28}M${x + w / 2 - 13},${y + 17}h13l12-7m-12 7 12 7" stroke="${stroke}" fill="none"/>`;
    } else {
      shell = `<path d="M${x + 4},${y + 11} L${x + w / 2},${y + 3} L${x + w - 4},${y + 11} V${y + h - 23} Q${x + w - 12},${y + h - 10} ${x + w / 2},${y + h - 2} Q${x + 12},${y + h - 10} ${x + 4},${y + h - 23} Z" ${attrs}/>`;
      details = `<path d="M${x + w / 2 - 8},${y + 12}l8-4 8 4v5q0 5-8 9-8-4-8-9z" stroke="${stroke}" fill="none"/>`;
    }
  } else {
    const radius = role === 'mobile' ? 26 : role === 'web' ? 3 : role === 'group' ? 4 : 9;
    shell = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${radius}" ${attrs}/>`;
    if (role === 'web') details = `<path d="M${x},${y + 28}h${w}" stroke="${stroke}"/><g fill="${stroke}"><circle cx="${x + 12}" cy="${y + 14}" r="2"/><circle cx="${x + 21}" cy="${y + 14}" r="2"/><circle cx="${x + 30}" cy="${y + 14}" r="2"/></g>`;
    if (role === 'mobile') details = `<path d="M${x + w / 2 - 22},${y + 15}h44M${x + w / 2 - 28},${y + h - 15}h56" stroke="${stroke}" stroke-width="3" stroke-linecap="round"/>`;
  }
  return `<g data-shape="${role ?? 'generic'}">${shell}${details}</g>`;
}

export function arrowHead(points) {
  const end = points.at(-1);
  const before = points.slice(0, -1).reverse().find(p => p.x !== end.x || p.y !== end.y);
  if (!before) return '';
  const length = Math.hypot(end.x - before.x, end.y - before.y);
  const ux = (end.x - before.x) / length, uy = (end.y - before.y) / length;
  return `M${end.x - ux * 7 - uy * 4},${end.y - uy * 7 + ux * 4} L${end.x},${end.y} L${end.x - ux * 7 + uy * 4},${end.y - uy * 7 - ux * 4}`;
}

export async function layout(model) {
  validate(model);
  if (model.direction === 'auto') {
    const horizontal = await layout({ ...model, direction: 'horizontal' });
    if (horizontal.graph.width <= 1400) return { ...horizontal, direction: 'horizontal' };
    let vertical;
    try { vertical = await layout({ ...model, direction: 'vertical' }); }
    catch { return { ...horizontal, direction: 'horizontal', directionNote: 'A alternativa vertical não pôde ser calculada.' }; }
    // Prefer horizontal unless the alternate view substantially reduces width
    // without producing an excessively tall diagram.
    const compact = vertical.graph.width < horizontal.graph.width * 0.75 &&
      vertical.graph.height <= horizontal.graph.width * 1.25 &&
      vertical.graph.width <= 8000 && vertical.graph.height <= 11600 &&
      Math.max(372, vertical.graph.width) * (vertical.graph.height + 400) <= 12_000_000;
    return { ...(compact ? vertical : horizontal), direction: compact ? 'vertical' : 'horizontal' };
  }
  const metadata = new Map();
  const groups = new Map();
  const envId = '$environment';
  const make = (item, type, typeLabel) => {
    const data = { ...item, type, typeLabel };
    data.content = blocks(data, type === 'node' || type === 'logical-group');
    metadata.set(item.id, data);
    return { id: item.id, width: data.content.width, height: data.content.height };
  };
  const env = make({ id: envId, name: model.environment }, 'node', 'Ambiente de implantação');
  env.children = [];
  groups.set(env.id, env);
  for (const item of model.nodes) {
    const group = make(item, 'node', 'Nó de implantação');
    group.children = [];
    groups.set(item.id, group);
  }
  for (const item of model.nodes) groups.get(item.parent ?? envId).children.push(groups.get(item.id));
  const logical = new Map();
  for (const item of model.instances) {
    let parent = groups.get(item.parent);
    if (item.group) {
      // Encode both ID lengths so pairs such as ("host-a", "b") and
      // ("host", "a-b") cannot share an internal layout node.
      const key = `$logical-${item.parent.length}-${item.parent}-${item.group.length}-${item.group}`;
      if (!logical.has(key)) {
        const def = model.groups.find(g => g.id === item.group);
        const box = make({ ...def, id: key, logicalGroup: def.id }, 'logical-group', 'Agrupamento lógico · ' + groupLabel(def));
        box.children = []; logical.set(key, box); groups.set(key, box); parent.children.push(box);
      }
      parent = logical.get(key);
    }
    parent.children.push(make(item, 'instance', item.kind === 'system' ? 'Instância de sistema' : 'Instância de contêiner'));
  }
  for (const [id, group] of groups) {
    const top = metadata.get(id).content.height;
    group.layoutOptions = {
      'elk.padding': `[top=${top},left=20,bottom=20,right=20]`,
      'elk.nodeSize.constraints': 'MINIMUM_SIZE',
      'elk.nodeSize.minimum': `(${WIDTH + 40},${top + 30})`
    };
  }
  const children = [...(model.people ?? []).map(item => make({ ...item, role: 'user' }, 'person', 'Pessoa')), env, ...(model.externals ?? []).map(item => make(item, 'external', 'Dependência externa'))];
  const edges = model.relationships.map((rel, i) => {
    const lines = [...wrap(rel.label, 180, 12), ...wrap(rel.technology, 180, 12), ...(rel.status ? [rel.status] : [])];
    return {
      id: `$edge${i}`, sources: [rel.from], targets: [rel.to],
      labels: [{ text: lines.join('\n'), width: Math.max(...lines.map(line => textWidth(line, 12))) + 12, height: lines.length * 17 + 8 }]
    };
  });
  const elk = new ELK();
  const graph = await elk.layout({ id: '$root', children, edges, layoutOptions: {
      'elk.algorithm': 'layered', 'elk.direction': model.direction === 'vertical' ? 'DOWN' : 'RIGHT', 'elk.edgeRouting': 'ORTHOGONAL',
      'elk.hierarchyHandling': 'INCLUDE_CHILDREN', 'elk.padding': '[top=16,left=16,bottom=16,right=16]',
      'elk.spacing.nodeNode': '36', 'elk.layered.spacing.nodeNodeBetweenLayers': '58',
      'elk.spacing.edgeNode': '22', 'elk.spacing.edgeLabel': '10',
      'elk.layered.nodePlacement.strategy': 'NETWORK_SIMPLEX',
      'elk.layered.considerModelOrder.strategy': 'NODES_AND_EDGES',
      'elk.randomSeed': '1'
    } });
  const normalize = node => {
    for (const edge of node.edges ?? []) for (const section of edge.sections ?? []) {
      const points = [section.startPoint, ...(section.bendPoints ?? []), section.endPoint];
      for (let i = 1; i < points.length; i++) {
        const prev = points[i - 1], point = points[i];
        // ELK compound routing can introduce subpixel drift at hierarchy boundaries.
        if (Math.abs(point.x - prev.x) < 1) point.x = prev.x;
        else if (Math.abs(point.y - prev.y) < 1) point.y = prev.y;
        else throw new Error('Layout não produziu rota ortogonal; simplifique as relações deste escopo.');
      }
    }
    for (const child of node.children ?? []) normalize(child);
  };
  normalize(graph);
  return { graph, metadata };
}

export async function render(model) {
  const { graph, metadata, direction, directionNote } = await layout(model);
  const titleLines = wrap(model.title, Math.max(graph.width, 340) - 32, 20, 700);
  const summaryLines = wrap(model.summary, Math.max(graph.width, 372) - 32, 13);
  const header = 46 + titleLines.length * 25 + summaryLines.length * 18;
  const width = Math.ceil(Math.max(graph.width, 372));
  const footer = wrap('nodiagranm 0.2.0 · C4 implantação · setas indicam direção, não sequência', width - 32, 10);
  const legend = [];
  const genericNames = { node: 'Nó / ambiente', instance: 'Instância', external: 'Dependência externa', 'logical-group': 'Grupo lógico (tracejado)' };
  for (const role of new Set([...metadata.values()].map(item => item.role ?? item.type))) legend.push({ role, name: roles[role] ?? genericNames[role] });
  for (const key of new Set([...model.nodes, ...model.instances, ...(model.externals ?? []), ...(model.people ?? [])].flatMap(item => item.icons ?? []))) legend.push({ key, name: technologyIconName(key) });
  for (const status of new Set([...model.nodes, ...model.instances, ...(model.externals ?? []), ...(model.people ?? []), ...model.relationships].map(item => item.status).filter(Boolean))) legend.push({ status, name: status });
  const legendColumns = Math.max(1, Math.floor((width - 32) / 210));
  const legendRows = [];
  for (let i = 0; i < legend.length; i += legendColumns) {
    const entries = legend.slice(i, i + legendColumns).map(entry => ({ ...entry, lines: wrap(entry.name, 170, 11) }));
    legendRows.push({ entries, height: Math.max(32, ...entries.map(entry => entry.lines.length * 14 + 12)) });
  }
  const legendHeight = legend.length ? 30 + legendRows.reduce((sum, row) => sum + row.height, 0) : 0;
  const height = Math.ceil(graph.height + header + 20 + footer.length * 15 + legendHeight);
  if (width * height > 12_000_000 || width > 8000 || height > 12000) throw new InputError('Diagrama excede a área segura de PNG; divida por escopo.');
  const shapes = [], arrows = [], headers = [], labels = [];
  const origins = new Map();
  const locate = (node, ox, oy) => {
    const origin = { x: ox + (node.x ?? 0), y: oy + (node.y ?? 0) };
    origins.set(node.id, origin);
    for (const child of node.children ?? []) locate(child, origin.x, origin.y);
  };
  locate(graph, 0, header);
  const draw = (node, ox, oy, depth = 0) => {
    const x = ox + (node.x ?? 0), y = oy + (node.y ?? 0);
    if (node.id !== '$root') {
      const item = metadata.get(node.id);
      const group = item.type === 'node' || item.type === 'logical-group';
      const palette = { web: ['#f0f6ff', '#2879d8'], mobile: ['#f0faf6', '#23836b'], queue: ['#fff6e9', '#db861b'], database: ['#f6f2fc', '#8056af'], cache: ['#eef8f5', '#23836b'], storage: ['#f2f7fd', '#3e78ad'],
        'data-grid': ['#f2f5fc', '#516cb0'], filesystem: ['#fff8ed', '#a96c19'], network: ['#eef7fb', '#307a9a'], security: ['#f6f2fa', '#78599d'],
        'event-stream': ['#fff4ee', '#b35b31'], pubsub: ['#f0f8f6', '#23745f'], 'block-storage': ['#f1f5fa', '#486b93'] };
      const fill = group ? ['#f4f8fb', '#f1f8f5', '#f3f5fa', '#f6f3fa'][depth % 4] : palette[item.role]?.[0] ?? (item.type === 'external' ? '#fff6e8' : '#ffffff');
      const stroke = item.status ? colors[item.status] : group ? '#93afa7' : palette[item.role]?.[1] ?? '#6c8ba1';
      if (!group) shapes.push(`<g data-depth="extrusion" transform="translate(5,6)">${elementShape(item.role, x, y, node.width, node.height, '#c8d4df', '#8296a8')}</g>`);
      shapes.push(elementShape(group ? 'group' : item.role, x, y, node.width, node.height, fill, stroke, item.status === 'proposto' || item.type === 'external' || item.type === 'logical-group'));
      const foreground = group ? headers : shapes;
      const inset = !group && item.role === 'queue' ? 32 : 16;
      // Cover only the text area, keeping the connection visible alongside the header.
      if (group) headers.push(`<rect x="${x + 8}" y="${y + 8}" width="${WIDTH - 8}" height="${item.content.height - 16}" rx="4" fill="${fill}"/>`);
      const mark = item.content.headerIcon;
      if (item.type !== 'logical-group') foreground.push(mark.key
        ? logo(mark.key, x + mark.x, y + mark.y, mark.width)
        : icon(item.role ?? item.type, x + mark.x, y + mark.y));
      for (const badge of item.content.badges) {
        const bx = x + inset + badge.x, by = y + badge.y;
        foreground.push(`<g data-technology-badge="${badge.key}"><rect x="${bx}" y="${by}" width="${badge.width}" height="24" rx="4" fill="#ffffff" stroke="#c0cdda"/>${logo(badge.key, bx + 5, by + 3, 18)}${textLines([badge.label], bx + 27, by + 16, 11, '#20364b')}</g>`);
      }
      for (const section of item.content.sections) foreground.push(textLines(section.lines, x + section.x, y + section.y + section.size - 2, section.size, section.weight === 700 ? (group ? '#23745f' : stroke) : section.color, '', section.lineHeight, section.weight));
    }
    for (const edge of node.edges ?? []) {
      // ELK keeps cross-hierarchy edges at root but coordinates in edge.container.
      const origin = origins.get(edge.container ?? node.id);
      const rel = model.relationships[Number(edge.id.slice(5))];
      const color = colors[rel.status] ?? '#5a7081';
      const edges = edge.sections ?? [];
      edges.forEach((section, i) => {
        const points = [section.startPoint, ...(section.bendPoints ?? []), section.endPoint];
        const absolute = points.map(point => ({ x: origin.x + point.x, y: origin.y + point.y }));
        arrows.push(`<path d="${absolute.map((point, j) => `${j ? 'L' : 'M'}${point.x},${point.y}`).join(' ')}" fill="none" stroke="${color}" stroke-width="1.5" ${rel.status === 'proposto' ? 'stroke-dasharray="5 4"' : ''}/>`);
        if (i === edges.length - 1) arrows.push(`<path data-arrow="${edge.id}" d="${arrowHead(absolute)}" fill="none" stroke="${color}" stroke-width="1.5"/>`);
      });
      for (const label of edge.labels ?? []) {
        const lx = origin.x + label.x, ly = origin.y + label.y;
        labels.push(`<rect x="${lx}" y="${ly}" width="${label.width}" height="${label.height}" rx="4" fill="#ffffff" fill-opacity="0.96"/>`);
        labels.push(textLines(label.text.split('\n'), lx + 6, ly + 16, 12, color));
      }
    }
    for (const child of node.children ?? []) draw(child, x, y, depth + 1);
  };
  draw(graph, 0, header);
  const legendY = header + graph.height + 18;
  let rowY = legendY + 20;
  const legendSvg = legendRows.map(row => {
    const content = row.entries.map((entry, i) => {
    const x = 16 + i * 210, y = rowY;
    const statusSymbol = `<rect x="${x}" y="${y}" width="16" height="10" fill="none" stroke="${colors[entry.status]}" ${entry.status === 'proposto' ? 'stroke-dasharray="3 2"' : ''}/>`;
    const symbol = entry.key ? logo(entry.key, x, y - 5, 22) : entry.role ? icon(entry.role, x, y - 3) : statusSymbol;
    return symbol + textLines(entry.lines, x + 30, y + 11, 11, '#526578', '', 14);
    }).join('');
    rowY += row.height;
    return content;
  }).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    <rect width="100%" height="100%" fill="#ffffff"/>
    <rect width="100%" height="4" fill="#103c50"/>
    <g font-family="Source Sans 3 Semibold" font-weight="600">
    ${textLines(['DIAGRAMA DE IMPLANTAÇÃO'], 16, 24, 12, '#2879d8')}
    ${textLines(titleLines, 16, 52, 20, '#20364b', '', 25, 700)}
    ${textLines(summaryLines, 16, 52 + titleLines.length * 25, 13, '#526578')}
    ${shapes.join('')}${arrows.join('')}${headers.join('')}${labels.join('')}
    ${legend.length ? textLines(['Legenda'], 16, legendY + 5, 11, '#526578') : ''}${legendSvg}
    ${textLines(footer, 16, height - 14 - (footer.length - 1) * 15, 10, '#526578')}
    </g></svg>`;
  const png = new Resvg(svg, { font: { fontFiles: [FONT, BOLD_FONT], loadSystemFonts: false, defaultFontFamily: 'Source Sans 3 Semibold' }, fitTo: { mode: 'zoom', value: 1.5 } }).render().asPng();
  const warnings = width > 1350 ? ['Diagrama amplo: abra o PNG em resolução original para conferir os detalhes.'] : [];
  if (direction) warnings.push(`Direção automática selecionada: ${direction}.`);
  if (directionNote) warnings.push(directionNote);
  return { png, svg, graph, width, height, warnings };
}
