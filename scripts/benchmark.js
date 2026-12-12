import { spawnSync } from 'node:child_process';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { createHash } from 'node:crypto';
import { cpus, platform, release, totalmem } from 'node:os';
import { pathToFileURL } from 'node:url';
const hash = data => createHash('sha256').update(data).digest('hex');
mkdirSync('work/benchmark', { recursive: true });
const result = { node: process.version, platform: `${platform()} ${release()}`, cpu: cpus()[0]?.model, logicalCpus: cpus().length, systemMemoryGiB: totalmem() / 1024 ** 3, repetitions: 5, network: 'Node API guard', cases: [] };
const cases = process.argv.slice(2);
if (cases.some(name => !/^[a-z][a-z0-9/_-]*$/u.test(name))) throw new Error('Use nomes de exemplos, como cenarios/fila, sem extensão.');
for (const name of cases.length ? cases : ['simples', 'implantacao', 'denso']) {
  const input = readFileSync(`examples/${name}.json`), model = JSON.parse(input);
  const samples = [], hashes = new Set();
  for (let i = 0; i < result.repetitions; i++) {
    const metrics = resolve('work/benchmark/metrics.json'), output = resolve(`work/benchmark/${name}.png`);
    mkdirSync(dirname(output), { recursive: true });
    const start = performance.now();
    const run = spawnSync(process.execPath, ['--import', pathToFileURL(resolve('scripts/offline-guard.js')).href, '--import', pathToFileURL(resolve('scripts/metrics.js')).href, 'bin/nodiagranm.js', `examples/${name}.json`, '--no-config', '-o', output], { encoding: 'utf8', timeout: 30000, env: { ...process.env, NODIAGRANM_METRICS: metrics } });
    const elapsedMs = performance.now() - start;
    if (run.status !== 0) throw new Error(run.stderr || 'Falha no benchmark.');
    const png = readFileSync(output);
    hashes.add(hash(png));
    samples.push({ elapsedMs, ...JSON.parse(readFileSync(metrics)), pngBytes: png.length, pngWidth: png.readUInt32BE(16), pngHeight: png.readUInt32BE(20) });
  }
  const sorted = samples.map(s => s.elapsedMs).sort((a, b) => a - b);
  result.cases.push({ name, inputBytes: input.length, inputSha256: hash(input), diagram: model.diagram ?? 'deployment', actors: model.actors?.length ?? 0, useCases: model.useCases?.length ?? 0, nodes: model.nodes?.length ?? 0, instances: model.instances?.length ?? 0, externals: model.externals?.length ?? 0, relationships: (model.relationships ?? model.flows ?? []).length, medianMs: sorted[2], minMs: sorted[0], maxMs: sorted.at(-1), peakRssMiB: Math.max(...samples.map(s => s.maxRssKiB)) / 1024, deterministic: hashes.size === 1, pngSha256: [...hashes][0], samples });
}
writeFileSync('work/benchmark/results.json', JSON.stringify(result, null, 2) + '\n');
console.log(JSON.stringify(result, null, 2));
