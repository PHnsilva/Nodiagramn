import { InputError } from './model.js';
import { roles } from './catalog.js';
import { catalogCards, getTechnologyCard } from './technology-catalog.js';
import { digest } from './modeling.js';
import { validatePassage } from './handoff.js';

const fail = message => { throw new InputError(message); };
const object = (value, path, keys) => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(path + ': esperado objeto.');
  for (const key of Object.keys(value)) if (!keys.includes(key)) fail(path + '.' + key + ': campo desconhecido.');
};
const array = (value, path, max = 200) => {
  if (!Array.isArray(value) || value.length > max) fail(path + ': esperado array de até ' + max + ' itens.');
  return value;
};
const text = (value, path, max = 500) => {
  if (typeof value !== 'string' || !value.trim() || value.length > max || /[\x00-\x1f\x7f]/u.test(value)) fail(path + ': texto inválido.');
  return value;
};
const id = (value, path) => {
  if (typeof value !== 'string' || !/^[a-zA-Z][a-zA-Z0-9_-]{0,63}$/u.test(value)) fail(path + ': ID inválido.');
  return value;
};
const date = (value, path) => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/u.test(value) ||
    !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0, 10) !== value) fail(path + ': use uma data válida AAAA-MM-DD.');
  return Date.parse(value);
};
const quantity = (value, path) => {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) fail(path + ': esperado número não negativo.');
};
const index = (items, path) => {
  const map = new Map();
  for (const item of array(items, path)) {
    const key = id(item?.id, path + '.id');
    if (map.has(key)) fail(path + ': ID duplicado ' + key + '.');
    map.set(key, item);
  }
  return map;
};
const references = (values, known, path) => {
  const seen = new Set();
  for (const value of array(values ?? [], path)) {
    if (!known.has(value) || seen.has(value)) fail(path + ': referência ausente ou duplicada ' + String(value) + '.');
    seen.add(value);
  }
};
const tag = value => value.toLowerCase().trim();
const tags = (values, path) => array(values ?? [], path, 30).map(value => tag(text(value, path, 80)));

/**
 * Rank locally using explicit tags and constraints. Evidence is supplied by the
 * caller and is never fetched or independently authenticated by this tool.
 */
export function adviseTechnologies(input, { limit = 8 } = {}) {
  if (!Number.isInteger(limit) || limit < 1 || limit > 20) fail('limit: use um número de 1 a 20.');
  object(input, 'entrada', ['version', 'asOf', 'sources', 'requirements', 'ras', 'needs', 'decisions', 'evidence']);
  if (input.version !== 1) fail('version: use 1.');
  const asOf = date(input.asOf, 'asOf');
  const sources = index(input.sources ?? [], 'sources');
  const requirements = index(input.requirements ?? [], 'requirements');
  const ras = index(input.ras ?? [], 'ras');
  const needs = index(input.needs, 'needs');
  const decisions = index(input.decisions ?? [], 'decisions');
  for (const source of sources.values()) {
    object(source, 'source', ['id', 'reference', 'revision']); text(source.reference, 'source.reference');
    if (source.revision !== undefined) text(source.revision, 'source.revision', 100);
  }
  for (const item of [...requirements.values(), ...ras.values()]) {
    object(item, 'requisito/RAS', ['id', 'statement', 'tags', 'sourceIds']);
    text(item.statement, 'statement'); tags(item.tags, 'tags'); references(item.sourceIds, sources, 'sourceIds');
  }
  const evidence = array(input.evidence ?? [], 'evidence');
  for (const item of evidence) {
    object(item, 'evidence', ['technologyId', 'kind', 'metric', 'unit', 'region', 'value', 'checkedAt', 'sourceId']);
    getTechnologyCard(item.technologyId);
    if (!['cost', 'quota'].includes(item.kind)) fail('evidence.kind: use cost ou quota.');
    for (const key of ['metric', 'unit', 'region']) text(item[key], 'evidence.' + key, 100);
    quantity(item.value, 'evidence.value'); date(item.checkedAt, 'evidence.checkedAt');
    if (!sources.has(item.sourceId)) fail('evidence.sourceId: fonte ausente.');
  }
  const approved = new Map(), decisionsByNeed = new Map();
  for (const d of decisions.values()) {
    object(d, 'decision', ['id', 'needId', 'status', 'technologyId', 'rationale', 'alternatives', 'sourceIds']);
    if (!needs.has(d.needId)) fail('decision.needId: necessidade ausente.');
    if (!['approved', 'proposed', 'superseded'].includes(d.status)) fail('decision.status: estado inválido.');
    getTechnologyCard(d.technologyId); text(d.rationale, 'decision.rationale');
    references(d.sourceIds, sources, 'decision.sourceIds');
    const alt = new Set();
    for (const value of array(d.alternatives ?? [], 'decision.alternatives', 20)) {
      getTechnologyCard(value);
      if (value === d.technologyId || alt.has(value)) fail('decision.alternatives: tecnologia repetida.');
      alt.add(value);
    }
    if (d.status === 'approved') {
      if (!(d.sourceIds ?? []).length) fail('Decisão aprovada exige fonte explícita.');
      if (approved.has(d.needId)) fail('Mais de uma decisão aprovada para ' + d.needId + '.');
      approved.set(d.needId, d);
    }
    if (!decisionsByNeed.has(d.needId)) decisionsByNeed.set(d.needId, []);
    decisionsByNeed.get(d.needId).push(structuredClone(d));
  }
  const allCards = catalogCards();
  const categories = new Set(allCards.map(card => card.category));
  const kinds = new Set(allCards.map(card => card.technologyKind).filter(Boolean));
  const results = [];
  for (const need of needs.values()) {
    object(need, 'need', ['id', 'role', 'category', 'technologyKind', 'tags', 'requirementIds', 'rasIds', 'constraints']);
    if (need.role !== undefined && (!Object.hasOwn(roles, need.role) || need.role === 'user')) fail('need.role: papel de tecnologia inválido.');
    if (need.category !== undefined && !categories.has(need.category)) fail('need.category: categoria desconhecida.');
    if (need.technologyKind !== undefined && !kinds.has(need.technologyKind)) fail('need.technologyKind: tipo de tecnologia desconhecido.');
    if (need.role === undefined && need.category === undefined && need.technologyKind === undefined) fail('need: informe role, category ou technologyKind.');
    const matches = card => (need.role === undefined || card.diagramRole === need.role) &&
      (need.category === undefined || card.category === need.category) &&
      (need.technologyKind === undefined || card.technologyKind === need.technologyKind);
    references(need.requirementIds, requirements, 'need.requirementIds'); references(need.rasIds, ras, 'need.rasIds');
    const desired = new Set([...tags(need.tags, 'need.tags'),
      ...[...(need.requirementIds ?? []).map(id => requirements.get(id)), ...(need.rasIds ?? []).map(id => ras.get(id))]
        .flatMap(item => tags(item.tags, 'tags'))]);
    const constraints = array(need.constraints ?? [], 'need.constraints', 30);
    index(constraints, 'constraints');
    for (const c of constraints) {
      if (['require-tag', 'exclude-tag'].includes(c.kind)) {
        object(c, 'constraint', ['id', 'kind', 'tag']); text(c.tag, 'constraint.tag', 80);
      } else if (['max-cost', 'min-quota'].includes(c.kind)) {
        object(c, 'constraint', ['id', 'kind', 'metric', 'unit', 'region', 'value', 'maxAgeDays']);
        for (const key of ['metric', 'unit', 'region']) text(c[key], 'constraint.' + key, 100);
        quantity(c.value, 'constraint.value');
        if (!Number.isInteger(c.maxAgeDays) || c.maxAgeDays < 0 || c.maxAgeDays > 3650) fail('constraint.maxAgeDays: use 0 a 3650.');
      } else fail('constraint.kind: use require-tag, exclude-tag, max-cost ou min-quota.');
    }
    function assess(card) {
      const available = new Set([...(card.tags ?? []).map(tag), tag(card.category), tag(card.diagramRole ?? '')]);
      return constraints.map(c => {
        if (c.kind === 'require-tag' || c.kind === 'exclude-tag') {
          const present = available.has(tag(c.tag));
          return { id: c.id, status: (c.kind === 'require-tag' ? present : !present) ? 'met' : 'unmet', basis: 'catalog-tags' };
        }
        const kind = c.kind === 'max-cost' ? 'cost' : 'quota';
        const matches = evidence.filter(e => e.technologyId === card.id && e.kind === kind &&
          e.metric === c.metric && e.unit === c.unit && e.region === c.region && date(e.checkedAt, 'checkedAt') <= asOf)
          .sort((a, b) => b.checkedAt.localeCompare(a.checkedAt));
        const e = matches[0];
        if (!e || (asOf - date(e.checkedAt, 'checkedAt')) / 86400000 > c.maxAgeDays)
          return { id: c.id, status: 'unverified', basis: 'evidência ausente ou antiga' };
        if (matches.some(other => other.checkedAt === e.checkedAt && other.value !== e.value))
          return { id: c.id, status: 'unverified', basis: 'evidências conflitantes' };
        return { id: c.id, status: (c.kind === 'max-cost' ? e.value <= c.value : e.value >= c.value) ? 'met' : 'unmet',
          basis: 'evidência fornecida', sourceId: e.sourceId, checkedAt: e.checkedAt };
      });
    }
    const chosen = approved.get(need.id);
    const candidates = allCards.filter(matches).map(card => {
      const available = new Set([...(card.tags ?? []).map(tag), tag(card.category), tag(card.diagramRole ?? '')]);
      const matched = [...desired].filter(t => available.has(t));
      const checks = assess(card);
      return { id: card.id, name: card.name, iconKey: card.iconKey, matchedTags: matched, checks,
        score: matched.length, selected: chosen?.technologyId === card.id };
    }).sort((a, b) => Number(b.selected) - Number(a.selected) ||
      a.checks.filter(c => c.status === 'unmet').length - b.checks.filter(c => c.status === 'unmet').length ||
      a.checks.filter(c => c.status === 'unverified').length - b.checks.filter(c => c.status === 'unverified').length ||
      b.score - a.score || a.id.localeCompare(b.id, 'en'));
    const selected = chosen ? getTechnologyCard(chosen.technologyId) : undefined;
    results.push({ id: need.id, requirementIds: need.requirementIds ?? [], rasIds: need.rasIds ?? [],
      approved: chosen ? { ...chosen, roleMatches: need.role === undefined || selected.diagramRole === need.role,
        ...(need.category === undefined ? {} : { categoryMatches: selected.category === need.category }),
        ...(need.technologyKind === undefined ? {} : { kindMatches: selected.technologyKind === need.technologyKind }), checks: assess(selected) } : null,
      decisions: decisionsByNeed.get(need.id) ?? [], candidates: candidates.slice(0, limit) });
  }
  return { version: 1, asOf: input.asOf, catalogVersion: digest(JSON.stringify(allCards)), needs: results,
    limitation: 'Correspondência por etiquetas e restrições explícitas. Evidências são fornecidas pelo autor e não são verificadas externamente.' };
}


/** Reuse a standardized passage without re-entering its requirements or sources. */
export function advisePassage(passage, plan, options) {
  validatePassage(passage);
  object(plan, 'plano', ['version', 'asOf', 'rasIds', 'requirementTags', 'needs', 'decisions', 'evidence', 'evidenceSources', 'architectureLinks']);
  if (plan.version !== 1) fail('plano.version: use 1.');
  const requirements = index(passage.requirements, 'requirements');
  const architecture = index(passage.architecture ?? [], 'architecture');
  const needs = index(plan.needs, 'needs');
  const rasIds = new Set();
  for (const value of array(plan.rasIds ?? [], 'rasIds')) {
    if (!requirements.has(value) || rasIds.has(value)) fail('rasIds: referência ausente ou duplicada ' + value + '.');
    rasIds.add(value);
  }
  const labels = new Map();
  for (const entry of array(plan.requirementTags ?? [], 'requirementTags')) {
    object(entry, 'requirementTags', ['id', 'tags']);
    if (!requirements.has(entry.id) || labels.has(entry.id)) fail('requirementTags: referência ausente ou duplicada.');
    tags(entry.tags, 'requirementTags.tags'); labels.set(entry.id, entry.tags);
  }
  for (const need of needs.values()) {
    references(need.requirementIds, new Map([...requirements].filter(([id]) => !rasIds.has(id))), 'need.requirementIds');
    references(need.rasIds, new Map([...requirements].filter(([id]) => rasIds.has(id))), 'need.rasIds');
  }
  const linked = new Map();
  for (const link of array(plan.architectureLinks ?? [], 'architectureLinks')) {
    object(link, 'architectureLinks', ['needId', 'architectureIds']);
    if (!needs.has(link.needId) || linked.has(link.needId)) fail('architectureLinks: necessidade ausente ou duplicada.');
    references(link.architectureIds, architecture, 'architectureLinks.architectureIds');
    linked.set(link.needId, link.architectureIds ?? []);
  }
  const sourceIds = new Set(passage.sources.map(source => source.id));
  for (const source of array(plan.evidenceSources ?? [], 'evidenceSources')) {
    if (sourceIds.has(source?.id)) fail('evidenceSources: ID de fonte duplicado.');
    sourceIds.add(source?.id);
  }
  const normalized = item => ({ id: item.id, statement: item.statement, tags: labels.get(item.id) ?? [], sourceIds: item.sourceIds });
  const result = adviseTechnologies({
    version: 1, asOf: plan.asOf,
    sources: [...passage.sources.map(({ id, reference, revision }) => ({ id, reference, ...(revision === undefined ? {} : { revision }) })), ...array(plan.evidenceSources ?? [], 'evidenceSources')],
    requirements: passage.requirements.filter(item => !rasIds.has(item.id)).map(normalized),
    ras: passage.requirements.filter(item => rasIds.has(item.id)).map(normalized),
    needs: plan.needs, decisions: plan.decisions ?? [], evidence: plan.evidence ?? []
  }, options);
  return { ...result, passage: { project: { id: passage.project.id, name: passage.project.name }, revision: passage.revision },
    architecture: [...linked].map(([needId, ids]) => ({ needId, facts: ids.map(id => {
      const { statement, requirementIds, sourceIds } = architecture.get(id);
      return { id, statement, requirementIds: [...requirementIds], sourceIds: [...sourceIds] };
    }) })) };
}
