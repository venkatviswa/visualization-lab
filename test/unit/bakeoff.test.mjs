import test from 'node:test';
import assert from 'node:assert/strict';
import { plan, evaluate } from '../../kit/bakeoff.mjs';
import { total, rubric } from '../../kit/scoring.mjs';

const spec = { objective: 'Compare counts', modelCode: 'model', checkCode: 'check', params: [{ id: 'x', min: 0, max: 2 }] };
const version = (id, lib = 'svg', paired = false) => ({
  id, lib, form: id, explanation: 'Compare ' + id, code: 'PRIVATE',
  composition: { id, primary: lib, supporting: paired ? ['chartjs'] : [] }
});
const lesson = (...versions) => ({ lesson: { spec, versions } });
const base = version('plain'), pair = version('pair', 'svg', true), spatial = version('scene','three');
const hybrid = lesson(base, pair);
const receipt = page => ({ page, pass: true, ready: true, errors: [], check: { pass: true }, kb: 12, loadMs: 20,
  builder: 'PRIVATE', timeline: true, shots: ['phone','t00','t35','t70','t100','x-x-min','x-x-max'].map(f => page + '/' + f + '.png'),
  extremes: [0,2].map(value => ({ param: 'x', value, check: true })) });
const ok = { faithful: true, synchronized: true, keyboard: true, text: true, reducedMotion: true, screenshots: true };
const votes = n => ({ ...Object.fromEntries(rubric.map(r => [r.id, n])), why: 'Clear' });
const run = (input, mode, scores) => evaluate(input, mode, input.lesson.versions.map(v => receipt(v.id)),
  Object.fromEntries(input.lesson.versions.map(v => [v.id, ok])), scores);

test('four modes enforce mix, unique approaches and a 2D alternative', () => {
  assert.equal(plan(lesson(base, version('graph','chartjs'), spatial)).mode, 'solo');
  assert.equal(run(lesson(base), 'quick').status, 'verified');
  assert.throws(() => run(lesson(base), 'quick', {}), /No judging/);
  assert.equal(plan(lesson(pair, version('two','svg',true), version('three','svg',true)), 'composite').contenders.length, 3);
  assert.throws(() => plan(hybrid,'solo'), /count/);
  assert.throws(() => plan(lesson(base, spatial),'hybrid'), /mix/);
  assert.throws(() => plan(lesson(base, { ...base, id: 'another' }),'hybrid'), /Duplicate contender/);
  assert.throws(() => plan(lesson(spatial,version('path','three'),version('world','story3d'))), /2D/);
  assert.throws(() => plan(lesson(base, { ...pair, form: base.form, explanation: base.explanation }), 'hybrid'), /distinct/);
});

test('judge packet omits code and builder identity, rejects incomplete evidence before judging', () => {
  const packet = run(hybrid, 'hybrid');
  assert.equal(packet.status, 'judge');
  assert.ok(!JSON.stringify(packet).includes('PRIVATE'));
  const bad = receipt('pair');
  bad.extremes[0].check = false;
  bad.shots.shift();
  const result = evaluate(hybrid, 'hybrid', [receipt('plain'), bad], { plain: ok, pair: { ...ok, keyboard: false } });
  assert.equal(result.status, 'no contest');
  assert.equal(result.winner, null);
  assert.deepEqual(result.rejected[0].reasons, ['missing phone', 'x min', 'keyboard']);
  const offline = structuredClone(hybrid);
  offline.lesson.versions[0].composition.constraints = { offline: true };
  assert.deepEqual(run(offline,'hybrid').rejected[0].reasons, ['offline']);
});

test('same renderer can win as a simple design, totals are recomputed, and ties use simplicity then 2D', () => {
  assert.equal(total(votes(5)), 100);
  for (const value of [0, 6, '4', 2.5, null]) assert.equal(total({ ...votes(3), teach: value }), null);
  const result = run(hybrid,'hybrid',{ plain: votes(5), pair: { ...votes(4), weighted: 100 } });
  assert.equal(result.winner, 'plain');
  assert.equal(result.runnerUp, 'pair');
  assert.equal(result.scores.pair.weighted, 80);
  assert.equal(result.ranked[0].lib, 'svg');
  assert.equal(run(hybrid,'hybrid',{ plain: votes(4), pair: votes(4) }).status, 'tie');
  assert.equal(run(hybrid,'hybrid',{ plain: votes(4), pair: { ...votes(4), simplicity: 5, visual: 3 } }).winner, 'pair');
  assert.equal(run(lesson(spatial,pair),'hybrid',{ scene: votes(4), pair: votes(4) }).winner, 'pair');
  assert.throws(() => run(hybrid, 'hybrid', { plain: votes(5) }), /Incomplete/);
  assert.throws(() => run(hybrid, 'hybrid', { extra: votes(5) }), /ineligible/);
});

test('a rejected contender stays out of the packet and is retained on the final scorecard', () => {
  const input = lesson(base, pair, spatial);
  const receipts = [receipt('plain'), receipt('pair')];
  const reviews = { plain: ok, pair: ok };
  const packet = evaluate(input, 'hybrid', receipts, reviews);
  assert.deepEqual(packet.candidates.map(c => c.id), ['plain','pair']);
  const card = evaluate(input, 'hybrid', receipts, reviews, { plain: votes(4), pair: votes(5) });
  assert.deepEqual(card.rejected, [{ id: 'scene', reasons: ['missing verification'] }]);
  assert.equal(card.winner, 'pair');
  assert.equal(card.rubricVersion, '0.20');
});
