import opentype from 'opentype.js';
import { fileURLToPath } from 'node:url';

export const blackFont = fileURLToPath(new URL('../assets/SourceSans3-Black.ttf', import.meta.url));
const metrics = opentype.loadSync(blackFont);
export const umlWidth = (value, size = 18) => metrics.getAdvanceWidth(value, size);
export function umlWrap(value, width, size = 18) {
  if (!value) return [];
  const lines = [];
  for (const paragraph of value.trim().split(/\n/u)) {
    let line = '';
    for (const word of paragraph.trim().split(/\s+/u)) {
      if (line && umlWidth(line + ' ' + word, size) > width) { lines.push(line); line = ''; }
      if (line) line += ' ';
      for (const char of word) {
        if (line && umlWidth(line + char, size) > width) { lines.push(line); line = ''; }
        line += char;
      }
    }
    lines.push(line);
  }
  return lines;
}
