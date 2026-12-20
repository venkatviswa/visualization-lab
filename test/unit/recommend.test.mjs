import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createRecommender } from '../../src/recommend.mjs';

const catalog = JSON.parse(readFileSync(new URL('../../kit/libraries.json', import.meta.url), 'utf8'));
const recommend = createRecommender(catalog);
const ids = request => recommend(request).recommendations.map(r => r.id);
for (const [goal, first] of [
  ['Show provider migration architecture', 'story'],
  ['Explain OAuth API calls', 'mermaid'],
  ['Simulate a pendulum', 'p5'],
  ['Explore a parabola', 'svg'],
  ['Find the shortest path', 'cytoscape'],
  ['Compare quarterly revenue', 'chartjs'],
  ['Where do 2 million records go during migration?', 'plotly'],
  ['Size keywords by frequency', 'wordcloud']
]) test(goal, () => {
  const result = ids({ goal });
  assert.equal(result[0], first);
  assert.equal(new Set(result).size, 3);
});
test('duplicate signals do not win, tie policy is stable across catalog reordering', () => {
  const goal = 'API calls, architecture architecture architecture';
  const reversed = createRecommender({ ...catalog, trios: [...catalog.trios].reverse() });
  assert.deepEqual(reversed({ goal }), recommend({ goal }));
  assert.equal(recommend({ goal }).intent, 'protocol');
});
test('choices and hard limits', () => {
  const goal = 'workflow';
  assert.deepEqual(ids({ goal, dimension: '2D' }), ['story', 'reactflow']);
  assert.deepEqual(ids({ goal, intent: 'volume', topK: 2 }), ['plotly', 'd3sankey']);
  assert.deepEqual(ids({ goal, intent: 'math', dimension: '3D' }), ['plotly']);
  assert.ok(recommend({ goal: 'budget', dimension: '3D' }).question);
  assert.ok(recommend({ goal: 'help me' }).question);
});
test('invalid requests and broken catalog fail explicitly', () => {
  for (const request of [{}, { goal: '  ' }, { goal: 'a'.repeat(2001) }, { goal: 'x', intent: 'other' },
    { goal: 'x', dimension: '4D' }, { goal: 'x', topK: 4 }]) assert.throws(() => recommend(request));
  assert.throws(() => createRecommender({ ...catalog, libraries: [] }), /Unknown library/);
});
test('CLI returns the same structured result and rejects malformed input', () => {
  const run = arg => spawnSync(process.execPath, ['scripts/recommend.mjs', '--json', arg], { encoding: 'utf8' });
  const request = { goal: 'Chart monthly sales', topK: 1 };
  assert.deepEqual(JSON.parse(run(JSON.stringify(request)).stdout), recommend(request));
  assert.equal(run('{').status, 1);
});

test('all sixteen explicit intents agree across the CLI, browser choices and semantic catalog', () => {
  const read = file => readFileSync(new URL('../../' + file, import.meta.url), 'utf8');
  const intents = Object.keys(JSON.parse(read('src/concepts.json')));
  assert.equal(intents.length, 16);
  const html = read('src/recommend.html');
  for (const intent of intents) {
    assert.ok(html.includes('value="' + intent + '"'));
    const req = { intent, goal: 'unknown' };
    const run = spawnSync(process.execPath, ['scripts/recommend.mjs','--json',JSON.stringify(req)], { encoding: 'utf8' });
    assert.equal(run.status, 0, run.stderr);
    assert.deepEqual(JSON.parse(run.stdout), recommend(req));
    assert.equal(recommend(req).recommendations.length, 3);
  }
});

test('extension is separate and reports incompatible dimensions and abstentions', () => {
  const run = spawnSync(process.execPath, ['bench/evaluate.mjs','--extension'], { encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
  const [r] = JSON.parse(run.stdout);
  assert.equal(r.count, 40);
  assert.equal(r.groups.explicit.top1, 1);
  assert.equal(r.incompatibleRefused, 2);
  assert.equal(r.abstentionAccuracy, 1);
});

test('drill-down and linked views offer ECharts alongside their comparison libraries', () => {
  assert.deepEqual(ids({goal:'Drill down into a hierarchy'}).slice(0,2),['d3','echarts']);
  assert.deepEqual(ids({goal:'Compare linked charts'}).slice(0,2),['echarts','vegalite']);
});

test('state rates offer an offline map and a ranked table', () => {
  const choices = recommend({goal:'Compare rejection rates by state'}).recommendations;
  assert.ok(choices.some(c => c.id === 'd3' && c.form === 'choropleth'));
  assert.ok(choices.some(c => c.id === 'svg' && c.form === 'ranked table'));
});
