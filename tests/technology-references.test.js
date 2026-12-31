import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { resolve, relative, isAbsolute } from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';

test('exportação referencia tecnologias e ícones locais existentes', () => {
  const data = JSON.parse(readFileSync('catalog/technology-references.json','utf8'));
  const { revision, ...content } = data;
  assert.equal(data.version, 1);
  assert.equal(data.pathBase, 'nodiagramn-root');
  assert.equal(revision, createHash('sha256').update(JSON.stringify(content)).digest('hex'));
  const ids = new Set(data.technologies.map(t => t.id));
  assert.equal(ids.size, data.technologies.length);
  for (const t of data.technologies) {
    assert.ok(t.name && t.category && t.docsUrl, t.id);
    for (const id of t.relatedIds) assert.ok(ids.has(id), t.id+' -> '+id);
    if (!t.icon) continue;
    const path = resolve(t.icon.file);
    const rel = relative(process.cwd(),path);
    assert.ok(!isAbsolute(rel) && !rel.startsWith('..') && existsSync(path), t.id);
    assert.ok(data.attribution[t.icon.source], t.id);
    assert.ok(['product','vendor','family','semantic'].includes(t.icon.scope), t.id);
  }
  for (const id of ['aws-lambda','azure-functions','cloudflare-workers','entra']) {
    assert.ok(data.technologies.find(t => t.id === id)?.icon, id);
  }
});

test('exportação corresponde ao catálogo nativo', () => {
  const result = spawnSync(process.execPath,['scripts/export-technology-references.mjs','--check'],{encoding:'utf8'});
  assert.equal(result.status,0,result.stderr);
});