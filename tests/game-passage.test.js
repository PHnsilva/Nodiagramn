import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { advisePassage } from '../src/technology-advice.js';

test('passagem de jogos consulta ferramentas por tipo e preserva lacunas de evidência', async () => {
  const passage = JSON.parse(await readFile('examples/passagem-jogos.json', 'utf8'));
  const plan = JSON.parse(await readFile('examples/plano-jogos.json', 'utf8'));
  const original = structuredClone({ passage, plan });
  const result = advisePassage(passage, plan, { limit: 3 });
  const needs = Object.fromEntries(result.needs.map(need => [need.id, need]));
  assert.equal(needs.editor.candidates.length, 2);
  assert.deepEqual(needs.editor.decisions[0].alternatives, ['blender']);
  assert.equal(needs.build.candidates[0].id, 'fabric-loom');
  assert.equal(needs.build.candidates[0].checks[0].status, 'unverified');
  assert.equal(needs.runtime.candidates[0].checks[0].status, 'unverified');
  assert.equal(needs.poses.candidates[0].id, 'cobblemon-poser-json');
  assert.deepEqual({ passage, plan }, original);
  assert.deepEqual(advisePassage(passage, plan, { limit: 3 }), result);
  const cli = spawnSync(process.execPath, ['bin/nodiagranm.js', 'model', 'advise-passage', 'examples/passagem-jogos.json', '--plan', 'examples/plano-jogos.json', '--limit', '3'], { encoding: 'utf8' });
  assert.equal(cli.status, 0, cli.stderr);
  assert.deepEqual(JSON.parse(cli.stdout), result);
});
