import { readFile, realpath, stat } from 'node:fs/promises';
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';
import { registerLocalTechnologyIcon, technologyIcons, localIconForCard } from './catalog.js';
import { InputError } from './model.js';
import { technologyCards } from '../data/technology-cards.js';

const fail = message => { throw new InputError(`Pacote local de ícones. ${message}`); };
const tags = new Set(['svg', 'g', 'path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'defs', 'linearGradient', 'radialGradient', 'stop', 'clipPath', 'mask', 'pattern', 'use', 'title', 'desc']);
const attributes = new Set(['xmlns', 'xmlns:xlink', 'version', 'viewBox', 'width', 'height', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'r', 'rx', 'ry', 'd', 'points', 'fill', 'fill-rule', 'fill-opacity', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'stroke-miterlimit', 'stroke-opacity', 'opacity', 'transform', 'id', 'offset', 'stop-color', 'stop-opacity', 'gradientUnits', 'gradientTransform', 'spreadMethod', 'clip-path', 'clip-rule', 'clipPathUnits', 'mask', 'maskUnits', 'patternUnits', 'patternTransform', 'preserveAspectRatio', 'href', 'xlink:href']);
const paintProperties = new Set(['fill', 'fill-rule', 'fill-opacity', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'stroke-opacity', 'opacity', 'stop-color', 'stop-opacity', 'clip-rule']);
function paintDeclarations(text) {
  const result = new Map();
  for (const declaration of text.split(';').map(value => value.trim()).filter(Boolean)) {
    const match = /^([a-z-]+)\s*:\s*([#\w.%(),\s-]+)$/u.exec(declaration);
    if (!match || !paintProperties.has(match[1]) || /(?:url|expression)\s*\(/iu.test(match[2])) fail('Estilo SVG não permitido.');
    result.set(match[1], match[2].trim());
  }
  return result;
}
// Expand only simple, local paint classes. No CSS is passed to the renderer.
function expandPaintStyles(input) {
  const rules = [];
  const svg = input.replace(/<style>([\s\S]*?)<\/style>/gu, (_, css) => {
    let cursor = 0;
    for (const rule of css.matchAll(/\.([A-Za-z_][\w-]*)\s*\{([^{}]*)\}/gu)) {
      if (css.slice(cursor, rule.index).trim()) fail('Seletor CSS não permitido.');
      cursor = rule.index + rule[0].length;
      rules.push({ name: rule[1], paint: paintDeclarations(rule[2]) });
    }
    if (css.slice(cursor).trim() || rules.length > 256) fail('Folha de estilo SVG não permitida.');
    return '';
  });
  return svg.replace(/<([A-Za-z][\w:-]*)([^<>]*?)(\/?)>/gu, (tag, name, raw, closed) => {
    const classes = [], inline = new Map();
    raw = raw.replace(/\s+(class|style)\s*=\s*(?:"([^"]*)"|'([^']*)')/gu, (_, key, a, b) => {
      const value = a ?? b;
      if (key === 'class') classes.push(...value.trim().split(/\s+/u));
      else for (const [property, paint] of paintDeclarations(value)) inline.set(property, paint);
      return '';
    });
    if (!classes.length && !inline.size) return tag;
    if (classes.some(value => !rules.some(rule => rule.name === value))) fail('Classe SVG desconhecida.');
    const paint = new Map();
    for (const rule of rules) if (classes.includes(rule.name)) for (const [key, value] of rule.paint) paint.set(key, value);
    for (const [key, value] of inline) paint.set(key, value);
    for (const [key, value] of paint) {
      raw = raw.replace(new RegExp(`\\s+${key}\\s*=\\s*(?:"[^"]*"|'[^']*')`, 'gu'), '');
      raw += ` ${key}="${value}"`;
    }
    return `<${name}${raw}${closed}>`;
  });
}

// Accept a small, self-contained SVG subset. Scripts, CSS and external resources
// are never passed to the renderer. The original file is never modified.
export function validateLocalSvg(input) {
  const svg = expandPaintStyles(input.replace(/^\s*<\?xml\s[^?]*\?>/u, '').replace(/<!--[\s\S]*?-->/gu, '').trim());
  if (!svg || /[&\x00-\x08\x0B\x0C\x0E-\x1F]/u.test(svg)) fail('SVG contém entidades ou caracteres não permitidos.');
  const stack = [], ids = new Set(), references = [];
  let position = 0, roots = 0, count = 0;
  for (const token of svg.matchAll(/<[^>]*>|[^<]+/gu)) {
    if (token.index !== position) fail('SVG malformado.');
    const value = token[0]; position += value.length;
    if (!value.startsWith('<')) {
      if (value.trim() && !['title', 'desc'].includes(stack.at(-1))) fail('Texto fora de title/desc no SVG.');
      continue;
    }
    const closing = /^<\/([A-Za-z][\w:-]*)\s*>$/u.exec(value);
    if (closing) {
      if (stack.pop() !== closing[1]) fail('Fechamento de elemento SVG inválido.');
      continue;
    }
    const opening = /^<([A-Za-z][\w:-]*)([\s\S]*?)(\/?)>$/u.exec(value);
    if (!opening || !tags.has(opening[1]) || ++count > 2000) fail('Elemento SVG não permitido.');
    const [, tag, raw, selfClosing] = opening;
    if (!stack.length && (tag !== 'svg' || selfClosing || ++roots !== 1) || stack.length && tag === 'svg') fail('Esperado um único elemento svg com conteúdo.');
    if (stack.length >= 32) fail('SVG excede a profundidade permitida.');
    let cursor = 0, hasViewBox = false;
    const seen = new Set();
    const attr = /\s+([A-Za-z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/gu;
    for (const match of raw.matchAll(attr)) {
      if (match.index !== cursor) fail('Atributo SVG malformado.');
      cursor += match[0].length;
      const key = match[1], content = match[2] ?? match[3];
      if (!attributes.has(key) || seen.has(key) || /[<>"'\\\x00-\x1F]/u.test(content)) fail(`Atributo SVG não permitido: ${key}.`);
      seen.add(key);
      if (key === 'xmlns' && content !== 'http://www.w3.org/2000/svg' || key === 'xmlns:xlink' && content !== 'http://www.w3.org/1999/xlink') fail('Namespace SVG inválido.');
      if (key === 'version' && !['1.0', '1.1'].includes(content)) fail('Versão SVG inválida.');
      if (key === 'href' || key === 'xlink:href') {
        if (seen.has(key === 'href' ? 'xlink:href' : 'href')) fail('Referência SVG duplicada.');
        if (!/^#[A-Za-z_][\w.-]*$/u.test(content)) fail('Referência SVG externa não permitida.');
        references.push(content.slice(1));
      } else if (!['xmlns', 'xmlns:xlink'].includes(key) && /url\s*\(/iu.test(content)) {
        if (!/^url\(#[A-Za-z_][\w.-]*\)$/u.test(content)) fail('URL externa no SVG.');
        references.push(content.slice(5, -1));
      }
      if (key === 'id') {
        if (!/^[A-Za-z_][\w.-]*$/u.test(content) || ids.has(content)) fail('ID SVG inválido ou repetido.');
        ids.add(content);
      }
      if (key === 'viewBox' && tag === 'svg') {
        const values = content.trim().split(/[\s,]+/u).map(Number);
        if (values.length !== 4 || values.some(n => !Number.isFinite(n)) || values[2] <= 0 || values[3] <= 0) fail('viewBox inválido.');
        hasViewBox = true;
      }
    }
    if (raw.slice(cursor).trim() || tag === 'svg' && !hasViewBox) fail('SVG precisa de atributos válidos e viewBox.');
    if (!selfClosing) stack.push(tag);
  }
  if (position !== svg.length || stack.length || roots !== 1 || references.some(id => !ids.has(id))) fail('SVG incompleto ou com referência ausente.');
  return svg.replace(/<[^>]*>/gu, tag => tag.replace(/\s+([A-Za-z_:][\w:.-]*)\s*=\s*(['"])(.*?)\2/gu,
    (_, key, quote, value) => ` ${key === 'xlink:href' ? 'href' : key}="${value}"`));
}

const validUrl = value => {
  try { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password; }
  catch { return false; }
};
const shortText = (value, max) => typeof value === 'string' && value.trim().length > 0 && value.length <= max && !/[\x00-\x1F\x7F]/u.test(value);
const fields = (value, allowed) => value && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).every(key => allowed.includes(key));

export async function loadLocalIconPack(manifestPath) {
  const path = await realpath(resolve(manifestPath));
  if ((await stat(path)).size > 256 * 1024) fail('Manifesto excede 256 KiB.');
  let manifest;
  try { manifest = JSON.parse(await readFile(path, 'utf8')); } catch { fail('Manifesto JSON inválido.'); }
  if (!fields(manifest, ['version', 'icons']) || manifest.version !== 1 || !Array.isArray(manifest.icons) || !manifest.icons.length || manifest.icons.length > 100) fail('Use version 1 e de 1 a 100 ícones.');
  const root = await realpath(dirname(path)), pending = [], keys = new Set(), cards = new Set();
  const knownCards = new Set(technologyCards.map(card => card.id));
  for (const entry of manifest.icons) {
    if (!fields(entry, ['id', 'name', 'file', 'cardId', 'scope', 'sourceUrl', 'termsUrl', 'notice'])) fail('Campo desconhecido no ícone.');
    if (!entry || !/^local-[a-z0-9][a-z0-9-]{0,57}$/u.test(entry.id ?? '') || keys.has(entry.id) || Object.hasOwn(technologyIcons, entry.id)) fail('ID inválido ou duplicado. Use local-nome.');
    if (!shortText(entry.name, 80) || !shortText(entry.notice, 300) || !validUrl(entry.sourceUrl) || !validUrl(entry.termsUrl)) fail('Informe name, notice, sourceUrl e termsUrl HTTPS para cada ícone.');
    if (entry.cardId !== undefined || entry.scope !== undefined) {
      if (!knownCards.has(entry.cardId) || cards.has(entry.cardId) || localIconForCard(entry.cardId) || !['product', 'vendor', 'family'].includes(entry.scope)) fail('cardId deve ser uma ficha existente e única, com scope product, vendor ou family.');
      cards.add(entry.cardId);
    }
    if (!shortText(entry.file, 200) || isAbsolute(entry.file) || !entry.file.toLowerCase().endsWith('.svg')) fail('file deve ser um SVG relativo ao manifesto.');
    const file = await realpath(resolve(root, entry.file));
    const rel = relative(root, file);
    if (!rel || rel === '..' || rel.startsWith('..' + sep) || isAbsolute(rel)) fail('O SVG deve ficar dentro da pasta do manifesto.');
    const info = await stat(file);
    if (!info.isFile() || info.size > 128 * 1024) fail('SVG deve ser arquivo de até 128 KiB.');
    const svg = validateLocalSvg(await readFile(file, 'utf8'));
    keys.add(entry.id);
    pending.push({ svg, metadata: { id: entry.id, name: entry.name, file: entry.file, source: 'local-user', category: 'local', tags: [], ...(entry.cardId ? { cardId: entry.cardId, scope: entry.scope } : {}), sourceDetails: { sourceUrl: entry.sourceUrl, termsUrl: entry.termsUrl, notice: entry.notice } } });
  }
  for (const { metadata, svg } of pending) registerLocalTechnologyIcon(metadata, svg);
}
