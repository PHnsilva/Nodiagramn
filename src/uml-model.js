import { InputError } from './model.js';
import { presentation } from './uml-style.js';
export const fail = message => { throw new InputError(message); };
export function object(value, path, fields) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(`${path}: esperado objeto.`);
  for (const key of Object.keys(value)) if (!fields.includes(key)) fail(`${path}.${key}: campo desconhecido.`);
}
export function text(value, path, required = true, max = 100) {
  if (value === undefined && !required) return;
  if (typeof value !== 'string' || !value.trim() || value.length > max || /[\x00-\x08\x0B-\x1F\x7F]/u.test(value)) fail(`${path}: esperado texto de 1 a ${max} caracteres, sem controles.`);
}
export function list(value, path, min, max) {
  if (!Array.isArray(value) || value.length < min || value.length > max) fail(`${path}: esperado array com ${min} a ${max} itens.`);
}
export function id(value, path, ids) {
  if (typeof value !== 'string' || !/^[a-zA-Z][a-zA-Z0-9_-]{0,63}$/u.test(value)) fail(`${path}: ID inválido (letra inicial, até 64 caracteres).`);
  if (ids.has(value)) fail(`${path}: ID duplicado "${value}".`);
  ids.add(value);
}
export function common(model, fields) {
  object(model, 'entrada', ['version', 'diagram', 'title', 'summary', 'direction', 'presentation', ...fields]);
  presentation(model);
  if (model.version !== 1) fail('version: use 1.');
  text(model.title, 'title');
  text(model.summary, 'summary', false, 300);
  if (model.direction !== undefined && !['horizontal', 'vertical'].includes(model.direction)) fail('direction: use horizontal ou vertical.');
}
export function reachable(seed, edges, reverse = false) {
  const seen = new Set(seed), queue = [...seed];
  for (let i = 0; i < queue.length; i++) for (const edge of edges) {
    const from = reverse ? edge.to : edge.from, to = reverse ? edge.from : edge.to;
    if (from === queue[i] && !seen.has(to)) { seen.add(to); queue.push(to); }
  }
  return seen;
}
