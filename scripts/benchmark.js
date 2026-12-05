import { spawnSync } from 'node:child_process';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { cpus, platform, release, totalmem } from 'node:os';
import { pathToFileURL } from 'node:url';
const hash = data => createHash('sha256').update(data).digest('hex');
mkdirSync('work/benchmark', { recursive: true });
const result = { node: process.version, platform: `${platform()} ${release()}`, cpu: cpus()[0]?.model, logicalCpus: cpus().length, systemMemoryGiB: totalmem() / 1024 ** 3, repetitions: 5, network: 'Node API guard', cases: [] };
for (const name of ['simples', 'implantacao', 'denso']) {
  const input = readFileSync(`examples/${name}.json`), model = JSON.parse(input);
  const samples = [], hashes = new Set();
  for (let i = 0; i < result.repetitions; i++) {
    const metrics = resolve('work/benchmark/metrics.json'), output = resolve(`work/benchmark/${name}.png`);
    const start = performance.now();
    const run = spawnSync(process.execPath, ['--import', pathToFileURL(resolve('scripts/offline-guard.js')).href, '--import', pathToFileURL(resolve('scripts/metrics.js')).href, 'bin/nodiagranm.js', `examples/${name}.json`, '-o', output], { encoding: 'utf8', timeout: 30000, env: { ...process.env, NODIAGRANM_METRICS: metrics } });
    const elapsedMs = performance.now() - start;
    if (run.status !== 0) throw new Error(run.stderr || 'Falha no benchmark.');
    const png = readFileSync(output);
    hashes.add(hash(png));
    samples.push({ elapsedMs, ...JSON.parse(readFileSync(metrics)), pngBytes: png.length, pngWidth: png.readUInt32BE(16), pngHeight: png.readUInt32BE(20) });
  }
  const sorted = samples.map(s => s.elapsedMs).sort((a, b) => a - b);
  result.cases.push({ name, inputBytes: input.length, inputSha256: hash(input), nodes: model.nodes.length, instances: model.instances.length, externals: model.externals?.length ?? 0, relationships: model.relationships.length, medianMs: sorted[2], minMs: sorted[0], maxMs: sorted.at(-1), peakRssMiB: Math.max(...samples.map(s => s.maxRssKiB)) / 1024, deterministic: hashes.size === 1, pngSha256: [...hashes][0], samples });
}
writeFileSync('work/benchmark/results.json', JSON.stringify(result, null, 2) + '\n');
console.log(JSON.stringify(result, null, 2));
