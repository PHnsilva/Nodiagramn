import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { technologyCards } from '../data/technology-cards.js';
import baseIconIndex from '../data/icon-index.json' with { type: 'json' };
import { gameIcons, gameSymbols } from '../data/game-icons.js';
const iconIndex = [...baseIconIndex, ...gameIcons, ...gameSymbols];
import iconSources from '../data/icon-sources.json' with { type: 'json' };

const root = resolve('.');
const cli = resolve('bin/nodiagranm.js');
const run = (...args) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8', timeout: 30000 });

test('architecture cards cover broad enterprise categories and resolve declared marks', () => {
  assert.ok(technologyCards.length >= 200);
  assert.ok(new Set(technologyCards.map(card => card.category)).size >= 15);
  assert.equal(new Set(technologyCards.map(card => card.id)).size, technologyCards.length);
  const icons = new Set(iconIndex.map(icon => icon.id));
  for (const card of technologyCards) {
    assert.ok(card.summary && card.whenToConsider && card.architectureFit && card.tradeoffs, card.id);
    assert.ok(card.costModel && card.costFactors.length > 0, card.id);
    assert.match(card.docsUrl, /^https:\/\//u, card.id);
    assert.ok(card.pricingUrl === null || /(?:pric(?:e|ing)|plans?|cost|billing|rates?)/iu.test(card.pricingUrl), card.id);
    assert.ok(card.iconKey === null || icons.has(card.iconKey), `${card.id}: ${card.iconKey}`);
    assert.ok([null, 'product', 'vendor', 'family', 'semantic'].includes(card.iconScope), card.id);
    assert.equal(card.iconScope === null, card.iconKey === null, card.id);
    assert.ok([null, 'database', 'queue', 'hosting', 'web', 'mobile', 'cache', 'storage', 'user', 'data-grid', 'filesystem', 'network', 'security', 'event-stream', 'pubsub', 'block-storage'].includes(card.diagramRole), card.id);
    assert.ok(card.tags.length >= 3, card.id);
  }
});

test('licensed offline visual library has more than two thousand source entries and bounded file weight', async () => {
  assert.ok(iconIndex.length >= 2000);
  assert.equal(new Set(iconIndex.map(icon => icon.id)).size, iconIndex.length);
  const counts = Object.groupBy(iconIndex, item => item.source);
  assert.ok(counts.devicon.length >= 639);
  assert.ok(counts['aws-architecture-icons'].length >= 760);
  assert.ok(counts['azure-architecture-icons'].length >= 720);
  assert.ok(counts['microsoft-entra-icons'].length >= 1);
  for (const source of new Set(iconIndex.map(item => item.source))) assert.ok(iconSources[source], source);
  assert.equal(iconSources.devicon.license, 'MIT');
  assert.ok(iconSources['aws-architecture-icons'].termsUrl);
  assert.ok(iconSources['azure-architecture-icons'].includedTermsFile);
  assert.ok(iconSources['microsoft-entra-icons'].sourceFile);

  const files = new Set();
  for (const icon of iconIndex) {
    assert.match(icon.file, /^assets\/icons\/[a-z0-9/_-]+\.svg$/u, icon.id);
    const path = resolve(root, icon.file);
    assert.ok(path.startsWith(`${root}${sep}`), icon.id);
    assert.ok((await stat(path)).isFile(), icon.id);
    files.add(path);
  }
  let bytes = 0;
  for (const path of files) {
    const svg = await readFile(path, 'utf8');
    assert.match(svg, /<svg\b/u, path);
    assert.match(svg, /<\/svg>\s*$/u, path);
    assert.doesNotMatch(svg, /<(?:script|foreignObject|image)\b|\son[a-z]+\s*=|(?:href|xlink:href)\s*=\s*["']?(?:https?:|\/\/)/iu, path);
    bytes += (await stat(path)).size;
  }
  assert.ok(files.size >= 2000);
  assert.ok(bytes < 9_000_000, `O conjunto SVG local tem ${(bytes / 1_000_000).toFixed(2)} MB.`);

  const terms = await readFile('third_party/AZURE-ICON-TERMS.pdf');
  assert.equal(terms.subarray(0, 5).toString(), '%PDF-');
  const faq = await readFile('third_party/AZURE-ICON-FAQ.pdf');
  assert.equal(faq.subarray(0, 5).toString(), '%PDF-');
  assert.match(await readFile('third_party/DEVICON-LICENSE.txt', 'utf8'), /MIT License/u);
  assert.ok((await stat('third_party/MICROSOFT-ICON-TERMS.docx')).size > 0);
});

test('catalog searches are deterministic, narrow and capped for agent output', () => {
  const exact = run('catalog', 'icons', 'search', 'Azure Service Bus', '--json');
  assert.equal(exact.status, 0, exact.stderr);
  assert.deepEqual(JSON.parse(exact.stdout).map(item => item.id), ['azure-service-azure-service-bus']);

  const queue = run('catalog', 'search', 'Azure queue', '--json');
  assert.equal(queue.status, 0, queue.stderr);
  assert.deepEqual(JSON.parse(queue.stdout).map(item => item.id), ['azure-storage-queue', 'azure-service-bus']);
  assert.ok(JSON.parse(queue.stdout).every(item => item.diagramRole === 'queue'));

  for (const [query, id, role] of [
    ['Azure Managed Redis', 'azure-managed-redis', 'cache'],
    ['Amazon ElastiCache', 'aws-elasticache', 'cache'],
    ['Azure Blob Storage', 'azure-blob-storage', 'storage'],
    ['Cloudflare R2', 'cloudflare-r2', 'storage'],
    ['Cloudflare WAF', 'cloudflare-waf', 'security'],
    ['Cloudflare DNS', 'cloudflare-dns', 'network']
  ]) {
    const result = run('catalog', 'search', query, '--json');
    assert.equal(result.status, 0, result.stderr);
    const card = JSON.parse(result.stdout).find(item => item.id === id);
    assert.ok(card, `${query}: ${id}`);
    assert.equal(card.diagramRole, role, id);
    assert.equal('docsUrl' in card, false, 'default search stays compact for agent context');
    const details = run('catalog', 'show', id, '--json');
    assert.equal(details.status, 0, details.stderr);
    const fullCard = JSON.parse(details.stdout);
    assert.ok(fullCard.docsUrl.startsWith('https://'), id);
    assert.ok(fullCard.costFactors.length, id);
  }

  const expanded = run('catalog', 'search', 'Azure Managed Redis', '--details', '--json');
  assert.equal(expanded.status, 0, expanded.stderr);
  const expandedCard = JSON.parse(expanded.stdout).find(item => item.id === 'azure-managed-redis');
  assert.ok(expandedCard.docsUrl.startsWith('https://'));
  assert.ok(expandedCard.pricingUrl.startsWith('https://'));
  assert.ok(expandedCard.tradeoffs && expandedCard.costFactors.length);

  const first = run('catalog', 'search', 'database', '--json');
  const second = run('catalog', 'search', 'database', '--json');
  assert.deepEqual(JSON.parse(first.stdout), JSON.parse(second.stdout));
  assert.ok(JSON.parse(first.stdout).length <= 8);
  const filtered = run('catalog', 'search', 'relational', '--category', 'bancos-relacionais', '--json');
  assert.equal(filtered.status, 0, filtered.stderr);
  assert.ok(JSON.parse(filtered.stdout).length > 0);
  assert.ok(JSON.parse(filtered.stdout).every(item => item.category === 'bancos-relacionais'));
  const icons = run('catalog', 'icons', 'search', 'Azure', '--category', 'databases', '--limit', '20', '--json');
  assert.equal(icons.status, 0, icons.stderr);
  assert.ok(JSON.parse(icons.stdout).length <= 20);
  assert.ok(JSON.parse(icons.stdout).every(item => item.kind === 'icon' && item.category === 'Databases'));
  for (const args of [
    ['catalog', 'search', 'database', '--limit', '0'],
    ['catalog', 'search', 'database', '--limit', '21'],
    ['catalog', 'search', 'database', '--kind', 'maybe'],
    ['catalog', 'search', 'database', '--category'],
    ['catalog', 'show', 'missing-card']
  ]) {
    const result = run(...args);
    assert.equal(result.status, 2, result.stderr);
    assert.doesNotMatch(result.stderr, /at main|file:\/\//u);
  }
});

test('decision card details separate architecture advice, cost links and icon permissions', async () => {
  const result = run('catalog', 'show', 'cassandra', '--json');
  assert.equal(result.status, 0, result.stderr);
  const card = JSON.parse(result.stdout);
  assert.match(card.tradeoffs, /partição|transações/iu);
  assert.ok(card.costFactors.length);
  assert.match(card.docsUrl, /^https:\/\//u);
  assert.equal(card.icon.id, 'cassandra');
  assert.equal(card.icon.terms.license, 'MIT');
  const provider = run('catalog', 'show', 'cloud-sql', '--json');
  assert.equal(JSON.parse(provider.stdout).iconScope, 'vendor');

  const blob = run('catalog', 'show', 'azure-blob-storage', '--json');
  assert.equal(blob.status, 0, blob.stderr);
  assert.equal(JSON.parse(blob.stdout).diagramRole, 'storage');
  assert.equal(JSON.parse(blob.stdout).iconScope, 'family', 'the icon represents an Azure storage family, not a claimed exact Blob mark');
  const showcase = JSON.parse(await readFile('examples/catalogo-tecnologias.json', 'utf8'));
  assert.equal(showcase.instances.find(item => item.id === 'database')?.role, 'database', 'Azure SQL stays a database');
  assert.equal(showcase.instances.find(item => item.id === 'cache')?.role, 'cache', 'Redis is presented as cache');
  for (const [id, role] of [['redis', 'cache'], ['aerospike', 'database'], ['hazelcast', 'data-grid'], ['apache-ignite', 'data-grid'], ['aws-efs', 'filesystem'], ['aws-waf', 'security'], ['aws-application-load-balancer', 'network'], ['cloudflare-workers-kv', null], ['apache-kafka', 'event-stream'], ['aws-kinesis', 'event-stream'], ['google-pubsub', 'pubsub'], ['aws-sns', 'pubsub']]) {
    assert.equal(technologyCards.find(card => card.id === id)?.diagramRole, role, id);
  }
  for (const [id, role] of [['aws-fsx', 'filesystem'], ['azure-files', 'filesystem'], ['google-filestore', 'filesystem'], ['aws-ebs', 'block-storage'], ['azure-managed-disks', 'block-storage'], ['google-persistent-disk', 'block-storage']]) {
    assert.equal(technologyCards.find(card => card.id === id)?.diagramRole, role, id);
  }

  const visualOnly = iconIndex.find(icon => icon.source === 'aws-architecture-icons' && icon.category === 'category');
  const detail = run('catalog', 'icons', 'show', visualOnly.id, '--json');
  assert.equal(detail.status, 0, detail.stderr);
  assert.deepEqual(JSON.parse(detail.stdout).architectureCards, []);
});

test('catalog command runs with Node network APIs blocked', () => {
  const guard = resolve('scripts/offline-guard.js');
  const result = spawnSync(process.execPath, ['--import', pathToFileURL(guard).href, cli, 'catalog', 'search', 'Redis cache', '--json'], { encoding: 'utf8', timeout: 30000 });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /"id":"redis"/u);
});
