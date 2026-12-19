import { readFileSync } from 'node:fs';
import { configuredAdvisor } from '../src/semantic.mjs';
import { read } from '../src/lab.mjs';

const extension = process.argv.includes('--extension');
const cases = [];
const intents = Object.keys(read('src/concepts.json'));
let category;
for (const line of readFileSync(new URL(extension ? 'extension.txt' : 'goals.txt', import.meta.url), 'utf8').split(/\r?\n/)) {
  if (!line || line.startsWith('#')) continue;
  if (line.startsWith('[')) { category = line.slice(1, -1); continue; }
  const [tag, ...goals] = line.split('|');
  const [labels, dimension] = tag.split('@');
  const expected = labels === 'none' ? [] : labels.split('+');
  if (expected.some(id => !intents.includes(id))) throw new Error('Unknown label: ' + labels);
  for (const goal of goals) cases.push({ category, goal, expected, dimension });
}
const count = extension ? 40 : 200;
if (cases.length !== count || new Set(cases.map(c => c.goal)).size !== count) throw new Error('Expected ' + count + ' distinct prompts');

function metrics(rows) {
  const positive = rows.filter(r => r.expected.length);
  const negative = rows.filter(r => !r.expected.length);
  const avg = (list, fn) => list.length ? +(list.reduce((sum, row) => sum + Number(fn(row)), 0) / list.length).toFixed(4) : null;
  const times = rows.map(r => r.ms).sort((a,b) => a - b);
  const pct = p => +times[Math.ceil(times.length * p) - 1].toFixed(3);
  return {
    count: rows.length,
    top1: avg(positive, r => r.expected.includes(r.ranks[0])),
    recallAt3: avg(positive, r => r.expected.filter(id => r.ranks.slice(0,3).includes(id)).length / r.expected.length),
    mrr: avg(positive, r => {
      const i = r.ranks.findIndex(id => r.expected.includes(id));
      return i < 0 ? 0 : 1 / (i + 1);
    }),
    abstentionAccuracy: avg(negative, r => !r.ranks.length),
    p50Ms: pct(0.50), p95Ms: pct(0.95)
  };
}

const reports = [];
for (const mode of process.argv.includes('--ollama') ? ['keyword', 'semantic', 'hybrid'] : ['keyword']) {
  const advise = configuredAdvisor({ ...process.env, VISLAB_MODE: mode });
  const rows = [];
  for (const item of cases) {
    const start = performance.now();
    const r = await advise({ goal: item.goal, dimension: item.dimension });
    const ms = performance.now() - start;
    if (r.retrieval?.warning) break;
    rows.push({ ...item, ms, ...(item.dimension ? { refused: !r.recommendations.length && !!r.question } : {}), ranks: r.matches.map(m => m.intent) });
  }
  if (rows.length !== cases.length) {
    reports.push({ mode, status: 'unavailable', completed: rows.length });
    process.exitCode = 1;
    continue;
  }
  reports.push({ mode, status: 'complete', ...metrics(rows),
    ...(extension ? { dataset: 'extension', incompatibleRefused: rows.filter(r => r.refused).length } : {}),
    ...(mode === 'keyword' ? {} : { model: process.env.VISLAB_MODEL ?? 'granite-embedding:30m',
      threshold: Number(process.env.VISLAB_THRESHOLD ?? 0.5) }),
    firstRequestMs: +rows[0].ms.toFixed(3), nodePeakRssKiB: process.resourceUsage().maxRSS,
    groups: Object.fromEntries([...new Set(rows.map(r => r.category))].map(key =>
      [key, metrics(rows.filter(r => r.category === key))])),
    ...(process.argv.includes('--details') ? { rows } : {}) });
}
console.log(JSON.stringify(reports, null, 2));
