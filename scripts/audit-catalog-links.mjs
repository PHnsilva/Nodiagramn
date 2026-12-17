import { mkdir, writeFile } from 'node:fs/promises';
import { technologyCards } from '../data/technology-cards.js';

// Developer-only audit. The CLI and rendering never access the network.
const args = process.argv.slice(2);
if (args.some(arg => !['--online', '--help'].includes(arg)) || args.length > 1) {
  console.error('Use node scripts/audit-catalog-links.mjs [--online].');
  process.exitCode = 2;
} else if (args.includes('--help')) {
  console.log('Sem opções: auditoria estrutural local. --online: consulta HEAD aos links públicos e grava work/catalog-link-audit.json.');
} else {
  const links = new Map(), problems = [];
  for (const card of technologyCards) {
    for (const field of ['docsUrl', 'pricingUrl', 'licenseUrl']) {
      const value = card[field];
      if (!value) {
        if (field !== 'pricingUrl') problems.push({ id: card.id, field, reason: 'ausente' });
        continue;
      }
      try {
        const url = new URL(value);
        if (url.protocol !== 'https:' || url.username || url.password) throw new Error();
      } catch { problems.push({ id: card.id, field, reason: 'HTTPS inválido' }); continue; }
      if (!links.has(value)) links.set(value, []);
      links.get(value).push({ id: card.id, field });
    }
  }
  const summary = { cards: technologyCards.length, uniqueLinks: links.size, structuralProblems: problems };
  if (args.includes('--online')) {
    const results = [], queue = [...links.entries()];
    async function check(url) {
      let target = url;
      for (let redirects = 0; redirects <= 5; redirects++) {
        try {
          const request = method => fetch(target, { method, redirect: 'manual', signal: AbortSignal.timeout(8000), headers: method === 'GET' ? { Range: 'bytes=0-0' } : {} });
          let response = await request('HEAD');
          if ([405, 501].includes(response.status)) response = await request('GET');
          const status = response.status, location = response.headers.get('location');
          await response.body?.cancel();
          if (status >= 300 && status < 400 && location) {
            const next = new URL(location, target);
            if (next.protocol !== 'https:' || next.username || next.password) return { status, outcome: 'redirecionamento não seguro' };
            target = next.href;
            continue;
          }
          return { status, outcome: status >= 200 && status < 300 ? 'ok' : [401, 403, 429].includes(status) ? 'inconclusivo' : 'revisar', finalUrl: target };
        } catch (error) { return { outcome: 'inconclusivo', error: error.cause?.code ?? error.name }; }
      }
      return { outcome: 'redirecionamentos excessivos' };
    }
    async function worker() {
      while (queue.length) {
        const [url, references] = queue.shift();
        results.push({ url, references, ...await check(url) });
      }
    }
    await Promise.all(Array.from({ length: 4 }, worker));
    results.sort((a, b) => a.url.localeCompare(b.url));
    const counts = {};
    for (const result of results) counts[result.outcome] = (counts[result.outcome] ?? 0) + 1;
    Object.assign(summary, { checkedAt: new Date().toISOString(), counts });
    await mkdir('work', { recursive: true });
    await writeFile('work/catalog-link-audit.json', JSON.stringify({ ...summary, results }, null, 2) + '\n');
  }
  console.log(JSON.stringify(summary, null, 2));
  if (problems.length) process.exitCode = 1;
}
