import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { plan } from '../../kit/bakeoff.mjs';
import { keyword, read } from '../../src/lab.mjs';
import { examples, propose, validate } from '../../src/planning.mjs';

test('every planned competition passes the standalone kit mode and composition checks', async () => {
  for (const intent of Object.keys(read('src/concepts.json'))) {
    for (const mode of ['solo','hybrid','composite','quick']) {
      const spec = { objective: 'Teach ' + intent };
      const r = await propose(keyword, { spec, intent, mode, constraints: { offline: true, accessible: true } });
      const versions = r.contenders.map(({ composition, lib }, i) => ({ id: 'ABC'[i], composition, lib }));
      const check = plan({ lesson: { spec: { ...spec, modelCode: 'fixture', checkCode: 'fixture' }, versions } }, mode);
      assert.deepEqual(check.contenders.map(c => c.id), versions.map(v => v.composition.id));
      assert.equal(r.judging === null, mode === 'quick');
      assert.ok(versions.every(v => v.composition.constraints.offline && v.composition.constraints.accessible));
    }
  }
});

test('abstain on unknown goals, incompatible filters and impossible 3D competitions', async () => {
  for (const req of [{ goal: 'hello' }, { goal: 'Gantt', constraints: { dimension: '3D' } },
    { goal: 'Gantt', constraints: { allowedLibraries: ['three'] } }]) {
    const r = await propose(keyword, req);
    assert.deepEqual(r.recommendations, []);
    assert.ok(r.question);
  }
  const req = { spec: { objective: 'Geometry' }, constraints: { dimension: '3D' } };
  assert.equal((await propose(keyword, { ...req, mode: 'quick' })).contenders[0].lib, 'plotly');
  assert.deepEqual((await propose(keyword, { ...req, mode: 'hybrid' })).contenders, []);
});

test('form and component filters match a single version, including implicit dependencies', () => {
  const result = examples({ components: ['story','gsap','lucide'], limit: 10 });
  assert.ok(result.total);
  for (const e of result.examples) {
    assert.ok(existsSync(new URL('../../' + e.source, import.meta.url)));
    assert.equal(e.composition.primary, 'story');
  }
  assert.ok(examples({ form: 'Sankey' }).total);
  assert.ok(examples({ components: ['d3'], verifiedOnly: true }).examples.every(e => e.verified));
});

test('resolved assets include modules, local kit files and CSS without sending executable HTML', () => {
  const story = validate({ composition: 'story3d' });
  assert.ok(story.assets.some(a => a.endsWith('OrbitControls.js')));
  assert.ok(story.assets.includes('kit/story3d_kit.js'));
  assert.ok(validate({ composition: 'reactflow' }).assets.includes('kit/reactflow.css'));
  assert.ok(!JSON.stringify(story).includes('<script'));
});

test('gradient descent offers optional math and sketch components and a hybrid example', async () => {
  const result = await propose(keyword, {goal:'Show how gradient descent changes with learning rate'});
  assert.equal(result.intent,'math');
  assert.ok(result.recommendations.some(c => c.composition.supporting.includes('katex')));
  const example = examples({components:['rough','katex']}).examples[0];
  assert.equal(example.slug,'descent-step');
  const { contenders } = plan(read('dist/examples/descent.lesson.json'),'hybrid');
  assert.deepEqual(contenders.map(c => c.id),['loss-curve','signed-step']);
  assert.deepEqual(contenders[0].scripts,[]);
  assert.deepEqual(contenders[1].scripts.map(f => f.split('@')[0]),['katex','roughjs']);
});
