import { cp, mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';

// Offline importer for reviewed vendor packs staged under work/catalog-source.
// The checked-in SVGs are copied byte-for-byte; no network is used here.
const root = resolve(import.meta.dirname, '..');
const staging = join(root, 'work', 'catalog-source');
const deviconRoot = join(staging, 'devicon-full', 'devicon-32fe1d3b3f36ad11f90ab94f7db59738139c2bf6', 'icons');
const deviconMetadata = JSON.parse(await readFile(join(staging, 'devicon.json'), 'utf8'));
const awsRoot = join(staging, 'aws-icons');
const azureRoot = join(staging, 'azure-icons', 'Azure_Public_Service_Icons', 'Icons');
const out = [];
const ids = new Set();

// These exact subdirectories contain only outputs of this importer.
for (const generated of ['assets/icons/devicon', 'assets/icons/aws', 'assets/icons/azure-services']) {
  const target = resolve(root, generated);
  if (!target.startsWith(`${root}${sep}`)) throw new Error(`Destino gerado fora do repositório: ${target}`);
  await rm(target, { recursive: true, force: true });
}

const slug = value => String(value).normalize('NFKD').replace(/[\u0300-\u036f]/gu, '')
  .toLowerCase().replace(/[^a-z0-9]+/gu, '-').replace(/^-|-$/gu, '') || 'icon';
const humanize = value => String(value).replace(/[_-]+/gu, ' ').replace(/\s+/gu, ' ').trim()
  .replace(/\b(api|aws|cdn|ci|cli|cpu|db|dns|gpu|http|https|iot|ip|js|k8s|ml|npm|sql|ui|url|vm)\b/giu, match => match.toUpperCase())
  .replace(/\b\w/gu, char => char.toUpperCase());
const allocateId = (base, hint = 'item') => {
  let candidate = base;
  if (ids.has(candidate)) candidate = `${base}-${slug(hint)}`;
  let suffix = 2;
  while (ids.has(candidate)) candidate = `${base}-${slug(hint)}-${suffix++}`;
  ids.add(candidate);
  return candidate;
};
const bytes = async path => new Uint8Array(await readFile(path));
const exists = async path => { try { return (await stat(path)).isFile(); } catch { return false; } };
const copyOriginal = async (source, file) => {
  const destination = join(root, file);
  await mkdir(dirname(destination), { recursive: true });
  await cp(source, destination);
  return file;
};
const listFiles = async directory => {
  const result = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) result.push(...await listFiles(path));
    else if (entry.isFile()) result.push(path);
  }
  return result;
};

// Keep the handful of original paths already part of the public JSON contract.
// These files were copied from the same pinned Devicon revision.
const rootAssets = new Map((await readdir(join(root, 'assets', 'icons')))
  .filter(file => file.endsWith('.svg')).map(file => [file.slice(0, -4), `assets/icons/${file}`]));
const rootAlias = new Map([
  ['vue', 'vuejs'], ['aws', 'amazonwebservices'], ['azure-sql', 'azuresqldatabase'],
  ['kafka', 'apachekafka'], ['traefik', 'traefikproxy'], ['dotnet', 'dot-net']
]);
const exact = new Map(deviconMetadata.map(item => [slug(item.name), item.name]));
const alias = new Map();
for (const item of deviconMetadata) for (const name of item.altnames ?? []) {
  const key = slug(name);
  if (!exact.has(key) && !alias.has(key)) alias.set(key, item.name);
}
const rootByCanonical = new Map();
for (const [fileStem, file] of rootAssets) {
  if (fileStem === 'entra') continue;
  const canonical = rootAlias.get(fileStem) ?? exact.get(slug(fileStem)) ?? alias.get(slug(fileStem));
  if (canonical && !rootByCanonical.has(canonical)) rootByCanonical.set(canonical, file);
}

for (const item of deviconMetadata) {
  if (!item.versions?.svg?.includes('original')) continue;
  const source = join(deviconRoot, item.name, `${item.name}-original.svg`);
  if (!await exists(source)) throw new Error(`Devicon SVG ausente: ${item.name}`);
  const id = allocateId(slug(item.name), `devicon-${item.name}`);
  const file = rootByCanonical.get(item.name) ?? await copyOriginal(source, `assets/icons/devicon/${id}.svg`);
  out.push({ id, name: humanize(item.name), file, source: 'devicon', category: 'software',
    tags: [...new Set([...(item.altnames ?? []), ...(item.tags ?? [])].map(String))] });
}

// Compatibility aliases preserve existing v1 diagram JSON.
const devicon = new Map(out.filter(item => item.source === 'devicon').map(item => [item.id, item]));
const vuejs = devicon.get('vuejs');
if (vuejs) out.push({ ...vuejs, id: allocateId('vue'), name: 'Vue.js' });
const legacyKeys = ['azure', 'rabbitmq', 'postgresql', 'ionic', 'capacitor'];
for (const key of legacyKeys) if (!devicon.has(key)) throw new Error(`Chave de compatibilidade removida: ${key}`);

const awsCategories = [
  ['service', 'Architecture-Service-Icons_07312026'], ['category', 'Category-Icons_07312026'],
  ['resource', 'Resource-Icons_07312026']
];
const awsFiles = [];
for (const [type, folder] of awsCategories) {
  const files = (await listFiles(join(awsRoot, folder))).filter(path => /_48\.svg$/u.test(path));
  for (const source of files) {
    const relativePath = relative(join(awsRoot, folder), source).split(sep);
    const raw = basename(source, '.svg').replace(/_48$/u, '').replace(/^Arch_/u, '').replace(/^Arch-Category_/u, '').replace(/^Res_/u, '');
    const parts = type === 'resource' ? [relativePath[0], raw] : [raw];
    const cleaned = parts.join('-').replace(/^Amazon-/u, '').replace(/^AWS-/u, '');
    let id = `aws-${type === 'service' ? '' : `${type}-`}${slug(cleaned)}`;
    if (type === 'category') id = `aws-category-${slug(cleaned)}`;
    if (type === 'resource') id = `aws-resource-${slug(cleaned)}`;
    id = allocateId(id, relativePath.join('-'));
    const category = type === 'resource' ? humanize(relativePath[0].replace(/^Res_/u, '')) : type;
    const file = await copyOriginal(source, `assets/icons/aws/${type}/${id}.svg`);
    out.push({ id, name: humanize(cleaned), file, source: 'aws-architecture-icons', category,
      tags: ['aws', 'amazon', type, category.toLowerCase()] });
    awsFiles.push(source);
  }
}
const groupRoot = join(awsRoot, 'Architecture-Group-Icons_07312026');
for (const source of (await listFiles(groupRoot)).filter(path => /_32\.svg$/u.test(path))) {
  const raw = basename(source, '.svg').replace(/_32(?:_Dark)?$/u, '');
  const id = allocateId(`aws-group-${slug(raw)}`, basename(source));
  const file = await copyOriginal(source, `assets/icons/aws/group/${id}.svg`);
  out.push({ id, name: humanize(raw), file, source: 'aws-architecture-icons', category: 'group', tags: ['aws', 'amazon', 'group', 'deployment'] });
}

for (const source of (await listFiles(azureRoot)).filter(path => path.toLowerCase().endsWith('.svg'))) {
  const relativePath = relative(azureRoot, source).split(sep);
  const stem = basename(source, '.svg').replace(/^\d+-icon-service-/iu, '');
  let id = allocateId(`azure-service-${slug(stem)}`, `${relativePath[0]}-${basename(source)}`);
  const file = await copyOriginal(source, `assets/icons/azure-services/${id}.svg`);
  out.push({ id, name: humanize(stem), file, source: 'azure-architecture-icons', category: humanize(relativePath[0]),
    tags: ['azure', 'microsoft', 'service', slug(relativePath[0])] });
}

// This official Entra mark is separately licensed from Devicon.
const entra = rootAssets.get('entra');
out.push({ id: allocateId('entra'), name: 'Microsoft Entra ID', file: entra, source: 'microsoft-entra-icons', category: 'identity', tags: ['microsoft', 'entra', 'identity', 'authentication'] });

out.sort((a, b) => a.id.localeCompare(b.id, 'en'));
await mkdir(join(root, 'data'), { recursive: true });
await writeFile(join(root, 'data', 'icon-index.json'), `${JSON.stringify(out)}\n`);
const keyIndex = Object.fromEntries(out.map(({ id, name, file }) => [id, { name, file }]));
for (const [key, name] of Object.entries({ azure: 'Microsoft Azure', vue: 'Vue.js', rabbitmq: 'RabbitMQ', postgresql: 'PostgreSQL', ionic: 'Ionic', capacitor: 'Capacitor' })) {
  if (!keyIndex[key]) throw new Error(`Chave visual legada ausente: ${key}`);
  keyIndex[key].name = name;
}
await writeFile(join(root, 'data', 'icon-keys.json'), `${JSON.stringify(keyIndex)}\n`);
const sourceIndex = {
  devicon: { version: '32fe1d3b3f36ad11f90ab94f7db59738139c2bf6', license: 'MIT', licenseUrl: 'https://github.com/devicons/devicon/blob/32fe1d3b3f36ad11f90ab94f7db59738139c2bf6/LICENSE', sourceUrl: 'https://github.com/devicons/devicon/tree/32fe1d3b3f36ad11f90ab94f7db59738139c2bf6', brandPolicyUrl: 'https://github.com/devicons/devicon#license' },
  'aws-architecture-icons': { version: '2026-07-31', license: null, termsUrl: 'https://aws.amazon.com/architecture/icons/', sourceUrl: 'https://aws.amazon.com/architecture/icons/', packageUrl: 'https://d1.awsstatic.com/onedam/marketing-channels/website/public/shared/architecture-icon-release/Icon-package_07312026.5846e92413caa21490223536cc97f1269e44fa92.zip' },
  'azure-architecture-icons': { version: 'V25', license: null, termsUrl: 'https://learn.microsoft.com/en-us/azure/architecture/icons/', sourceUrl: 'https://learn.microsoft.com/en-us/azure/architecture/icons/', packageUrl: 'https://arch-center.azureedge.net/icons/Azure_Public_Service_Icons_V25.zip', includedTermsFile: 'third_party/AZURE-ICON-TERMS.pdf', includedFaqFile: 'third_party/AZURE-ICON-FAQ.pdf' },
  'microsoft-entra-icons': { version: '2023-10', license: null, termsUrl: 'https://learn.microsoft.com/en-us/entra/architecture/architecture-icons', sourceFile: 'third_party/MICROSOFT-ICON-TERMS.docx', provenanceFile: 'assets/icons/ENTRA-SOURCE.json' }
};
await writeFile(join(root, 'data', 'icon-sources.json'), `${JSON.stringify(sourceIndex, null, 2)}\n`);
await cp(join(staging, 'azure-icons', 'Azure_Public_Service_Icons', 'Microsoft_Terms_of_Use.pdf'), join(root, 'third_party', 'AZURE-ICON-TERMS.pdf'));
await cp(join(staging, 'azure-icons', 'Azure_Public_Service_Icons', 'Azure_Icons_FAQ.pdf'), join(root, 'third_party', 'AZURE-ICON-FAQ.pdf'));
console.log(JSON.stringify({ entries: out.length, devicon: deviconMetadata.filter(item => item.versions?.svg?.includes('original')).length,
  aws: awsFiles.length, azure: out.filter(item => item.source === 'azure-architecture-icons').length,
  groups: out.filter(item => item.source === 'aws-architecture-icons' && item.category === 'group').length }, null, 2));
