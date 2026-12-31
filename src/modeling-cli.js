import { readFile, stat, open, unlink } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import { InputError } from './model.js';
import { render, validate } from './diagram.js';
import { createModel, contextForDraft, modelingOptions, withApprovedTechnologies, contextualMarkdown } from './modeling.js';
import { adviseTechnologies, advisePassage } from './technology-advice.js';
import { suggestPassage } from './passage-suggestions.js';

const fail = message => { throw new InputError(message); };
const json = value => Buffer.from(JSON.stringify(value, null, 2) + '\n', 'utf8');
async function readJson(path, label) {
  const info = await stat(path);
  if (!info.isFile() || info.size > 1024 * 1024) fail(label + ': informe um arquivo JSON de até 1 MiB.');
  const bytes = await readFile(path);
  try { return JSON.parse(bytes.toString('utf8')); }
  catch { fail(label + ': JSON inválido; use UTF-8 sem BOM.'); }
}
async function writeNew(files) {
  const paths = files.map(([path]) => resolve(path).toLowerCase());
  if (new Set(paths).size !== paths.length) fail('As saídas devem ter caminhos diferentes.');
  const created = [];
  try {
    for (const [path, bytes] of files) {
      let handle;
      try { handle = await open(path, 'wx'); }
      catch (error) {
        if (error.code === 'EEXIST') fail('Saída já existe: ' + path + '. Escolha um caminho novo.');
        throw error;
      }
      created.push(path);
      try { await handle.writeFile(bytes); } finally { await handle.close(); }
    }
  } catch (error) {
    for (const path of created) await unlink(path).catch(() => {});
    throw error;
  }
}
function parse(args, allowed) {
  const options = {}, positional = [];
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg.startsWith('-')) {
      if (!allowed.includes(arg) || Object.hasOwn(options, arg)) fail('Opção desconhecida ou repetida: ' + arg + '.');
      const value = args[++i];
      if (!value || value.startsWith('-')) fail(arg + ': informe um valor.');
      options[arg] = value;
    } else positional.push(arg);
  }
  return { options, positional };
}
function number(value) {
  if (value === undefined) return undefined;
  if (!/^\d+$/u.test(value)) fail('--limit: use um número de 1 a 20.');
  return Number(value);
}
function outputPath(value, extension) {
  if (!value || extname(value).toLowerCase() !== extension) fail('-o exige um caminho com extensão ' + extension + '.');
  return resolve(value);
}
const options = { preferences: {}, overrides: {} };

export async function modelingCommand(args) {
  const [command, ...rest] = args;
  if (!command || ['--help', '-h'].includes(command)) {
    console.log('Uso: nodiagranm model options --diagram deployment|activity|usecase [--type T] [--query TERMO] [--limit 8]\n' +
      '     nodiagranm model create rascunho.json -o modelo.json [--context contexto.json]\n' +
      '     nodiagranm model prepare modelo.json -o copia.json --context contexto.json\n' +
      '     nodiagranm model export modelo.json -o imagem.png [--markdown arquivo.md] [--context contexto.json]\n' +
      '     nodiagranm model preview modelo.json -o previa.png\n' +
      '     nodiagranm model advise necessidades.json [--limit 8]\n' +
      '     nodiagranm model advise-passage passagem.json --plan plano.json [--limit 8]\n' +
      '     nodiagranm model suggest-passage passagem.json [--limit 3]');
    return;
  }
  if (command === 'options') {
    const { options: o, positional } = parse(rest, ['--diagram', '--type', '--query', '--limit']);
    if (positional.length || !o['--diagram']) fail('model options exige --diagram.');
    console.log(JSON.stringify(modelingOptions(o['--diagram'], {
      type: o['--type'], query: o['--query'], limit: number(o['--limit'])
    }), null, 2));
    return;
  }
  if (command === 'suggest-passage') {
    const { options: o, positional } = parse(rest, ['--limit']);
    if (positional.length !== 1) fail('model suggest-passage exige passagem.json.');
    console.log(JSON.stringify(suggestPassage(await readJson(positional[0], 'passagem'), { limit: number(o['--limit']) }), null, 2));
    return;
  }
  if (command === 'advise-passage') {
    const { options: o, positional } = parse(rest, ['--plan', '--limit']);
    if (positional.length !== 1 || !o['--plan']) fail('model advise-passage exige passagem.json e --plan plano.json.');
    const passage = await readJson(positional[0], 'passagem'), plan = await readJson(o['--plan'], 'plano');
    console.log(JSON.stringify(advisePassage(passage, plan, { limit: number(o['--limit']) }), null, 2));
    return;
  }
  if (command === 'advise') {
    const { options: o, positional } = parse(rest, ['--limit']);
    if (positional.length !== 1) fail('model advise exige necessidades.json.');
    console.log(JSON.stringify(adviseTechnologies(await readJson(positional[0], 'necessidades'), { limit: number(o['--limit']) }), null, 2));
    return;
  }
  if (!['create', 'prepare', 'export', 'preview'].includes(command)) fail('model: use options, create, prepare, export, preview, advise, advise-passage ou suggest-passage.');
  const allowed = command === 'preview' ? ['-o'] : command === 'export' ? ['-o', '--markdown', '--context'] : ['-o', '--context'];
  const { options: o, positional } = parse(rest, allowed);
  if (positional.length !== 1 || !o['-o']) fail('model ' + command + ' exige um arquivo de entrada e -o.');
  if (command === 'prepare' && !o['--context']) fail('model prepare exige --context.');
  const input = await readJson(positional[0], 'entrada');
  let context = o['--context'] ? await readJson(o['--context'], 'contexto') : undefined;
  let model = command === 'create' ? createModel(input) : input;
  if (command === 'create') context = contextForDraft(input, context);
  if (context === null) fail('contexto: esperado objeto.');
  validate(model, options);
  if (context) {
    const prepared = withApprovedTechnologies(model, context);
    if (command === 'export' && JSON.stringify(prepared) !== JSON.stringify(model))
      fail('O modelo não representa a decisão aprovada. Use model prepare para criar uma cópia revisada.');
    model = prepared;
  }
  const target = outputPath(o['-o'], ['create', 'prepare'].includes(command) ? '.json' : '.png');
  const stem = target.slice(0, -extname(target).length);
  const image = ['create', 'prepare'].includes(command) ? stem + '.png' : target;
  const markdown = o['--markdown'] ? outputPath(o['--markdown'], '.md') : stem + '.md';
  const { png, warnings } = await render(model, options);
  const files = [];
  if (['create', 'prepare'].includes(command)) files.push([target, json(model)]);
  files.push([image, png]);
  if (command !== 'preview') files.push([markdown, Buffer.from(contextualMarkdown(model, { context }), 'utf8')]);
  const contextPath = command === 'create' && context ? stem + '.context.json' : undefined;
  if (contextPath) files.push([contextPath, json(context)]);
  await writeNew(files);
  for (const warning of warnings) console.error('Aviso: ' + warning);
  console.log(JSON.stringify({ ...(command === 'create' || command === 'prepare' ? { source: target } : {}),
    image, ...(command === 'preview' ? {} : { markdown }), ...(contextPath ? { context: contextPath } : {}) }, null, 2));
}
