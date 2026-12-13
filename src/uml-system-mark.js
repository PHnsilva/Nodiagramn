import { readTechnologyIcon } from './catalog.js';
import { systemIcons } from './uml-systems.js';
import { umlWrap } from './uml-type.js';

const escape = value => String(value).replace(/[&<>"']/gu, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]);
export function systemCaption(system, width, icons) {
  if (!system) return undefined;
  const marked = icons && Boolean(system.icon || system.mark);
  const lines = umlWrap(system.name + (system.external ? ' · externo' : ''), width - (marked ? 32 : 0), 12);
  return { system, marked, lines, width, height: Math.max(marked ? 24 : 0, lines.length * 17) + 12 };
}
export function systemMark(caption, x, y, color, occurrence) {
  if (!caption) return '';
  const { system, marked, lines } = caption;
  let symbol = '';
  if (marked && system.icon) {
    const prefix = `system-${occurrence}-`;
    let svg = readTechnologyIcon(system.icon).replace(/<\?xml[^>]*\?>/giu, '').replace(/<!doctype[^>]*>/giu, '')
      .replace(/id="([^"]+)"/gu, (_, id) => `id="${prefix}${id}"`)
      .replace(/url\(\s*#([^)\s]+)\s*\)/gu, (_, id) => `url(#${prefix}${id})`)
      .replace(/((?:xlink:)?href)=(['"])#([^'"]+)\2/giu, (_, attribute, quote, id) => `${attribute}=${quote}#${prefix}${id}${quote}`);
    svg = svg.replace(/<svg\b[^>]*>/u, root => {
      const viewBox = root.match(/viewBox=(['"])(.*?)\1/u)?.[2] ?? '0 0 128 128';
      const retained = root.slice(4, -1).replace(/\s+(?:x|y|width|height|viewBox)=(?:"[^"]*"|'[^']*')/giu, '');
      return `<svg x="${x}" y="${y}" width="24" height="24" viewBox="${viewBox}"${retained}>`;
    });
    symbol = svg;
  } else if (marked && system.mark) {
    symbol = `<rect x="${x}" y="${y}" width="24" height="24" rx="5" fill="#315b83"/><text x="${x + 12}" y="${y + 16}" text-anchor="middle" font-family="Inter SemiBold" font-size="${system.mark.length > 2 ? 9 : 11}" font-weight="600" fill="white">${escape(system.mark)}</text>`;
  }
  const dx = marked ? 32 : 0;
  const label = lines.map((line, i) => `<text x="${x + dx}" y="${y + 15 + i * 17}" font-family="Inter SemiBold" font-weight="600" font-size="12" fill="#526479">${escape(line)}</text>`).join('');
  return `<g data-system-caption="${system.id}">${symbol}${label}</g>`;
}
