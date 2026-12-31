
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { Resvg } from '@resvg/resvg-js';
import { technologyCards } from '../data/technology-cards.js';
import { gameTechnologies } from '../data/game-technologies.js';
import { readTechnologyIcon } from '../src/catalog.js';

test('fichas de jogos distinguem papéis e possuem ícones locais renderizáveis', () => {
  assert.equal(gameTechnologies.length, 13);
  const expected = { 'fabric-loader':'loader', 'fabric-api':'api-library', 'fabric-loom':'build-plugin',
    geckolib:'animation-library', blockbench:'authoring-tool', blender:'authoring-tool',
    godot:'game-engine', 'bedrock-animation-json':'data-format', 'cobblemon-poser-json':'data-format' };
  for (const [id, kind] of Object.entries(expected)) {
    assert.equal(technologyCards.find(card => card.id === id)?.technologyKind, kind, id);
  }
  for (const entry of gameTechnologies) {
    const card = technologyCards.find(item => item.id === entry.id);
    assert.ok(card?.iconKey && card.docsUrl && card.licenseUrl && card.compatibility && card.license, entry.id);
    assert.ok(['product','semantic'].includes(card.iconScope), entry.id);
    const svg = readTechnologyIcon(card.iconKey);
    assert.ok(svg, entry.id);
    const standalone = svg.match(/<svg[^>]*>/u)?.[0].includes('xmlns=') ? svg : svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
    const rendered = new Resvg(standalone, { fitTo:{mode:'width',value:48} }).render();
    assert.equal(rendered.asPng().subarray(0, 8).toString('hex'), '89504e470d0a1a0a', entry.id);
    const pixels = rendered.pixels;
    assert.ok(pixels.some((value, index) => index % 4 === 3 && value > 0), entry.id);
  }
});

test('CLI consulta fichas e renderiza exemplo sintético offline', async () => {
  const cli = (...args) => spawnSync(process.execPath, ['bin/nodiagranm.js', ...args], {encoding:'utf8', timeout:60000});
  const show = cli('catalog','show','geckolib','--json');
  assert.equal(show.status, 0, show.stderr);
  const card = JSON.parse(show.stdout);
  assert.equal(card.iconScope, 'semantic');
  assert.equal(card.icon.id, 'game-symbol-animation');
  const dir = await mkdtemp(join(tmpdir(), 'nodiagramn-game-icons-'));
  try {
    const output = join(dir, 'jogos.png');
    const result = cli('examples/engenharia-jogos.json','-o',output,'--no-config');
    assert.equal(result.status, 0, result.stderr);
    const png = await readFile(output);
    assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  } finally { await rm(dir, {recursive:true, force:true}); }
});
