import { writeFileSync } from 'node:fs';
process.on('exit', () => {
  if (process.env.NODIAGRANM_METRICS) writeFileSync(process.env.NODIAGRANM_METRICS, JSON.stringify({ maxRssKiB: process.resourceUsage().maxRSS, heapUsedBytesAtExit: process.memoryUsage().heapUsed }));
});
