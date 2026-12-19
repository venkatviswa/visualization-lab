import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chartLesson, validateChart } from '../../kit/declarative.mjs';
import { plan } from '../../kit/bakeoff.mjs';
import { json } from '../helpers.mjs';

const sample = json('examples/flows/weekly.chart.json');
test('chart inputs are bounded before generating any renderers', () => {
  for (const mutate of [
    c => c.data.url = 'https://example.org/data',
    c => c.transform = [{ calculate: '1+1' }],
    c => c.encoding.x.expr = 'datum',
    c => c.encoding.href = { field: 'link' },
    c => c.mark = { type: 'image' },
    c => c.encoding.x.field = 'constructor',
    c => c.encoding.y.type = 'ordinal',
    c => c.data.values[0].handoffs = Infinity,
    c => c.data.values[0].handoffs = '100',
    c => c.data.values[0].handoffs = 1e10,
    c => c.data.values[0].week = '</script>',
    c => c.data.values[1].week = ' W1 ',
    c => c.data.values[1].other = 'extra',
    c => c.data.values = Array(33).fill({}),
    c => c.title = 'x'.repeat(101),
    c => c.visualizationLab = 1
  ]) {
    const chart = structuredClone(sample);
    mutate(chart);
    assert.throws(() => chartLesson(chart), Error);
  }
});

test('each mark produces a Solo comparison with the same ordered data and a working control', () => {
  for (const mark of ['bar','line','point']) {
    const chart = { ...sample, mark };
    const result = chartLesson(chart);
    const { spec } = result.lesson;
    const { model, check } = new Function(spec.modelCode + '\n' + spec.checkCode + '\nreturn {model,check}')();
    assert.deepEqual(plan(result).contenders.map(c => c.id), ['chartjs','vegalite','d3']);
    for (const count of [1,3,6]) {
      assert.equal(check({ count }).pass,true);
      assert.deepEqual(model({ count }).rows,validateChart(chart).values.slice(0,count));
    }
  }
});

test('CLI accepts the example from outside the kit and refuses lesson code as a chart', () => {
  const run = file => spawnSync(process.execPath, ['kit/chart.mjs',file], { encoding: 'utf8' });
  const result = run('examples/flows/weekly.chart.json');
  assert.equal(result.status,0,result.stderr);
  assert.deepEqual(JSON.parse(result.stdout),chartLesson(sample));
  const bad = run('examples/flows/lesson.json');
  assert.equal(bad.status,1);
  assert.equal(bad.stdout,'');
});
