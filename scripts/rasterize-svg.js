import { readFile, writeFile } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import { Resvg } from '@resvg/resvg-js';

async function main() {
  const [inputArg, ...args] = process.argv.slice(2);
  let outputArg;
  for (let index = 0; index < args.length; index++) {
    if (args[index] === '-o' || args[index] === '--output') outputArg = args[++index];
    else throw new Error(`Opção desconhecida: ${args[index]}`);
  }
  if (!inputArg || !outputArg) throw new Error('Uso: node scripts/rasterize-svg.js entrada.svg -o saída.png');
  const input = resolve(inputArg);
  const output = resolve(outputArg);
  if (extname(input).toLowerCase() !== '.svg' || extname(output).toLowerCase() !== '.png') {
    throw new Error('Entrada deve ser SVG e saída deve ser PNG.');
  }
  const svg = await readFile(input, 'utf8');
  if (/<image\b|\bhref\s*=/iu.test(svg)) throw new Error('SVG de benchmark não pode carregar recursos externos.');
  const png = new Resvg(svg).render().asPng();
  await writeFile(output, png);
  console.log(`PNG: ${output}`);
}

main().catch(error => {
  console.error(`Erro: ${error.message}`);
  process.exitCode = 1;
});
