import { readFile, stat, mkdir, writeFile, rename, unlink } from 'node:fs/promises';
import { dirname, join, resolve, basename } from 'node:path';
import { homedir } from 'node:os';
import { randomUUID } from 'node:crypto';
import { InputError } from './model.js';
import { validatePreferences } from './purpose.js';

export function configPath(env = process.env) {
  if (env.NODIAGRANM_CONFIG) return resolve(env.NODIAGRANM_CONFIG);
  return join(env.LOCALAPPDATA || join(homedir(), '.config'), 'Nodiagranm', 'config.json');
}
export async function readConfig(path = configPath()) {
  let value;
  try {
    if ((await stat(path)).size > 8192) throw new InputError('Configuração global excede 8 KiB. Use config --reset para restaurar.');
    value = JSON.parse(await readFile(path, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return {};
    if (error instanceof SyntaxError) throw new InputError('Configuração global: JSON inválido. Use config --reset ou --no-config.');
    throw error;
  }
  return validatePreferences(value, 'config');
}
export async function writeConfig(value, path = configPath()) {
  validatePreferences(value, 'config');
  await mkdir(dirname(path), { recursive: true });
  const temp = join(dirname(path), `.${basename(path)}.${randomUUID()}.tmp`);
  try {
    await writeFile(temp, JSON.stringify(value, null, 2) + '\n', { flag: 'wx' });
    await rename(temp, path);
  } finally { await unlink(temp).catch(() => {}); }
}
