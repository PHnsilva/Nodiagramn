import { readFileSync } from 'node:fs';
import iconKeys from '../data/icon-keys.json' with { type: 'json' };
import { gameIcons, gameSymbols } from '../data/game-icons.js';

// Keys and file paths are generated from pinned, reviewed icon sources. Input
// JSON can select an ID, but can never provide a filesystem path or SVG markup.
export const technologyIcons = Object.assign(Object.create(null), iconKeys, Object.fromEntries([...gameIcons, ...gameSymbols].map(({ id, name, file }) => [id, { name, file }])));
// Readable labels for frequently used source IDs; the original SVGs stay unchanged.
const displayNames = Object.freeze({
  apacheignite: 'Apache Ignite', apachekafka: 'Apache Kafka', postgresql: 'PostgreSQL',
  redis: 'Redis', cassandra: 'Apache Cassandra', googlecloud: 'Google Cloud', cloudflare: 'Cloudflare',
  aws: 'AWS', 'aws-waf': 'AWS WAF', 'aws-rds': 'Amazon RDS', 'aws-fargate': 'AWS Fargate',
  'aws-elastic-load-balancing': 'AWS Elastic Load Balancing', 'aws-simple-storage-service': 'Amazon S3',
  'aws-kinesis-data-streams': 'Amazon Kinesis Data Streams',
  'aws-resource-res-storage-amazon-elastic-file-system-file-system': 'Amazon EFS',
  'aws-elastic-container-service': 'Amazon ECS', 'azure-service-storage-container': 'Azure Storage',
  'azure-service-azure-service-bus': 'Azure Service Bus', 'azure-service-azure-cosmos-db': 'Azure Cosmos DB'
});
export const technologyIconName = key => displayNames[key] ?? technologyIcons[key]?.name;
export const roles = Object.freeze({ user: 'Pessoa', web: 'Aplicação web', mobile: 'Aplicativo mobile', queue: 'Fila', database: 'Banco de dados', cache: 'Cache', storage: 'Armazenamento', hosting: 'Hospedagem',
  'data-grid': 'Grade de dados', filesystem: 'Arquivos compartilhados', network: 'Rede', security: 'Segurança',
  'event-stream': 'Fluxo de eventos', pubsub: 'Distribuição de eventos', 'block-storage': 'Armazenamento em bloco' });

const loaded = new Map();
const localEntries = new Map();
const localCards = new Map();
export const localTechnologyIcons = () => [...localEntries.values()].map(entry => entry.metadata);
export const localIconForCard = id => localCards.get(id);
export function registerLocalTechnologyIcon(metadata, svg) {
  if (Object.hasOwn(technologyIcons, metadata.id)) throw new Error(`Ícone duplicado: ${metadata.id}.`);
  if (metadata.cardId && localCards.has(metadata.cardId)) throw new Error(`Ficha duplicada: ${metadata.cardId}.`);
  Object.defineProperty(technologyIcons, metadata.id, { value: Object.freeze(metadata), enumerable: true });
  localEntries.set(metadata.id, { metadata, svg });
  if (metadata.cardId) localCards.set(metadata.cardId, metadata);
}
export function readTechnologyIcon(key) {
  if (localEntries.has(key)) return localEntries.get(key).svg;
  const entry = technologyIcons[key];
  if (!entry) return undefined;
  if (!loaded.has(key)) loaded.set(key, readFileSync(new URL(`../${entry.file}`, import.meta.url), 'utf8'));
  return loaded.get(key);
}
