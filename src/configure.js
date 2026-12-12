import { createInterface } from 'node:readline/promises';
import { InputError } from './model.js';
import { purposes, groupingChoices, validatePreferences } from './purpose.js';
import { configPath, readConfig, writeConfig } from './config.js';

export function describeChoices(purpose) {
  return { purposes: Object.entries(purposes).map(([id, value]) => ({ id, ...value })), purpose, groupings: groupingChoices(purpose) };
}
export function printChoices(purpose, write = console.log) {
  write('Finalidades:');
  for (const [id, item] of Object.entries(purposes)) write(`  ${id}: ${item.name}`);
  write(`Agrupamentos${purpose ? ` para ${purposes[purpose].name}` : ''}:`);
  for (const option of groupingChoices(purpose)) write(`  ${option.id}: ${option.name}${option.recommended ? ' [recomendado]' : ''}`);
  if (purpose === 'deployment') write('Hospedagem real permanece visível; grupos lógicos são complementares.');
}
export async function choosePreferences(current, ask, write = console.log) {
  async function choose(title, choices, defaultId) {
    write(title);
    choices.forEach((item, index) => write(`  ${index + 1}. ${item.name}${item.recommended ? ' [recomendado]' : ''} (${item.id})`));
    for (;;) {
      const answer = (await ask(`Escolha número ou ID${defaultId ? ` [${defaultId}]` : ''}: `)).trim();
      const selected = answer || defaultId;
      const option = choices.find(item => item.id === selected) ?? choices[Number(selected) - 1];
      if (option) return option.id;
      write('Escolha inválida; use uma das opções acima.');
    }
  }
  const purpose = await choose('Qual é a finalidade?', Object.entries(purposes).map(([id, item]) => ({ id, name: item.name })), current.purpose);
  const choices = groupingChoices(purpose);
  const grouping = await choose('Qual agrupamento? Todas as alternativas estão disponíveis.', choices,
    purpose === current.purpose && current.grouping ? current.grouping : choices[0].id);
  return { purpose, grouping };
}

export async function configurationCommand(command, args) {
  let purpose, grouping, json = false, show = false, reset = false;
  for (let i = 0; i < args.length; i++) {
    const key = args[i];
    if (key === '--json' && !json) json = true;
    else if (key === '--show' && !show) show = true;
    else if (key === '--reset' && !reset) reset = true;
    else if (key === '--purpose' && purpose === undefined) purpose = args[++i] ?? '';
    else if (key === '--grouping' && grouping === undefined) grouping = args[++i] ?? '';
    else throw new InputError(`Configuração: opção desconhecida ou repetida ${key}. Use --help.`);
  }
  validatePreferences({ ...(purpose !== undefined && { purpose }), ...(grouping !== undefined && { grouping }) }, command);
  if (command === 'options') {
    if (show || reset || grouping !== undefined) throw new InputError('options: use somente --purpose e --json.');
    return json ? console.log(JSON.stringify(describeChoices(purpose))) : printChoices(purpose);
  }
  if (show && (reset || purpose !== undefined || grouping !== undefined) || reset && (purpose !== undefined || grouping !== undefined)) throw new InputError('config: não combine --show/--reset com alterações.');
  const path = configPath();
  if (reset) { await writeConfig({}, path); return console.log(json ? '{}' : 'Preferências globais restauradas.'); }
  const current = await readConfig(path);
  if (show) return console.log(json ? JSON.stringify(current) : `Configuração global: ${JSON.stringify(current)}\nArquivo: ${path}`);
  let next;
  if (purpose !== undefined || grouping !== undefined) {
    next = { ...current, ...(purpose !== undefined && { purpose }), ...(grouping !== undefined && { grouping }) };
    if (purpose !== undefined && grouping === undefined) next.grouping = purposes[purpose].recommended[0];
  } else {
    if (!process.stdin.isTTY || !process.stdout.isTTY) throw new InputError('config: sem terminal interativo; informe --purpose e/ou --grouping, ou use --show --json.');
    const terminal = createInterface({ input: process.stdin, output: process.stdout });
    try { next = await choosePreferences(current, question => terminal.question(question)); }
    finally { terminal.close(); }
  }
  await writeConfig(next, path);
  if (json) console.log(JSON.stringify(next));
  else { console.log(`Preferência global salva: ${purposes[next.purpose]?.name ?? 'finalidade não definida'} / ${next.grouping}.`); printChoices(next.purpose); }
}
