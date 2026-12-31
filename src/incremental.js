import { createHash, randomUUID } from 'node:crypto';
import { open, readFile, readdir, mkdir, rename, rm, unlink, writeFile } from 'node:fs/promises';
import { basename, dirname, extname, isAbsolute, resolve } from 'node:path';
import { InputError } from './model.js';
import { readConfig } from './config.js';
import { render, resolveView } from './diagram.js';

const fail = message => { throw new InputError(message); };
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const sidecar = source => resolve(`${source}.nodiagranm`);
const statePath = source => resolve(sidecar(source), 'state.json');
const lockPath = source => resolve(sidecar(source), 'transaction.lock');
const journalPath = source => resolve(sidecar(source), 'transaction.json');
const revision = (generation, digest) => `r${generation}-${digest.slice(0, 16)}`;
const bytesJson = value => Buffer.from(`${JSON.stringify(value, null, 2)}\n`, 'utf8');
const json = (bytes, name) => {
  try { return JSON.parse(bytes.toString('utf8')); }
  catch { fail(`${name}: JSON inválido; confira a codificação UTF-8 e a sintaxe.`); }
};
const canonical = value => JSON.stringify(value, (_key, item) => {
  if (!item || typeof item !== 'object' || Array.isArray(item)) return item;
  return Object.fromEntries(Object.keys(item).sort().map(key => [key, item[key]]));
});
const semanticHash = bytes => hash(Buffer.from(canonical(json(bytes, 'Modelo')), 'utf8'));

function collections(model) {
  if (model.diagram === 'activity') return ['systems', 'lanes', 'nodes', 'flows', 'groups'];
  if (model.diagram === 'usecase') return ['systems', 'actors', 'useCases', 'relationships', 'groups'];
  return ['nodes', 'instances', 'externals', 'people', 'relationships', 'groups'];
}
function edgeCollection(model) {
  return model.diagram === 'activity' ? 'flows' : 'relationships';
}
function edgeSignature(collection, edge) {
  if (collection === 'flows') return [edge.from, edge.to, edge.guard ?? '', edge.label ?? ''];
  if (edge.type === 'association') return [edge.type, ...[edge.from, edge.to].sort()];
  if (edge.type) return [edge.type, edge.from, edge.to, edge.condition ?? ''];
  return [edge.from, edge.to, edge.label, edge.technology ?? ''];
}
function allIds(model, omitEdges = false) {
  const ids = new Set();
  for (const key of collections(model)) {
    if (omitEdges && key === edgeCollection(model)) continue;
    for (const item of model[key] ?? []) if (typeof item.id === 'string') ids.add(item.id);
  }
  return ids;
}
function edgeIds(model) {
  const key = edgeCollection(model), items = model[key] ?? [], occupied = allIds(model, true);
  for (const item of items) if (item.id) occupied.add(item.id);
  return items.map(item => {
    if (item.id) return item.id;
    const stem = `edge_${hash(Buffer.from(JSON.stringify([key, edgeSignature(key, item)]))).slice(0, 18)}`;
    let candidate = stem, suffix = 2;
    while (occupied.has(candidate)) candidate = `${stem}_${suffix++}`;
    occupied.add(candidate);
    return candidate;
  });
}
function entryId(model, collection, item, index) {
  if (item.id) return item.id;
  if (collection === edgeCollection(model)) return edgeIds(model)[index];
  return undefined;
}
function elements(model) {
  const result = [];
  for (const collection of collections(model)) {
    const items = model[collection] ?? [];
    items.forEach((item, index) => result.push({ collection, id: entryId(model, collection, item, index), item }));
  }
  return result;
}
function findEntry(model, collection, id) {
  if (!collections(model).includes(collection)) fail(`Delta: coleção "${collection}" não existe nesta notação.`);
  const items = model[collection] ?? [];
  const index = items.findIndex((item, i) => entryId(model, collection, item, i) === id);
  return index < 0 ? undefined : { items, index, item: items[index] };
}
function assignedId(model, collection, item) {
  if (collection !== edgeCollection(model) || item.id) return item.id;
  const id = edgeIds({ ...model, [collection]: [...(model[collection] ?? []), item] }).at(-1);
  return id;
}

async function readSource(source) {
  let bytes;
  try { bytes = await readFile(source); }
  catch (error) { if (error.code === 'ENOENT') fail(`Modelo não encontrado: ${source}`); throw error; }
  if (bytes.length > 1024 * 1024) fail('Modelo excede 1 MiB; divida o diagrama.');
  const model = json(bytes, 'Modelo');
  resolveView(model, { preferences: {}, overrides: {} });
  return { bytes, model };
}
async function readState(source, { required = false } = {}) {
  try {
    const bytes = await readFile(statePath(source));
    const state = json(bytes, 'Estado de edição');
    if (state.version !== 1 || !Number.isSafeInteger(state.generation) || state.generation < 1 ||
        typeof state.sourceHash !== 'string' || !/^[a-f0-9]{64}$/u.test(state.sourceHash) ||
        typeof state.pngHash !== 'string' || !/^[a-f0-9]{64}$/u.test(state.pngHash) ||
        typeof state.outputPath !== 'string' || !isAbsolute(state.outputPath) ||
        extname(state.outputPath).toLowerCase() !== '.png') fail(`Estado inválido: ${statePath(source)}. Preserve o arquivo e use nodiagranm recover ${source}.`);
    if (!state.renderOptions || typeof state.renderOptions !== 'object' || Array.isArray(state.renderOptions)) fail('Estado inválido: renderOptions ausente.');
    return { bytes, state };
  } catch (error) {
    if (error.code === 'ENOENT') {
      if (required) fail('Diagrama sem revisão rastreada. Gere uma revisão inicial com nodiagranm track modelo.json.');
      return undefined;
    }
    throw error;
  }
}
async function integrity(source, sourceBytes, state) {
  const sourceHash = semanticHash(sourceBytes);
  if (state.revision !== revision(state.generation, state.sourceHash)) return { sourceHash, pngHash: undefined, ok: false, reason: 'estado de revisão inconsistente' };
  let pngBytes;
  try { pngBytes = await readFile(state.outputPath); }
  catch (error) { if (error.code === 'ENOENT') return { sourceHash, pngHash: undefined, ok: false, reason: 'PNG ausente' }; throw error; }
  const pngHash = hash(pngBytes);
  return { sourceHash, pngHash, ok: sourceHash === state.sourceHash && pngHash === state.pngHash, reason: sourceHash !== state.sourceHash ? 'modelo alterado fora da ferramenta' : pngHash !== state.pngHash ? 'PNG alterado ou ausente' : undefined };
}
async function requireCurrent(source, sourceBytes) {
  const loaded = await readState(source, { required: true });
  const check = await integrity(source, sourceBytes, loaded.state);
  if (!check.ok) fail(`Conflito de revisão: ${check.reason}. Arquivos foram preservados. Compare-os; se a alteração externa for intencional, use track --rebase.`);
  if (loaded.state.revision !== revision(loaded.state.generation, loaded.state.sourceHash)) fail('Estado inconsistente: a revisão não corresponde ao modelo rastreado. Preserve os arquivos e execute recover.');
  return { ...loaded, integrity: check };
}

async function writeAtomic(path, contents) {
  await mkdir(dirname(path), { recursive: true });
  const temp = resolve(dirname(path), `.${basename(path)}.${randomUUID()}.tmp`);
  try { await writeFile(temp, contents, { flag: 'wx' }); await rename(temp, path); }
  finally { await unlink(temp).catch(() => {}); }
}
function pidAlive(pid) {
  if (!Number.isInteger(pid) || pid < 1) return false;
  try { process.kill(pid, 0); return true; }
  catch (error) { return error.code === 'EPERM'; }
}
function safeTransactionPath(source, target, outputPath) {
  return target === source || target === statePath(source) || target === outputPath;
}
async function createHistory(source, sourceBytes, pngBytes, stateBytes, state) {
  const root = resolve(sidecar(source), 'history');
  await mkdir(root, { recursive: true });
  const id = `${state.revision}__${randomUUID()}`;
  const dir = resolve(root, id);
  const temp = resolve(root, `.${id}.tmp`);
  try {
    await mkdir(temp, { recursive: false });
    await writeFile(resolve(temp, 'source.json'), sourceBytes, { flag: 'wx' });
    await writeFile(resolve(temp, 'diagram.png'), pngBytes, { flag: 'wx' });
    await writeFile(resolve(temp, 'state.json'), stateBytes, { flag: 'wx' });
    await writeFile(resolve(temp, 'record.json'), bytesJson({ revision: state.revision, generation: state.generation, outputPath: state.outputPath, recordedAt: new Date().toISOString() }), { flag: 'wx' });
    await rename(temp, dir);
  } catch (error) { await rm(temp, { recursive: true, force: true }); throw error; }
  return id;
}

/** Replaces a small set of local files as a recoverable transaction. Recovery restores the old bytes. */
export async function commitFiles(source, replacements, { beforeWrite, afterWrite } = {}) {
  const lock = lockPath(source), journal = journalPath(source), root = resolve(sidecar(source), 'transactions');
  await mkdir(root, { recursive: true });
  const transactionId = randomUUID(), transactionDir = resolve(root, transactionId);
  let lockHandle;
  try { lockHandle = await open(lock, 'wx'); }
  catch (error) {
    if (error.code === 'EEXIST') fail(`Outra edição está ativa ou foi interrompida para ${source}. Aguarde ou execute nodiagranm recover ${source}.`);
    throw error;
  }
  await lockHandle.writeFile(JSON.stringify({ pid: process.pid, transactionId, startedAt: new Date().toISOString() }));
  await lockHandle.close();
  try {
    await mkdir(transactionDir, { recursive: false });
    if (beforeWrite) await beforeWrite();
    const files = [];
    for (let index = 0; index < replacements.length; index++) {
      const replacement = replacements[index], target = resolve(replacement.path);
      let old;
      try { old = await readFile(target); }
      catch (error) { if (error.code !== 'ENOENT') throw error; }
      const backup = `snapshot-${index}.bin`;
      if (old !== undefined) await writeFile(resolve(transactionDir, backup), old, { flag: 'wx' });
      files.push({ path: target, backup, existed: old !== undefined, contents: replacement.contents === null ? null : Buffer.from(replacement.contents).toString('base64') });
    }
    const outputPath = replacements.find(item => extname(item.path).toLowerCase() === '.png')?.path;
    const record = { version: 1, transactionId, sourcePath: source, statePath: statePath(source), outputPath, files };
    await writeAtomic(journal, bytesJson(record));
    for (let index = 0; index < files.length; index++) {
      const file = files[index];
      if (file.contents === null) await unlink(file.path).catch(error => { if (error.code !== 'ENOENT') throw error; });
      else await writeAtomic(file.path, Buffer.from(file.contents, 'base64'));
      if (afterWrite) await afterWrite(index, file.path);
    }
    await unlink(journal);
    await rm(transactionDir, { recursive: true, force: true }).catch(() => {});
    await unlink(lock).catch(() => {});
  } catch (error) {
    try { await recoverTransaction(source, { allowCurrentProcess: true }); }
    catch (rollbackError) { throw new Error(`Falha ao gravar e a recuperação também falhou. Preserve ${sidecar(source)}; detalhe de recuperação: ${rollbackError.message}`, { cause: error }); }
    throw error;
  }
}

export async function recoverTransaction(source, { allowCurrentProcess = false } = {}) {
  const lock = lockPath(source), journal = journalPath(source);
  let lockInfo;
  try { lockInfo = json(await readFile(lock), 'Trava de edição'); }
  catch (error) { if (error.code !== 'ENOENT') fail(`Trava inválida em ${lock}. Preserve-a e confira se outra edição está em execução.`); }
  if (lockInfo && !allowCurrentProcess && pidAlive(lockInfo.pid)) fail(`A edição para ${source} ainda está ativa no processo ${lockInfo.pid}; aguarde sua conclusão antes de recuperar.`);
  let record;
  try { record = json(await readFile(journal), 'Registro de recuperação'); }
  catch (error) {
    if (error.code === 'ENOENT') {
      if (lockInfo) {
        if (typeof lockInfo.transactionId === 'string' && /^[a-f0-9-]{36}$/u.test(lockInfo.transactionId)) await rm(resolve(sidecar(source), 'transactions', lockInfo.transactionId), { recursive: true, force: true });
        await unlink(lock);
      }
      return { recovered: false, message: lockInfo ? 'Nenhum arquivo foi alterado; trava interrompida removida.' : 'Nenhuma transação pendente.' };
    }
    throw error;
  }
  if (record.version !== 1 || record.sourcePath !== source || record.statePath !== statePath(source) || typeof record.transactionId !== 'string' || !/^[a-f0-9-]{36}$/u.test(record.transactionId) || !Array.isArray(record.files) ||
      typeof record.outputPath !== 'string' || !isAbsolute(record.outputPath) || extname(record.outputPath).toLowerCase() !== '.png' || record.outputPath === source || record.outputPath === statePath(source)) fail(`Registro de recuperação inválido em ${journal}; nenhum arquivo foi alterado.`);
  const transactionDir = resolve(sidecar(source), 'transactions', record.transactionId);
  for (const file of record.files) {
    if (!file || !safeTransactionPath(source, resolve(file.path), record.outputPath) || typeof file.backup !== 'string' || basename(file.backup) !== file.backup || typeof file.existed !== 'boolean') fail('Registro de recuperação aponta para caminho inválido; nenhum arquivo foi alterado.');
  }
  for (const file of [...record.files].reverse()) {
    const target = resolve(file.path);
    if (file.existed) await writeAtomic(target, await readFile(resolve(transactionDir, file.backup)));
    else await unlink(target).catch(error => { if (error.code !== 'ENOENT') throw error; });
  }
  await unlink(journal);
  await rm(transactionDir, { recursive: true, force: true });
  await unlink(lock).catch(error => { if (error.code !== 'ENOENT') throw error; });
  return { recovered: true, message: 'Arquivos restaurados à revisão anterior.' };
}

function scalar(value, max = 360) {
  const result = JSON.stringify(value);
  return result.length > max ? `${result.slice(0, max - 3)}...` : result;
}
function summarizeDiff(before, after) {
  const oldEntries = new Map(elements(before).map(entry => [`${entry.collection}/${entry.id}`, entry.item]));
  const newEntries = new Map(elements(after).map(entry => [`${entry.collection}/${entry.id}`, entry.item]));
  const keys = new Set([...oldEntries.keys(), ...newEntries.keys()]), changes = [];
  for (const key of keys) {
    const oldValue = oldEntries.get(key), newValue = newEntries.get(key);
    if (oldValue === undefined) changes.push({ type: 'add', key, after: newValue });
    else if (newValue === undefined) changes.push({ type: 'remove', key, before: oldValue });
    else if (canonical(oldValue) !== canonical(newValue)) changes.push({ type: 'update', key, before: oldValue, after: newValue });
  }
  const oldRoot = Object.fromEntries(Object.entries(before).filter(([key]) => !collections(before).includes(key)));
  const newRoot = Object.fromEntries(Object.entries(after).filter(([key]) => !collections(after).includes(key)));
  if (canonical(oldRoot) !== canonical(newRoot)) changes.unshift({ type: 'update', key: 'model/diagram', before: oldRoot, after: newRoot });
  return changes;
}
function formatDiff(changes) {
  if (!changes.length) return 'Sem alterações no modelo.';
  const lines = changes.slice(0, 50).map(change => change.type === 'add' ? `+ ${change.key} ${scalar(change.after)}` : change.type === 'remove' ? `- ${change.key} ${scalar(change.before)}` : `~ ${change.key}\n  antes: ${scalar(change.before)}\n  depois: ${scalar(change.after)}`);
  if (changes.length > 50) lines.push(`… mais ${changes.length - 50} alterações.`);
  return lines.join('\n');
}

function applyOperations(original, delta) {
  if (!delta || typeof delta !== 'object' || Array.isArray(delta) || Object.keys(delta).some(key => !['baseRevision', 'operations'].includes(key))) fail('Delta: use somente baseRevision e operations.');
  if (typeof delta.baseRevision !== 'string' || !/^r\d+-[a-f0-9]{16}$/u.test(delta.baseRevision)) fail('Delta.baseRevision: use a revisão exibida por nodiagranm query.');
  if (!Array.isArray(delta.operations) || delta.operations.length < 1 || delta.operations.length > 100) fail('Delta.operations: informe de 1 a 100 operações.');
  const model = structuredClone(original), touched = new Set();
  for (let index = 0; index < delta.operations.length; index++) {
    const operation = delta.operations[index], path = `operations[${index}]`;
    if (!operation || typeof operation !== 'object' || Array.isArray(operation)) fail(`${path}: esperado objeto.`);
    if (!['add', 'update', 'remove'].includes(operation.op)) fail(`${path}.op: use add, update ou remove.`);
    const requiredKeys = operation.op === 'add' ? ['op', 'collection', 'value'] : operation.op === 'update' ? ['op', 'collection', 'id', 'set'] : ['op', 'collection', 'id', 'cascade'];
    for (const key of Object.keys(operation)) if (!requiredKeys.includes(key)) fail(`${path}.${key}: campo desconhecido.`);
    if (operation.collection === 'model') {
      if (operation.op !== 'update' || operation.id !== 'diagram' || !operation.set || typeof operation.set !== 'object' || Array.isArray(operation.set)) fail(`${path}: model aceita somente update com id "diagram" e set.`);
      const key = 'model/diagram'; if (touched.has(key)) fail(`${path}: a mesma entidade não pode aparecer duas vezes no delta.`); touched.add(key);
      for (const [field, value] of Object.entries(operation.set)) {
        if (['version', 'diagram'].includes(field) || ['__proto__', 'prototype', 'constructor'].includes(field)) fail(`${path}.set.${field}: campo imutável ou inválido.`);
        if (value === null) delete model[field]; else model[field] = structuredClone(value);
      }
      continue;
    }
    const collection = operation.collection;
    if (typeof collection !== 'string' || !collections(model).includes(collection)) fail(`${path}.collection: coleção ausente ou incompatível com a notação.`);
    if (!Array.isArray(model[collection])) model[collection] = [];
    if (operation.op === 'add') {
      if (!operation.value || typeof operation.value !== 'object' || Array.isArray(operation.value)) fail(`${path}.value: esperado objeto.`);
      const value = structuredClone(operation.value);
      if (!value.id) value.id = assignedId(model, collection, value);
      const key = `${collection}/${value.id}`; if (touched.has(key)) fail(`${path}: a mesma entidade não pode aparecer duas vezes no delta.`); touched.add(key);
      model[collection].push(value);
    } else {
      if (typeof operation.id !== 'string' || !operation.id) fail(`${path}.id: informe o ID da entidade.`);
      const key = `${collection}/${operation.id}`; if (touched.has(key)) fail(`${path}: a mesma entidade não pode aparecer duas vezes no delta.`); touched.add(key);
      const entry = findEntry(model, collection, operation.id);
      if (!entry) fail(`${path}.id: ID "${operation.id}" não existe em ${collection}.`);
      if (operation.op === 'update') {
        if (!operation.set || typeof operation.set !== 'object' || Array.isArray(operation.set) || Object.keys(operation.set).length === 0) fail(`${path}.set: informe campos para alterar.`);
        if (Object.hasOwn(operation.set, 'id')) fail(`${path}.set.id: ID é imutável; use outra operação para adicionar um elemento.`);
        if (collection === edgeCollection(model) && !entry.item.id) entry.item.id = operation.id;
        for (const [field, value] of Object.entries(operation.set)) {
          if (['__proto__', 'prototype', 'constructor'].includes(field)) fail(`${path}.set.${field}: campo inválido.`);
          if (value === null) delete entry.item[field]; else entry.item[field] = structuredClone(value);
        }
      } else {
        if (operation.cascade !== undefined && typeof operation.cascade !== 'boolean') fail(`${path}.cascade: use true ou false.`);
        const refs = [];
        for (const otherCollection of collections(model)) {
          for (const item of model[otherCollection] ?? []) {
            if (otherCollection === collection && item === entry.item) continue;
            if (item.id === operation.id && otherCollection === 'groups' && item === entry.item) continue;
            if (['from', 'to'].some(field => item[field] === operation.id)) refs.push({ collection: otherCollection, item, kind: 'edge' });
            for (const field of ['parent', 'system', 'lane']) if (item[field] === operation.id) refs.push({ collection: otherCollection, item, kind: field });
            if (item.group === operation.id && collection === 'groups') refs.push({ collection: otherCollection, item, kind: 'group' });
          }
        }
        const hard = refs.filter(ref => ref.kind !== 'edge' && ref.kind !== 'group');
        if (hard.length) fail(`${path}: remoção recusada; ${hard.slice(0, 5).map(ref => `${ref.item.id}.${ref.kind} em ${ref.collection}`).join(', ')} depende deste item. Remova ou altere cada referência explicitamente.`);
        const removable = refs.filter(ref => ref.kind === 'edge' || ref.kind === 'group');
        if (removable.length && operation.cascade !== true) fail(`${path}: há ${removable.length} relação(ões) ou associação(ões) dependente(s); use cascade:true para removê-las ou altere-as explicitamente.`);
        for (const ref of removable) {
          if (ref.kind === 'edge') model[ref.collection] = model[ref.collection].filter(item => item !== ref.item);
          else delete ref.item.group;
        }
        entry.items.splice(entry.index, 1);
      }
    }
  }
  resolveView(model, { preferences: {}, overrides: {} });
  return model;
}

function cliPath(args, subcommand) {
  const sourceArg = args.shift();
  if (!sourceArg || sourceArg.startsWith('-')) fail(`Uso: nodiagranm ${subcommand} modelo.json; consulte nodiagranm --help.`);
  return resolve(sourceArg);
}
function parseFlags(args, schema) {
  const values = {};
  for (let index = 0; index < args.length; index++) {
    const arg = args[index];
    if (!Object.hasOwn(schema, arg)) fail(`Opção desconhecida: ${arg}.`);
    const key = schema[arg];
    if (key === true) { if (values[arg]) fail(`Opção repetida: ${arg}.`); values[arg] = true; }
    else {
      if (values[arg] !== undefined) fail(`Opção repetida: ${arg}.`);
      const value = args[++index]; if (!value || value.startsWith('--')) fail(`${arg}: informe um valor.`); values[arg] = value;
    }
  }
  return values;
}

export async function queryCommand(args) {
  const source = cliPath(args, 'query'), options = parseFlags(args, { '--id': 'id', '--self': true, '--related': true, '--json': true });
  if ((options['--self'] || options['--related']) && !options['--id']) fail('query --self e --related exigem --id ID.');
  if (options['--self'] && options['--related']) fail('Escolha --self ou --related, não ambos.');
  const { bytes, model } = await readSource(source), loaded = await readState(source), entries = elements(model);
  let selected = entries;
  if (options['--id']) {
    const target = entries.find(entry => entry.id === options['--id']);
    if (!target) fail(`ID "${options['--id']}" não existe no modelo.`);
    const ids = new Set([target.id]), edgeKey = edgeCollection(model);
    let relatedEdges = [];
    if (options['--related']) {
      if (target.collection === edgeKey) {
        ids.add(target.item.from); ids.add(target.item.to);
      } else {
        for (const field of ['parent', 'group', 'system', 'lane']) if (target.item[field]) ids.add(target.item[field]);
        for (const entry of entries) {
          if (['parent', 'group', 'system', 'lane'].some(field => entry.item[field] === target.id)) ids.add(entry.id);
        }
        relatedEdges = entries.filter(entry => entry.collection === edgeKey && (entry.item.from === target.id || entry.item.to === target.id));
        for (const edge of relatedEdges) { ids.add(edge.item.from); ids.add(edge.item.to); }
      }
      if (target.collection === edgeKey) relatedEdges = [target];
      selected = entries.filter(entry => ids.has(entry.id) || relatedEdges.includes(entry));
    } else selected = [target];
  }
  const check = loaded ? await integrity(source, bytes, loaded.state) : undefined;
  const result = {
    diagram: model.diagram ?? 'deployment',
    ...(options['--id'] ? {} : { context: Object.fromEntries(Object.entries(model).filter(([key]) => !['version', ...collections(model)].includes(key))) }),
    revision: loaded?.state.revision ?? null,
    baseRevision: loaded && check.ok ? loaded.state.revision : null,
    tracked: Boolean(loaded && check.ok), integrity: loaded ? check.reason ?? 'íntegra' : 'sem revisão rastreada',
    elements: selected.map(entry => ({ collection: entry.collection, id: entry.id, ...entry.item }))
  };
  if (options['--json']) console.log(JSON.stringify(result));
  else {
    const title = result.context?.title ?? model.title ?? model.name ?? (options['--id'] ? `ID ${options['--id']}` : result.diagram);
    console.log(`${result.diagram}: ${title}`);
    console.log(`Revisão: ${result.revision ?? 'não rastreada'}`);
    console.log(`Integridade: ${result.integrity}`);
    for (const entry of result.elements) {
      const detail = ['from', 'to', 'label', 'guard', 'condition', 'type'].filter(key => entry[key] !== undefined).map(key => `${key}=${JSON.stringify(entry[key])}`).join(' ');
      const name = entry.name ?? entry.label ?? entry.type ?? '';
      console.log(`- ${entry.collection}/${entry.id}: ${name}${detail ? ` (${detail})` : ''}`);
    }
    if (!loaded) console.log('Para aplicar um delta, primeiro registre uma revisão com nodiagranm track modelo.json.');
  }
}

export async function trackCommand(args) {
  const source = cliPath(args, 'track'), options = parseFlags(args, { '-o': 'output', '--output': 'output', '--replace': true, '--rebase': true, '--no-config': true });
  if (options['--replace'] && options['--rebase']) fail('Escolha --replace para um PNG ainda não rastreado ou --rebase para adotar alterações de um modelo já rastreado.');
  const { bytes, model } = await readSource(source);
  const prior = await readState(source);
  if (prior && !options['--rebase']) fail('Este modelo já está rastreado. Use track --rebase para adotar alterações externas, preservar o histórico e gerar uma nova revisão.');
  if (!prior && options['--rebase']) fail('--rebase exige um modelo já rastreado.');
  const requestedOutput = options['-o'] ?? options['--output'];
  const output = prior ? prior.state.outputPath : resolve(requestedOutput ?? source.replace(/\.[^./\\]+$/u, '') + '.png');
  if (prior && requestedOutput && resolve(requestedOutput) !== output) fail('--rebase mantém o caminho do PNG rastreado; use uma cópia separada para outro destino.');
  if (extname(output).toLowerCase() !== '.png' || output.toLowerCase() === source.toLowerCase()) fail('track exige um caminho .png diferente do modelo.');
  let oldPng;
  try { oldPng = await readFile(output); if (!options['--replace'] && !prior) fail(`PNG já existe: ${output}. Confira-o e repita com --replace para substituí-lo explicitamente.`); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  if (prior && !oldPng) fail(`PNG rastreado ausente: ${output}. Recupere-o antes de criar outra revisão.`);
  const preferences = prior ? prior.state.renderOptions.preferences : options['--no-config'] ? {} : await readConfig();
  const renderOptions = prior ? prior.state.renderOptions : { preferences, overrides: {} };
  const rendered = await render(model, renderOptions);
  const generation = prior ? prior.state.generation + 1 : 1, sourceHash = semanticHash(bytes), pngHash = hash(rendered.png);
  if (!Number.isSafeInteger(generation)) fail('Limite de revisões atingido; arquive o modelo e inicie outra linha de edição.');
  const state = { version: 1, generation, revision: revision(generation, sourceHash), sourceHash, pngHash, outputPath: output, renderOptions };
  await commitFiles(source, [{ path: output, contents: rendered.png }, { path: statePath(source), contents: bytesJson(state) }], {
    beforeWrite: async () => {
      const liveSource = await readFile(source);
      if (hash(liveSource) !== hash(bytes)) fail('O modelo mudou durante a preparação; consulte-o novamente e repita track.');
      const livePrior = await readState(source);
      if (prior ? !livePrior || hash(livePrior.bytes) !== hash(prior.bytes) : livePrior !== undefined) fail('A revisão mudou durante a preparação; consulte o estado e repita track.');
      let livePng;
      try { livePng = await readFile(output); } catch (error) { if (error.code !== 'ENOENT') throw error; }
      if ((oldPng === undefined) !== (livePng === undefined) || oldPng && hash(oldPng) !== hash(livePng)) fail('O PNG mudou durante a preparação; confira-o e repita track.');
      if (prior) await createHistory(source, bytes, oldPng, prior.bytes, prior.state);
    }
  });
  console.log(prior ? `Nova revisão adotada: ${state.revision}` : `Revisão inicial: ${state.revision}`);
  console.log(`PNG: ${output}`);
}

export async function applyCommand(args) {
  const source = cliPath(args, 'apply'), options = parseFlags(args, { '--delta': 'delta', '--dry-run': true, '--apply': true, '--if-revision': 'revision', '--json': true });
  if (!options['--delta']) fail('apply exige --delta arquivo.json.');
  if (Boolean(options['--dry-run']) === Boolean(options['--apply'])) fail('Escolha exatamente uma opção: --dry-run ou --apply.');
  const { bytes, model } = await readSource(source), tracked = await requireCurrent(source, bytes), deltaBytes = await readFile(resolve(options['--delta']));
  if (deltaBytes.length > 1024 * 1024) fail('Delta excede 1 MiB; divida a alteração.');
  const delta = json(deltaBytes, 'Delta');
  const expected = options['--if-revision'] ?? delta.baseRevision;
  if (expected !== tracked.state.revision || delta.baseRevision !== tracked.state.revision) fail(`Revisão desatualizada: atual ${tracked.state.revision}; delta ${delta.baseRevision}${options['--if-revision'] ? `; solicitada ${options['--if-revision']}` : ''}. Consulte os IDs novamente e gere um delta novo.`);
  const changed = applyOperations(model, delta), changes = summarizeDiff(model, changed);
  if (!changes.length) fail('Delta sem mudanças efetivas.');
  const result = await render(changed, tracked.state.renderOptions);
  const newSource = bytesJson(changed), generation = tracked.state.generation + 1;
  if (!Number.isSafeInteger(generation)) fail('Limite de revisões atingido; arquive o modelo e inicie outra linha de edição.');
  const nextState = { ...tracked.state, generation, revision: revision(generation, semanticHash(newSource)), sourceHash: semanticHash(newSource), pngHash: hash(result.png) };
  if (options['--dry-run']) {
    if (options['--json']) console.log(JSON.stringify({ baseRevision: tracked.state.revision, changes }));
    else console.log(`Revisão: ${tracked.state.revision} → ${nextState.revision}\n${formatDiff(changes)}\nDry-run: nenhum arquivo foi alterado.`);
    return;
  }
  await commitFiles(source, [
    { path: source, contents: newSource },
    { path: tracked.state.outputPath, contents: result.png },
    { path: statePath(source), contents: bytesJson(nextState) }
  ], { beforeWrite: async () => {
    const liveSource = await readFile(source), liveState = await requireCurrent(source, liveSource);
    if (liveState.state.revision !== tracked.state.revision || hash(liveSource) !== hash(bytes)) fail('Conflito: o modelo mudou enquanto o delta era preparado. Consulte novamente e gere outro delta.');
    const livePng = await readFile(tracked.state.outputPath);
    if (hash(livePng) !== tracked.state.pngHash) fail('Conflito: o PNG mudou enquanto o delta era preparado. Nenhum arquivo foi substituído.');
    await createHistory(source, bytes, livePng, liveState.bytes, liveState.state);
  } });
  if (options['--json']) console.log(JSON.stringify({ revision: nextState.revision }));
  else console.log(`Revisão: ${tracked.state.revision} → ${nextState.revision}\n${formatDiff(changes)}\nAplicado. PNG atualizado: ${tracked.state.outputPath}`);
}

export async function historyCommand(args) {
  const source = cliPath(args, 'history'), options = parseFlags(args, { '--json': true });
  const loaded = await readState(source, { required: true }), root = resolve(sidecar(source), 'history');
  let names = [];
  try { names = (await readdir(root, { withFileTypes: true })).filter(entry => entry.isDirectory()).map(entry => entry.name); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  const result = [];
  for (const name of names) {
    try { result.push(json(await readFile(resolve(root, name, 'record.json')), name)); }
    catch (error) { if (!(error instanceof InputError)) throw error; }
  }
  result.sort((a, b) => b.generation - a.generation || b.recordedAt.localeCompare(a.recordedAt));
  if (options['--json']) console.log(JSON.stringify({ current: loaded.state.revision, history: result }, null, 2));
  else { console.log(`Atual: ${loaded.state.revision}`); for (const item of result) console.log(`- ${item.revision} (${item.recordedAt})`); if (!result.length) console.log('Sem revisões anteriores.'); }
}

export async function revertCommand(args) {
  const source = cliPath(args, 'revert'), options = parseFlags(args, { '--to': 'target', '--if-revision': 'revision', '--dry-run': true, '--apply': true });
  if (!options['--to'] || !options['--if-revision']) fail('revert exige --to revisão e --if-revision revisão-atual.');
  if (Boolean(options['--dry-run']) === Boolean(options['--apply'])) fail('Escolha exatamente uma opção: --dry-run ou --apply.');
  const { bytes, model } = await readSource(source), tracked = await requireCurrent(source, bytes);
  if (tracked.state.revision !== options['--if-revision']) fail(`Conflito de revisão: atual ${tracked.state.revision}; solicitada ${options['--if-revision']}.`);
  const root = resolve(sidecar(source), 'history');
  const directories = (await readdir(root, { withFileTypes: true }).catch(error => error.code === 'ENOENT' ? [] : Promise.reject(error))).filter(entry => entry.isDirectory());
  let target;
  for (const directory of directories) {
    if (!directory.name.startsWith(`${options['--to']}__`)) continue;
    try {
      const sourceBytes = await readFile(resolve(root, directory.name, 'source.json'));
      const oldState = json(await readFile(resolve(root, directory.name, 'state.json')), 'Revisão histórica');
      if (!target || oldState.generation > target.state.generation) target = { sourceBytes, state: oldState };
    } catch (error) { if (!(error instanceof InputError)) throw error; }
  }
  if (!target) fail(`Revisão histórica não encontrada: ${options['--to']}.`);
  const targetModel = json(target.sourceBytes, 'Modelo histórico');
  resolveView(targetModel, { preferences: {}, overrides: {} });
  const rendered = await render(targetModel, tracked.state.renderOptions);
  const next = { ...tracked.state, generation: tracked.state.generation + 1, sourceHash: semanticHash(target.sourceBytes), pngHash: hash(rendered.png) };
  if (!Number.isSafeInteger(next.generation)) fail('Limite de revisões atingido; arquive o modelo e inicie outra linha de edição.');
  next.revision = revision(next.generation, next.sourceHash);
  const changes = summarizeDiff(model, targetModel);
  console.log(`Reversão proposta: ${tracked.state.revision} → ${next.revision}; conteúdo de ${options['--to']} será restaurado e o PNG será renderizado novamente.\n${formatDiff(changes)}`);
  if (options['--dry-run']) return console.log('Dry-run: nenhum arquivo foi alterado.');
  await commitFiles(source, [
    { path: source, contents: target.sourceBytes },
    { path: tracked.state.outputPath, contents: rendered.png },
    { path: statePath(source), contents: bytesJson(next) }
  ], { beforeWrite: async () => {
    const liveSource = await readFile(source), liveState = await requireCurrent(source, liveSource);
    if (liveState.state.revision !== tracked.state.revision || hash(liveSource) !== hash(bytes)) fail('Conflito: o modelo mudou durante a preparação da reversão. Consulte novamente.');
    const livePng = await readFile(tracked.state.outputPath);
    if (hash(livePng) !== tracked.state.pngHash) fail('Conflito: o PNG mudou durante a preparação da reversão.');
    await createHistory(source, bytes, livePng, liveState.bytes, liveState.state);
  } });
  console.log(`Reversão aplicada. Revisão atual: ${next.revision}`);
}

export async function incrementalCommand(args) {
  const command = args[0], rest = args.slice(1);
  if (command === 'query') return queryCommand(rest);
  if (command === 'track') return trackCommand(rest);
  if (command === 'apply') return applyCommand(rest);
  if (command === 'history') return historyCommand(rest);
  if (command === 'revert') return revertCommand(rest);
  if (command === 'recover') {
    const source = cliPath(rest, 'recover'); if (rest.length) fail('recover não aceita opções.');
    const result = await recoverTransaction(source); console.log(result.message); return;
  }
  fail(`Comando incremental desconhecido: ${command}. Use query, track, apply, history, revert ou recover.`);
}

export { elements as modelElements };
