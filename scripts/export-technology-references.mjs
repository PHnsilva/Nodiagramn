import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { technologyCards } from '../data/technology-cards.js';
import baseIcons from '../data/icon-index.json' with { type: 'json' };
import { gameIcons, gameSymbols } from '../data/game-icons.js';
const icons = [...baseIcons, ...gameIcons, ...gameSymbols];
import sources from '../data/icon-sources.json' with { type: 'json' };

const root = fileURLToPath(new URL('../', import.meta.url));
const iconById = new Map(icons.map(icon => [icon.id, icon]));
const ids = new Set(technologyCards.map(card => card.id));
// Related products are examples of integrations, not requirements or approvals.
const relations = {
  'aws-lambda': ['aws-api-gateway', 'aws-sqs', 'aws-cloudwatch'],
  'aws-s3': ['aws-cloudfront'], 'aws-ecs': ['aws-fargate'],
  'aws-rds': ['aurora-postgresql', 'aurora-mysql'],
  'azure-functions': ['azure-service-bus', 'azure-monitor'],
  'azure-openai': ['azure-ai-foundry'], 'azure-aks': ['azure-container-registry'],
  'cloudflare-workers': ['cloudflare-r2', 'cloudflare-queues', 'cloudflare-d1'],
  'cloudflare-pages': ['cloudflare-workers']
};
function environment(card) {
  const id = card.id;
  if (id.startsWith('cloudflare-')) return 'Cloudflare';
  if (id.startsWith('azure-') || id === 'cosmos-db') return 'Azure';
  if (id.startsWith('aws-') || card.name.startsWith('Amazon ') ||
      ['dynamodb','documentdb','redshift','aurora-postgresql','aurora-mysql'].includes(id)) return 'AWS';
  if (['entra','sql-server','power-bi','dotnet-maui','aspnet-core'].includes(id)) return 'Microsoft';
  return null;
}
const usedSources = new Set();
const technologies = [...technologyCards].sort((a,b) => a.id.localeCompare(b.id, 'en')).map(card => {
  const relatedIds = (relations[card.id] ?? []).filter(id => ids.has(id));
  const icon = card.iconKey ? iconById.get(card.iconKey) : null;
  if (card.iconKey && (!icon || !sources[icon.source])) throw new Error('Ícone sem origem: '+card.id);
  if (icon && !existsSync(resolve(root, icon.file))) throw new Error('Arquivo de ícone ausente: '+card.id);
  if (icon) usedSources.add(icon.source);
  return {
    id: card.id, name: card.name, environment: environment(card),
    category: card.category, relatedIds, docsUrl: card.docsUrl,
    icon: icon ? { id: icon.id, scope: card.iconScope, file: icon.file, source: icon.source } : null
  };
});
const attribution = Object.fromEntries([...usedSources].sort().map(key => [key, sources[key]]));
const content = { version: 1, pathBase: 'nodiagramn-root', technologies, attribution };
const revision = createHash('sha256').update(JSON.stringify(content)).digest('hex');
const output = JSON.stringify({ ...content, revision }, null, 2)+'\n';
const path = resolve(root, 'catalog/technology-references.json');
if (process.argv.includes('--check')) {
  if (!existsSync(path) || readFileSync(path,'utf8').replace(/\r\n/g,'\n') !== output) {
    console.error('A exportação do catálogo está desatualizada.');
    process.exitCode = 1;
  } else console.log('Exportação validada:', technologies.length, 'tecnologias.');
} else {
  mkdirSync(resolve(root,'catalog'), {recursive:true});
  writeFileSync(path, output);
  console.log('Exportação gerada:', technologies.length, 'tecnologias.');
}
