import opentype from 'opentype.js';
import { fileURLToPath } from 'node:url';

export const umlFont = fileURLToPath(new URL('../assets/Inter-SemiBold.ttf', import.meta.url));
export const regularFont = fileURLToPath(new URL('../assets/Inter-Regular.ttf', import.meta.url));
const metrics = opentype.loadSync(umlFont), regular = opentype.loadSync(regularFont);
export const umlWidth = (value, size = 18, strong = true) => (strong ? metrics : regular).getAdvanceWidth(value, size);
export function umlWrap(value, width, size = 18, strong = true) {
  if (!value) return [];
  const lines = [];
  for (const paragraph of value.trim().split(/\n/u)) {
    let line = '';
    for (const word of paragraph.trim().split(/\s+/u)) {
      if (line && umlWidth(line + ' ' + word, size, strong) > width) { lines.push(line); line = ''; }
      if (line) line += ' ';
      for (const char of word) {
        if (line && umlWidth(line + char, size, strong) > width) { lines.push(line); line = ''; }
        line += char;
      }
    }
    lines.push(line);
  }
  return lines;
}
