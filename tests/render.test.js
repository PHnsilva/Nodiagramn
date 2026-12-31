import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { render, wrap, arrowHead, elementShape, textWidth, layout } from '../src/render.js';
const near = (a, b) => Math.abs(a - b) < 0.1;
test('automatic direction preserves horizontal layouts and narrows wide deployments', async () => {
  const simple = JSON.parse(await readFile(new URL('../examples/simples.json', import.meta.url), 'utf8'));
  assert.equal((await layout({ ...simple, direction: 'auto' })).direction, 'horizontal');
  const wide = JSON.parse(await readFile(new URL('../examples/cenarios/cloudflare-aws-edge.json', import.meta.url), 'utf8'));
  const automatic = await layout({ ...wide, direction: 'auto' });
  const horizontal = await layout({ ...wide, direction: 'horizontal' });
  assert.equal(automatic.direction, 'vertical');
  assert.ok(automatic.graph.width < horizontal.graph.width * 0.75);
});
test('technology marks stay attached to headers or named badges without covering glyphs', async () => {
  const source = JSON.parse(await readFile(new URL('../examples/tecnologias.json', import.meta.url), 'utf8'));
  const intersects = (a, b) => a.x < b.x + b.width - 0.1 && b.x < a.x + a.width - 0.1 && a.y < b.y + b.height - 0.1 && b.y < a.y + a.height - 0.1;
  for (const direction of ['horizontal', 'vertical']) for (const longTitle of [false, true]) {
    const model = structuredClone(source);
    model.direction = direction;
    if (longTitle) for (const instance of model.instances) {
      instance.name = 'WWWWWWWW Árvore e integração com confirmação de processamento';
      instance.details = 'Texto adicional com acentos e múltiplos itens da arquitetura.';
      instance.icons = ['azure', 'vue', 'rabbitmq', 'postgresql'];
    }
    const { metadata } = await layout(model);
    for (const [id, { content }] of metadata) {
      for (const text of content.textRegions) for (const mark of content.iconRegions) assert.ok(!intersects(text, mark), `${id}: glyph/mark collision`);
      for (const mark of content.iconRegions) assert.ok(mark.x >= 0 && mark.y >= 0 && mark.x + mark.width <= content.width && mark.y + mark.height <= content.height, `${id}: mark outside component`);
    }
    const mobile = metadata.get('mobile').content;
    assert.equal(mobile.badges.length, longTitle ? 4 : 3);
  }
  const { svg } = await render(source);
  assert.match(svg, /font-weight="700"/u);
  assert.match(svg, /font-weight="600"/u);
  assert.match(svg, /data-technology-badge="ionic"/u);
  assert.match(svg, /data-depth="extrusion"/u);
});
test('component proportions follow role and expand safely for detailed content', async () => {
  const model = JSON.parse(await readFile(new URL('../examples/tecnologias.json', import.meta.url), 'utf8'));
  const sizes = ({ metadata }) => new Map([...metadata].map(([id, data]) => [id, data.content]));
  const base = sizes(await layout(model));
  assert.ok(base.get('queue').width / base.get('queue').height > 3, 'queue is a slim horizontal channel');
  assert.ok(base.get('mobile').height / base.get('mobile').width > 1.5, 'mobile remains portrait');
  assert.ok(base.get('mobile').width < base.get('web').width, 'mobile narrower than web');
  assert.ok(base.get('db').width < base.get('web').width, 'database narrower than web');
  const detailed = structuredClone(model);
  const queue = detailed.instances.find(item => item.id === 'queue');
  queue.responsibility = 'Preserva pedidos confirmados e aguarda processamento com repetição controlada. '.repeat(3).trim();
  queue.details = 'Inclui confirmações, prazo de retenção e tratamento de falhas.';
  queue.icons = ['azure', 'rabbitmq', 'vue', 'postgresql'];
  const expanded = sizes(await layout(detailed)).get('queue');
  assert.ok(expanded.height > base.get('queue').height, 'content expands height rather than clipping');
  assert.ok(expanded.sections.every(section => section.y + section.lines.length * (section.size + 3) < expanded.height));

  for (const filename of ['../examples/cenarios/cache-aside-redis.json', '../examples/cenarios/azure-blob-storage.json']) {
    const model = JSON.parse(await readFile(new URL(filename, import.meta.url), 'utf8'));
    const { metadata } = await layout(model);
    for (const [id, item] of metadata) {
      if (!['cache', 'storage'].includes(item.role)) continue;
      assert.ok(item.content.width >= 184, `${id}: semantic shell keeps its minimum width`);
      for (const region of item.content.textRegions) {
        assert.ok(region.x >= 12 && region.x + region.width <= item.content.width - 12, `${id}: text stays inside the cache/storage silhouette`);
      }
    }
  }
});
test('semantic outlines distinguish database, queue, cache and object storage shells', () => {
  for (const role of ['database', 'queue', 'cache', 'storage', 'data-grid', 'filesystem', 'network', 'security', 'event-stream', 'pubsub', 'block-storage']) {
    const svg = elementShape(role, 0, 0, 244, 220, '#fff', '#123', true);
    assert.ok(svg.startsWith(`<g data-shape="${role}"><path`), `${role} must use its semantic silhouette as the outer shell`);
    assert.match(svg, /<path[^>]+fill="#fff"[^>]+stroke-dasharray="6 4"/u);
  }
  assert.notEqual(elementShape('cache', 0, 0, 244, 220, '#fff', '#123'), elementShape('database', 0, 0, 244, 220, '#fff', '#123'));
  assert.notEqual(elementShape('storage', 0, 0, 244, 220, '#fff', '#123'), elementShape('database', 0, 0, 244, 220, '#fff', '#123'));
  assert.match(elementShape('web', 0, 0, 244, 220, '#fff', '#123'), /<circle/u, 'browser toolbar');
  assert.match(elementShape('mobile', 0, 0, 244, 340, '#fff', '#123'), /rx="26"/u, 'device silhouette');
});

test('object storage rim remains above the reserved title and logo band', () => {
  const shape = elementShape('storage', 0, 0, 244, 200, '#fff', '#123');
  assert.match(shape, /M20,30 Q122,39 224,30/u);
  assert.doesNotMatch(shape, /M20,44/u);
});
test('arrow tips follow final segment in all four directions', () => {
  assert.equal(arrowHead([{ x: 10, y: 0 }, { x: 10, y: 20 }]), 'M6,13 L10,20 L14,13');
  assert.equal(arrowHead([{ x: 10, y: 20 }, { x: 10, y: 0 }]), 'M14,7 L10,0 L6,7');
  assert.equal(arrowHead([{ x: 0, y: 10 }, { x: 20, y: 10 }]), 'M13,14 L20,10 L13,6');
  assert.equal(arrowHead([{ x: 20, y: 10 }, { x: 0, y: 10 }]), 'M7,6 L0,10 L7,14');
});
test('wrap preserves long tokens and accented text', () => {
  const accented = wrap('ação repetida', 42, 10);
  assert.equal(accented.join(' '), 'ação repetida');
  for (const line of accented) assert.ok(textWidth(line, 10) <= 42);
  const token = wrap('abcdefghijkWWWWW', 30, 10);
  assert.equal(token.join(''), 'abcdefghijkWWWWW');
  for (const line of token) assert.ok(textWidth(line, 10) <= 30);
});
for (const name of ['simples', 'implantacao', 'denso', 'cli-local', 'tecnologias', 'tecnologias-vertical', 'catalogo-tecnologias', 'cenarios/comercio', 'cenarios/fila', 'cenarios/sincronizacao', 'cenarios/contingencia', 'cenarios/cache-aside-redis', 'cenarios/cassandra-streaming', 'cenarios/azure-blob-storage', 'cenarios/cloudflare-aws-edge', 'cenarios/rede-arquivos-grade', 'cenarios/armazenamento-tipos']) test(`${name}: PNG, containment, routing, labels and repeatability`, async () => {
  const model = JSON.parse(await readFile(new URL(`../examples/${name}.json`, import.meta.url), 'utf8'));
  const first = await render(model), second = await render(model);
  assert.deepEqual(first.png, second.png);
  assert.equal(first.png.readUInt32BE(16), Math.round(first.width * 1.5));
  assert.equal(first.png.readUInt32BE(20), Math.round(first.height * 1.5));
  const boxes = new Map(), allEdges = [];
  function visit(node, ox = 0, oy = 0) {
    const x = ox + (node.x ?? 0), y = oy + (node.y ?? 0);
    boxes.set(node.id, { x, y, w: node.width, h: node.height });
    for (const child of node.children ?? []) {
      assert.ok(child.x >= 0 && child.y >= 0);
      assert.ok(child.x + child.width <= node.width + 0.1);
      assert.ok(child.y + child.height <= node.height + 0.1);
      visit(child, x, y);
    }
    for (const [i, a] of (node.children ?? []).entries()) for (const b of (node.children ?? []).slice(i + 1)) {
      assert.ok(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y, 'siblings overlap');
    }
    allEdges.push(...(node.edges ?? []));
  }
  visit(first.graph);
  assert.equal(allEdges.length, model.relationships.length);
  for (const edge of allEdges) {
    const origin = boxes.get(edge.container ?? '$root');
    assert.ok(edge.sections?.length);
    const onBoundary = (point, id) => {
      const box = boxes.get(id), x = origin.x + point.x, y = origin.y + point.y;
      return ((near(x, box.x) || near(x, box.x + box.w)) && y >= box.y - 0.1 && y <= box.y + box.h + 0.1) || ((near(y, box.y) || near(y, box.y + box.h)) && x >= box.x - 0.1 && x <= box.x + box.w + 0.1);
    };
    assert.ok(onBoundary(edge.sections[0].startPoint, edge.sources[0]), 'source boundary');
    assert.ok(onBoundary(edge.sections.at(-1).endPoint, edge.targets[0]), 'target boundary');
    for (const section of edge.sections) {
      const points = [section.startPoint, ...(section.bendPoints ?? []), section.endPoint];
      for (let i = 1; i < points.length; i++) assert.ok(near(points[i].x, points[i - 1].x) || near(points[i].y, points[i - 1].y), 'orthogonal');
    }
    for (const label of edge.labels) assert.ok(Number.isFinite(label.x) && Number.isFinite(label.y));
    // Protect the SVG translation of edges whose ELK container differs from root.
    const p = edge.sections[0].startPoint;
    const header = 46 + wrap(model.title, Math.max(first.graph.width, 340) - 32, 20, 700).length * 25 + wrap(model.summary, Math.max(first.graph.width, 372) - 32, 13).length * 18;
    assert.ok(first.svg.includes(`M${origin.x + p.x},${origin.y + p.y + header}`));
  }
});
test('horizontal default, vertical alternative, semantic symbols and indexed local icon catalog', async () => {
  const model = JSON.parse(await readFile(new URL('../examples/tecnologias.json', import.meta.url), 'utf8'));
  const horizontal = await render(model), vertical = await render({ ...model, direction: 'vertical' });
  assert.ok(horizontal.graph.width > horizontal.graph.height);
  assert.ok(vertical.graph.height > vertical.graph.width);
  assert.notEqual(horizontal.width, vertical.width);
  const person = horizontal.graph.children.find(child => child.id === 'reader');
  assert.ok(person && !person.children, 'person belongs outside environment');
  for (const label of ['Microsoft Azure', 'Vue.js', 'RabbitMQ', 'PostgreSQL', 'Ionic', 'Capacitor', 'Pessoa', 'Fila', 'Hospedagem', 'Legenda']) assert.ok(horizontal.svg.includes(label), label);
  assert.ok(horizontal.svg.includes('azure-original'), 'real local Azure vector');
  assert.ok(horizontal.svg.includes(model.summary));
  const legacy = JSON.parse(await readFile(new URL('../examples/simples.json', import.meta.url), 'utf8'));
  legacy.instances[0].technology = 'Azure Vue RabbitMQ';
  const plain = await render(legacy);
  assert.ok(!plain.svg.includes('azure-original'), 'no technology inferred from prose');
});
test('expanded brand and cloud service marks are embedded from the offline catalog', async () => {
  const model = JSON.parse(await readFile(new URL('../examples/catalogo-tecnologias.json', import.meta.url), 'utf8'));
  const { svg } = await render(model);
  for (const marker of ['Vue.js', 'ASP.NET Core', 'Azure Service Bus', 'SQL Database', 'Redis']) assert.ok(svg.includes(marker), marker);
  assert.ok(svg.includes('azure-service-azure-service-bus'), 'Azure service icon is embedded');
  assert.ok(svg.includes('<title>Redis</title>'), 'Devicon logo is embedded');
  const aws = JSON.parse(await readFile(new URL('../examples/simples.json', import.meta.url), 'utf8'));
  aws.instances[0].role = 'queue';
  aws.instances[0].technology = 'Amazon SQS';
  aws.instances[0].icons = ['aws-simple-queue-service'];
  const awsSvg = (await render(aws)).svg;
  assert.ok(awsSvg.includes('<title>Simple Queue Service</title>'), 'AWS service mark is embedded');

  const cacheAside = JSON.parse(await readFile(new URL('../examples/cenarios/cache-aside-redis.json', import.meta.url), 'utf8'));
  const cacheSvg = (await render(cacheAside)).svg;
  assert.ok(cacheSvg.includes('data-shape="cache"'));
  assert.ok(cacheSvg.includes('data-shape="storage"') === false, 'the PostgreSQL source remains a database, not object storage');
  assert.ok(cacheSvg.includes('<title>Redis</title>'));

  const cloudflareAws = JSON.parse(await readFile(new URL('../examples/cenarios/cloudflare-aws-edge.json', import.meta.url), 'utf8'));
  const mixedSvg = (await render(cloudflareAws)).svg;
  assert.ok(mixedSvg.includes('<title>Cloudflare</title>'));
  assert.ok(mixedSvg.includes('aws-fargate'));
  assert.ok(mixedSvg.includes('aws-simple-storage-service'));
});
test('XML metacharacters stay text; no SVG injection', async () => {
  const model = JSON.parse(await readFile(new URL('../examples/simples.json', import.meta.url), 'utf8'));
  model.title = '<image href="x"/> & ações';
  const { svg } = await render(model);
  assert.ok(svg.includes('&lt;image'));
  assert.ok(!svg.includes('<image'));
});
