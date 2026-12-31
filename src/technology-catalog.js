import baseIconIndex from '../data/icon-index.json' with { type: 'json' };
import { gameIcons, gameSymbols } from '../data/game-icons.js';
import { technologyCards } from '../data/technology-cards.js';
import iconSources from '../data/icon-sources.json' with { type: 'json' };
import { InputError } from './model.js';
import { localTechnologyIcons, localIconForCard, technologyIconName } from './catalog.js';

const iconIndex = [...baseIconIndex, ...gameIcons, ...gameSymbols];

const normalize = value => String(value ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/gu, '')
  .toLowerCase().replace(/[^a-z0-9]+/gu, ' ').trim();
const stopWords = new Set(['a','as','ao','aos','com','da','das','de','do','dos','e','em','for','how','is','me','na','nas','no','nos','o','os','para','por','que','the','um','uma','what','when','where','which']);
const tokens = value => [...new Set(normalize(value).split(/\s+/u).filter(token => token.length > 1 && !stopWords.has(token))
  .map(token => token.length > 5 && token.endsWith('s') && !token.endsWith('ss') ? token.slice(0, -1) : token))];
const cardsById = new Map(technologyCards.map(card => [card.id, card]));
const iconsById = new Map(iconIndex.map(icon => [icon.id, icon]));
const allIcons = () => [...iconIndex, ...localTechnologyIcons()];
const cardsByIcon = new Map();
let indexedLocalCount = -1;
function iconCards() {
  const count = localTechnologyIcons().length;
  if (count !== indexedLocalCount) {
    cardsByIcon.clear();
    for (const card of technologyCards) {
      const key = localIconForCard(card.id)?.id ?? card.iconKey;
      if (!key) continue;
      if (!cardsByIcon.has(key)) cardsByIcon.set(key, []);
      cardsByIcon.get(key).push(card);
    }
    indexedLocalCount = count;
  }
  return cardsByIcon;
}

function parseSearch(args, start, defaultKind) {
  const query = [];
  let limit = 8, kind = defaultKind, category, json = false, details = false;
  for (let i = start; i < args.length; i++) {
    const argument = args[i];
    if (argument === '--json' && !json) json = true;
    else if (argument === '--details' && !details) details = true;
    else if (argument === '--limit') {
      const raw = args[++i];
      if (!raw || !/^\d+$/u.test(raw)) throw new InputError('--limit: informe um número entre 1 e 20.');
      limit = Number(raw);
      if (limit < 1 || limit > 20) throw new InputError('--limit: o máximo é 20.');
    } else if (argument === '--kind') {
      kind = args[++i];
      if (!['decisions', 'icons', 'all'].includes(kind)) throw new InputError('--kind: use decisions, icons ou all.');
    } else if (argument === '--category') {
      category = normalize(args[++i]);
      if (!category) throw new InputError('--category: informe a categoria; consulte "catalog categories".');
    } else if (argument.startsWith('-')) throw new InputError(`Opção desconhecida: ${argument}.`);
    else query.push(argument);
  }
  const text = query.join(' ').trim();
  if (!text) throw new InputError('Informe termos para a busca do catálogo.');
  return { query: text, limit, kind, category, json, details };
}

function scoreEntry(entry, query, type, associated = '') {
  const words = tokens(query), needle = words.join(' ');
  const nameWords = new Set(tokens(entry.name)), idWords = new Set(tokens(entry.id));
  const tagWords = new Set(tokens([...(entry.tags ?? []), entry.category ?? ''].join(' ')));
  const detailWords = new Set(tokens([entry.summary, entry.whenToConsider, entry.architectureFit, entry.tradeoffs, entry.description, associated].join(' ')));
  const name = [...nameWords].join(' '), id = [...idWords].join(' ');
  let score = 0;
  if (name === needle || id === needle) score += 60;
  if (name.includes(needle) || id.includes(needle)) score += 20;
  for (const word of words) {
    if (nameWords.has(word) || idWords.has(word)) score += 10;
    else if (tagWords.has(word)) score += 5;
    else if (detailWords.has(word)) score += type === 'decision' ? 2 : 1;
  }
  const matchCount = words.filter(word => nameWords.has(word) || idWords.has(word) || tagWords.has(word) || detailWords.has(word)).length;
  const phraseIn = text => ` ${text} `.includes(` ${needle} `);
  const matched = words.length > 0 && (matchCount === words.length || phraseIn(name) || phraseIn(id));
  return { score, matched };
}

function iconMatches(query) {
  return allIcons().map(original => {
    const icon = { ...original, name: technologyIconName(original.id) ?? original.name };
    const cards = iconCards().get(icon.id) ?? [];
    const associated = cards.flatMap(card => [card.name, card.summary, card.whenToConsider, ...(card.tags ?? [])]).join(' ');
    return { icon, cards, ...scoreEntry(icon, query, 'icon', associated) };
  }).filter(result => result.matched)
    .sort((a, b) => b.score - a.score || a.icon.name.localeCompare(b.icon.name, 'pt-BR') || a.icon.id.localeCompare(b.icon.id));
}

function decisionMatches(query) {
  return technologyCards.map(card => ({ card, ...scoreEntry(card, query, 'decision') }))
    .filter(result => result.matched)
    .sort((a, b) => b.score - a.score || a.card.name.localeCompare(b.card.name, 'pt-BR') || a.card.id.localeCompare(b.card.id));
}

function compactCard(card, details = false) {
  const local = localIconForCard(card.id);
  const result = { kind: 'decision', id: card.id, name: card.name, category: card.category, summary: card.summary,
    diagramRole: card.diagramRole, iconKey: local?.id ?? card.iconKey ?? null, iconScope: local?.scope ?? card.iconScope ?? null, tags: card.tags };
  return details ? { ...result, whenToConsider: card.whenToConsider, architectureFit: card.architectureFit,
    tradeoffs: card.tradeoffs, costModel: card.costModel, costFactors: card.costFactors,
    docsUrl: card.docsUrl, pricingUrl: card.pricingUrl, licenseUrl: card.licenseUrl,
    ...(card.technologyKind ? { technologyKind: card.technologyKind, compatibility: card.compatibility, license: card.license } : {}) } : result;
}
function compactIcon(icon, cards) {
  return { kind: 'icon', id: icon.id, name: icon.name, category: icon.category, source: icon.source,
    file: icon.file, architectureCards: cards.map(card => card.id).slice(0, 6), tags: icon.tags };
}

function search(args, start, defaultKind) {
  const options = parseSearch(args, start, defaultKind);
  const results = [];
  if (options.kind !== 'icons') for (const { card, score } of decisionMatches(options.query)) {
    if (!options.category || normalize(card.category) === options.category) results.push({ score, value: compactCard(card, options.details) });
  }
  if (options.kind !== 'decisions') for (const { icon, cards, score } of iconMatches(options.query)) {
    if (!options.category || normalize(icon.category) === options.category) results.push({ score, value: compactIcon(icon, cards) });
  }
  results.sort((a, b) => b.score - a.score || a.value.name.localeCompare(b.value.name, 'pt-BR') || a.value.id.localeCompare(b.value.id));
  const selected = results.slice(0, options.limit).map(result => result.value);
  if (options.json) console.log(JSON.stringify(selected));
  else if (!selected.length) console.log('Nenhum resultado. Tente o nome, uma categoria ou um termo de uso.');
  else for (const item of selected) console.log(`${item.id} · ${item.name} [${item.category}] — ${item.summary ?? item.source}`);
}

function cardDetail(card) {
  const local = localIconForCard(card.id);
  const icon = local ?? (card.iconKey ? iconsById.get(card.iconKey) : undefined);
  const source = icon?.sourceDetails ?? (icon ? iconSources[icon.source] : undefined);
  return { ...card, ...(local ? { iconKey: local.id, iconScope: local.scope } : {}), icon: icon ? { id: icon.id, name: icon.name, file: icon.file, source: icon.source, terms: source } : undefined };
}
function iconDetail(icon) {
  const cards = iconCards().get(icon.id) ?? [];
  return { ...icon, name: technologyIconName(icon.id) ?? icon.name, architectureCards: cards.map(card => card.id), sourceDetails: icon.sourceDetails ?? iconSources[icon.source] };
}

function show(id, json, visualOnly = false) {
  const card = cardsById.get(id);
  const icon = iconsById.get(id) ?? localTechnologyIcons().find(entry => entry.id === id);
  if (!visualOnly && card) {
    const value = cardDetail(card);
    if (json) console.log(JSON.stringify(value));
    else {
      console.log(`${value.name} [${value.category}]`);
      console.log(value.summary);
      if (value.technologyKind) console.log("Tipo: " + value.technologyKind + "; compatibilidade: " + value.compatibility + "; licença: " + value.license);
      console.log(`Considere: ${value.whenToConsider}`);
      console.log(`Encaixe: ${value.architectureFit}`);
      console.log(`Limitações: ${value.tradeoffs}`);
      console.log(`Custo: ${value.costModel}; fatores: ${value.costFactors.join(', ')}.`);
      console.log(`Documentação: ${value.docsUrl}`);
      if (value.pricingUrl) console.log(`Preços: ${value.pricingUrl}`);
      if (value.licenseUrl) console.log(`Licença/termos: ${value.licenseUrl}`);
      if (value.icon) console.log(`Ícone ${value.iconScope === 'semantic' ? 'semântico' : value.iconScope === 'vendor' ? 'do fornecedor' : value.iconScope === 'family' ? 'da família tecnológica' : 'do produto'}: ${value.icon.id} (${value.icon.source}); selecione explicitamente em icons.`);
      if (value.icon?.terms?.notice) console.log(`Aviso do ícone: ${value.icon.terms.notice}`);
    }
    return;
  }
  if (icon) {
    const value = iconDetail(icon);
    if (json) console.log(JSON.stringify(value));
    else {
      console.log(`${value.name} · ${value.id} [ícone visual]`);
      console.log(`Arquivo local: ${value.file}`);
      console.log(`Fonte: ${value.source} ${value.sourceDetails.version ?? ''}`.trim());
      console.log(`Termos: ${value.sourceDetails.termsUrl ?? value.sourceDetails.licenseUrl ?? 'consulte a documentação de origem'}`);
      if (value.sourceDetails.notice) console.log(`Aviso: ${value.sourceDetails.notice}`);
      console.log(value.architectureCards.length ? `Fichas relacionadas: ${value.architectureCards.slice(0, 6).join(', ')}` : 'Sem ficha arquitetural revisada; a marca não é uma recomendação de arquitetura.');
    }
    return;
  }
  throw new InputError(`ID "${id}" não encontrado; pesquise com "nodiagranm catalog search" ou "nodiagranm catalog icons search".`);
}

function categories(visual, json) {
  const groups = new Map();
  for (const entry of visual ? allIcons() : technologyCards) groups.set(entry.category, (groups.get(entry.category) ?? 0) + 1);
  const result = [...groups].map(([category, count]) => ({ category, count })).sort((a, b) => a.category.localeCompare(b.category, 'pt-BR'));
  if (json) console.log(JSON.stringify(result));
  else for (const item of result) console.log(`${item.category}: ${item.count}`);
}

export function technologyCatalogCommand(args) {
  if (!args.length || ['--help', '-h'].includes(args[0])) {
    console.log('Uso: nodiagranm catalog search TERMOS [--kind decisions|icons|all] [--category ID] [--limit 8] [--details] [--json]\n     nodiagranm catalog show ID [--json]\n     nodiagranm catalog categories [--json]\n     nodiagranm catalog icons search TERMOS [--category ID] [--limit 8] [--json]\n     nodiagranm catalog icons show ID [--json]\nA busca devolve até 8 itens por padrão; limite máximo: 20. --details inclui encaixe, limitações, custos e links nas fichas de decisão. Ícones não equivalem a recomendações.');
    return;
  }
  const [section, action, ...rest] = args;
  if (section === 'search') return search(args, 1, 'decisions');
  if (section === 'show') {
    const json = rest.includes('--json');
    const id = action;
    if (!id || rest.some(arg => arg !== '--json')) throw new InputError('Use catalog show ID [--json].');
    return show(id, json);
  }
  if (section === 'categories') {
    if (action && action !== '--json' || rest.length) throw new InputError('Use catalog categories [--json].');
    return categories(false, action === '--json');
  }
  if (section === 'icons' && action === 'search') return search(args, 2, 'icons');
  if (section === 'icons' && action === 'show') {
    const id = rest[0], json = rest[1] === '--json';
    if (!id || rest.length > 2 || (rest.length === 2 && !json)) throw new InputError('Use catalog icons show ID [--json].');
    return show(id, json, true);
  }
  if (section === 'icons' && action === 'categories') {
    if (rest.length > 1 || (rest.length === 1 && rest[0] !== '--json')) throw new InputError('Use catalog icons categories [--json].');
    return categories(true, rest[0] === '--json');
  }
  throw new InputError('Subcomando de catálogo inválido; use "nodiagranm catalog --help".');
}

// Programmatic access for structured modeling. No text is interpreted as a decision.
export function getTechnologyCard(id) {
  const card = cardsById.get(id);
  if (!card) throw new InputError('Tecnologia desconhecida: ' + String(id) + '. Consulte catalog search.');
  return compactCard(card, true);
}

export function searchTechnologyCards({ role, query = '', limit = 8 } = {}) {
  if (!Number.isInteger(limit) || limit < 1 || limit > 20) throw new InputError('limit: use um número de 1 a 20.');
  if (typeof query !== 'string' || query.length > 200) throw new InputError('query: informe até 200 caracteres.');
  if (role !== undefined && (typeof role !== 'string' || !role)) throw new InputError('role: informe um papel de catálogo.');
  const matches = query.trim() ? decisionMatches(query).map(item => item.card) :
    [...technologyCards].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR') || a.id.localeCompare(b.id));
  return matches.filter(card => role === undefined || card.diagramRole === role)
    .slice(0, limit).map(card => compactCard(card, true));
}

export function catalogCards() {
  return technologyCards.map(card => compactCard(card, true));
}
