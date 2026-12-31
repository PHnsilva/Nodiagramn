import { validatePassage } from './handoff.js';
import { catalogCards } from './technology-catalog.js';
import { digest } from './modeling.js';
import { InputError } from './model.js';

// Vocabulário deliberadamente limitado. As listas são alternativas para avaliação,
// e sua ordem não expressa preferência ou compatibilidade entre versões.
const rules = [
  ['cache', ['cache', 'cache aside', 'cache-aside'], ['redis', 'valkey', 'memcached'], 'Confirmar TTL, invalidação, consistência e operação.'],
  ['relational', ['banco relacional', 'banco de dados relacional', 'relational database', 'sql relacional'], ['postgresql', 'mysql', 'sql-server'], 'Confirmar transações, carga e operação.'],
  ['document', ['banco de documentos', 'banco de dados documental', 'document database'], ['mongodb'], 'Confirmar consultas, consistência e modelo de documentos.'],
  ['distributed-data', ['banco distribuído', 'banco de dados distribuído', 'distributed database'], ['cassandra'], 'Validar particionamento, consultas e tolerância a falhas.'],
  ['queue', ['fila de mensagens', 'filas de mensagens', 'message queue', 'mensageria'], ['rabbitmq', 'azure-service-bus'], 'Confirmar entrega, ordenação, retentativas e operação.'],
  ['stream', ['streaming de eventos', 'event streaming', 'fluxo de eventos'], ['apache-kafka'], 'Confirmar retenção, particionamento e consumidores.'],
  ['objects', ['armazenamento de objetos', 'object storage', 'armazenar objetos'], ['azure-blob-storage', 'cloudflare-r2'], 'Confirmar região, acesso, volume e custos de transferência.'],
  ['identity', ['autenticação', 'identidade federada', 'single sign on', 'login único'], ['keycloak', 'entra', 'auth0'], 'Confirmar provedor de identidade, protocolo e requisitos de acesso.'],
  ['web', ['interface web', 'aplicação web', 'frontend web'], ['react', 'vuejs', 'angular'], 'Confirmar requisitos da interface e conhecimento da equipe.'],
  ['mobile', ['aplicativo móvel', 'aplicação móvel', 'aplicativo mobile', 'mobile app'], ['flutter', 'react-native'], 'Confirmar plataformas e integrações nativas.'],
  ['containers', ['contêineres', 'containers', 'containerização'], ['docker'], 'Confirmar execução, imagens e ambiente de hospedagem.'],
  ['observability', ['telemetria', 'observabilidade', 'distributed tracing'], ['opentelemetry', 'prometheus', 'grafana'], 'São componentes complementares. Confirmar coleta, armazenamento e visualização.'],
  ['game-animation', ['animação', 'animações', 'animation', 'animations'], ['blockbench', 'blender', 'geckolib'], 'Autoria e biblioteca de execução têm funções distintas. Confirmar consumidor, formato e versão.', ['minecraft', 'mod de jogo', 'jogo', 'game', 'modelos 3d']],
  ['game-mod-build', ['mod para minecraft', 'mod de minecraft', 'fabric loom'], ['fabric-loom'], 'Loom é um plugin de build. Confirmar loader, Java e versões do jogo.'],
  ['game-engine', ['motor de jogo', 'motor de jogos', 'game engine'], ['godot'], 'Confirmar se o projeto cria um jogo próprio e suas plataformas alvo.'],
  ['scene-exchange', ['intercâmbio 3d', 'exportação gltf', 'formato gltf', 'gltf'], ['gltf'], 'Verificar os recursos de exportação e importação nas versões usadas.']
];

const normalize = value => String(value ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/gu, '')
  .toLowerCase().replace(/[^a-z0-9]+/gu, ' ').trim();
const contains = (value, phrase) => (' ' + normalize(value) + ' ').includes(' ' + normalize(phrase) + ' ');

/** Suggest catalog candidates from explicit textual mentions. Never records decisions. */
export function suggestPassage(passage, { limit = 3 } = {}) {
  if (!Number.isInteger(limit) || limit < 1 || limit > 20) throw new InputError('limit: use um número de 1 a 20.');
  validatePassage(passage);
  const sourceIds = new Set(passage.sources.map(source => source.id));
  if (passage.scopeSourceIds !== undefined && (!Array.isArray(passage.scopeSourceIds) ||
    passage.scopeSourceIds.some(id => !sourceIds.has(id)))) throw new InputError('scopeSourceIds: referência de fonte inválida.');
  const cards = new Map(catalogCards().map(card => [card.id, card]));
  const facts = [
    { id: null, statement: passage.scope, sourceIds: passage.scopeSourceIds ?? [], kind: 'scope' },
    ...passage.requirements.map(item => ({ ...item, kind: item.category ?? item.kind ?? 'requirement' })),
    ...passage.architecture.filter(item => item.status !== 'superseded')
      .map(item => ({ ...item, kind: 'architecture' }))
  ].filter(item => typeof item.statement === 'string');
  const suggestions = [], covered = new Set();
  for (const [capability, phrases, ids, question, context] of rules) {
    const contextMatches = context?.filter(term => facts.some(f => contains(f.statement, term))) ?? [];
    if (context && !contextMatches.length) continue;
    const matches = facts.flatMap(fact => {
      const terms = phrases.filter(term => contains(fact.statement, term));
      if (!terms.length) return [];
      covered.add(fact.id);
      return [{ id: fact.id, kind: fact.kind, ...(fact.status ? { status: fact.status } : {}),
        sourceIds: fact.sourceIds ?? [], terms }];
    });
    if (!matches.length) continue;
    const candidates = ids.slice(0, limit).map(id => {
      const card = cards.get(id);
      if (!card) throw new Error('Regra de consulta referencia ficha ausente: ' + id);
      return { id, name: card.name, iconKey: card.iconKey, category: card.category,
        ...(card.technologyKind ? { technologyKind: card.technologyKind } : {}),
        whenToConsider: card.whenToConsider, tradeoffs: card.tradeoffs, costModel: card.costModel,
        docsUrl: card.docsUrl, pricingUrl: card.pricingUrl, licenseUrl: card.licenseUrl,
        ...(card.compatibility ? { compatibility: card.compatibility } : {}) };
    });
    suggestions.push({ capability, matches, ...(context ? { contextTerms: contextMatches } : {}),
      question, candidates, omittedCandidates: ids.length - candidates.length });
  }
  return { version: 1, passage: { project: { id: passage.project.id, name: passage.project.name }, revision: passage.revision },
    catalogVersion: digest(JSON.stringify([...cards.values()])), suggestions,
    unmatchedRequirementIds: passage.requirements.filter(item => !covered.has(item.id)).map(item => item.id),
    limitation: 'Correspondência lexical limitada. Menções podem ser negativas ou hipotéticas. Confirme o significado, versões, restrições, custos e fontes. Candidatos são opções, sem escolha aprovada.' };
}
