#!/usr/bin/env node
import { readFile, stat, writeFile, rename, unlink } from 'node:fs/promises';
import { dirname, basename, resolve, extname, relative } from 'node:path';
import { randomUUID } from 'node:crypto';
import { InputError } from '../src/model.js';
import { resolveView } from '../src/diagram.js';
import { readConfig } from '../src/config.js';
import { configurationCommand } from '../src/configure.js';
import { incrementalCommand } from '../src/incremental.js';

const help = `nodiagranm 0.2.0 — C4 de implantação, UML de atividades e casos de uso offline
Uso: node bin/nodiagranm.js entrada.json [-o saida.png] [--check]
     node bin/nodiagranm.js config [--purpose ID] [--grouping ID] [--show|--reset] [--json]
     node bin/nodiagranm.js options [--purpose ID] [--json]
     node bin/nodiagranm.js model --help
     node bin/nodiagranm.js handoff route fluxo.json
     node bin/nodiagranm.js handoff map passagem.json --diagram activity|usecase|deployment [--case ID] [--context contexto.json] [--document-context contexto-documental.json] -o modelo.json [--image imagem.png] [--no-markdown] [--result resultado.json] [--root pasta]
     node bin/nodiagranm.js handoff review modelo.json --findings achados.json -o revisao.json
     node bin/nodiagranm.js query modelo.json [--id ID] [--self|--related] [--json]
     node bin/nodiagranm.js catalog search TERMOS [--kind decisions|icons|all] [--limit 8] [--json]
     node bin/nodiagranm.js catalog show ID [--json]
     node bin/nodiagranm.js catalog icons search TERMOS [--limit 8] [--json]
  --icon-pack ARQUIVO  Carregar ícones SVG locais autorizados nesta execução
     node bin/nodiagranm.js track modelo.json [-o saida.png] [--replace|--rebase]
     node bin/nodiagranm.js apply modelo.json --delta alteracoes.json [--dry-run|--apply]
     node bin/nodiagranm.js history modelo.json [--json]
     node bin/nodiagranm.js revert modelo.json --to REV --if-revision REV [--dry-run|--apply]
     node bin/nodiagranm.js recover modelo.json
  -o, --output  PNG (padrão: mesmo caminho da entrada, extensão .png)
  --check       Somente validar a estrutura da entrada
  --purpose ID  Finalidade desta execução; recomenda sem impedir outras escolhas
  --grouping ID Agrupamento desta execução; usa alternativa declarada no modelo
  --no-config   Ignorar preferências globais nesta execução
  Edição incremental: query retorna só o ID pedido; --related inclui vizinhos diretos.
  track registra revisão+PNG; apply valida o delta,
  apresenta diff sem gravação (--dry-run) ou aplica (--apply); history/revert consultam e restauram;
  recover restaura a última transação interrompida. Veja docs/evolucao-incremental.md.
  Catálogo offline: busca fichas técnicas revisadas ou marcas visuais locais. Resultados limitados;
  ícones não inferem tecnologias nem constituem recomendação. Veja docs/tecnologias.md.
  -h, --help    Mostrar ajuda
  -v, --version Mostrar versão
Exemplo: node bin/nodiagranm.js examples/implantacao.json -o work/exemplo.png`;

async function main(args) {
  if (args.length === 1 && ['--help', '-h'].includes(args[0])) return console.log(help);
  if (args.length === 1 && ['--version', '-v'].includes(args[0])) return console.log('0.2.0');
  if (args[0] === 'model') return (await import('../src/modeling-cli.js')).modelingCommand(args.slice(1));
  if (args[0] === 'handoff') return (await import('../src/handoff.js')).handoffCommand(args.slice(1));
  if (args[0] === 'catalog') return (await import('../src/technology-catalog.js')).technologyCatalogCommand(args.slice(1));
  if (['query', 'track', 'apply', 'history', 'revert', 'recover'].includes(args[0])) return incrementalCommand(args);
  if (['config', 'options'].includes(args[0])) return configurationCommand(args[0], args.slice(1));
  let input, output, check = false, noConfig = false;
  const overrides = {};
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--check' && !check) check = true;
    else if (arg === '--no-config' && !noConfig) noConfig = true;
    else if (['--purpose', '--grouping'].includes(arg) && overrides[arg.slice(2)] === undefined) {
      const value = args[++i];
      if (!value || value.startsWith('-')) throw new InputError(`${arg}: informe o ID; use options para consultar.`);
      overrides[arg.slice(2)] = value;
    }
    else if (['-o', '--output'].includes(arg) && !output) {
      output = args[++i];
      if (!output || output.startsWith('-')) throw new InputError(`${arg}: informe o caminho do PNG.`);
    } else if (arg.startsWith('-')) throw new InputError(`Opção desconhecida ou repetida: ${arg}. Use --help.`);
    else if (!input) input = arg;
    else throw new InputError(`Argumento inesperado: ${arg}. Use --help.`);
  }
  if (!input) throw new InputError('Informe entrada.json. Use --help.');
  if (check && output) throw new InputError('--check não aceita --output.');
  const inputPath = resolve(input);
  if ((await stat(inputPath)).size > 1024 * 1024) throw new InputError('Entrada excede 1 MiB; divida o diagrama.');
  let model;
  try { model = JSON.parse(await readFile(inputPath, 'utf8')); }
  catch (error) {
    if (error instanceof SyntaxError) throw new InputError('JSON inválido; confira aspas, vírgulas e codificação UTF-8 sem BOM.');
    throw error;
  }
  const options = { preferences: noConfig ? {} : await readConfig(), overrides };
  const prepared = resolveView(model, options);
  if (check) {
    for (const warning of prepared.warnings) console.error(`Aviso: ${warning}`);
    return console.log('Entrada válida. Fatos e evidências devem ser conferidos pelo autor.');
  }
  const outputPath = resolve(output ?? inputPath.replace(/\.[^./\\]+$/u, '') + '.png');
  if (extname(outputPath).toLowerCase() !== '.png') throw new InputError('A saída deve ter extensão .png.');
  if (outputPath.toLowerCase() === inputPath.toLowerCase()) throw new InputError('Entrada e saída devem ter caminhos diferentes.');
  const { render } = await import('../src/diagram.js');
  const { png, warnings } = await render(model, options);
  const temp = resolve(dirname(outputPath), `.${basename(outputPath)}.${randomUUID()}.tmp`);
  try {
    await writeFile(temp, png, { flag: 'wx' });
    await rename(temp, outputPath);
  } finally { await unlink(temp).catch(() => {}); }
  for (const warning of warnings) console.error(`Aviso: ${warning}`);
  console.log(`PNG: ${relative(process.cwd(), outputPath) || basename(outputPath)}`);
}

async function withLocalIcons(args) {
  const indexes = args.flatMap((arg, index) => arg === '--icon-pack' ? [index] : []);
  if (indexes.length > 1) throw new InputError('--icon-pack: informe apenas um manifesto.');
  if (indexes.length) {
    const index = indexes[0], path = args[index + 1];
    if (!path || path.startsWith('-')) throw new InputError('--icon-pack: informe o manifesto JSON.');
    await (await import('../src/local-icons.js')).loadLocalIconPack(path);
    args.splice(index, 2);
  }
  return main(args);
}
try { await withLocalIcons(process.argv.slice(2)); }
catch (error) {
  const io = { ENOENT: 'Arquivo ou pasta não encontrado; confira os caminhos e crie a pasta de saída.', EACCES: 'Sem permissão para ler ou gravar o arquivo.', EPERM: 'Arquivo bloqueado ou sem permissão; feche o PNG e tente novamente.', EISDIR: 'Esperado um arquivo, mas o caminho é uma pasta.' };
  const dependency = ['ERR_MODULE_NOT_FOUND', 'MODULE_NOT_FOUND'].includes(error.code);
  console.error(`Erro: ${io[error.code] ?? (dependency ? 'Dependência ausente; execute npm.cmd ci --ignore-scripts no checkout.' : error.message)}`);
  process.exitCode = error instanceof InputError ? 2 : 1;
}
