import { readFileSync } from 'node:fs';
import iconKeys from '../data/icon-keys.json' with { type: 'json' };

// Keys and file paths are generated from pinned, reviewed icon sources. Input
// JSON can select an ID, but can never provide a filesystem path or SVG markup.
export const technologyIcons = Object.freeze(iconKeys);
export const roles = Object.freeze({ user: 'Pessoa', web: 'Aplicação web', mobile: 'Aplicativo mobile', queue: 'Fila', database: 'Banco de dados', cache: 'Cache', storage: 'Armazenamento', hosting: 'Hospedagem' });

const loaded = new Map();
export function readTechnologyIcon(key) {
  const entry = technologyIcons[key];
  if (!entry) return undefined;
  if (!loaded.has(key)) loaded.set(key, readFileSync(new URL(`../${entry.file}`, import.meta.url), 'utf8'));
  return loaded.get(key);
}
