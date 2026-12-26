// The contracts frozen for 1.0 (docs/contracts.md) against the code. What the server announces is compared in mcp.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { contracts, answers, matches } from '../contracts.mjs';
import { json, studioProject } from '../helpers.mjs';
import { createPlanner, inputSchema } from '../../kit/composition.mjs';
import { rubric, rubricVersion, total, compare as rank } from '../../kit/scoring.mjs';
import { libraries, details, compare, search, read } from '../../src/lab.mjs';
import { propose, validate, examples } from '../../src/planning.mjs';
import { createAdvisor } from '../../src/semantic.mjs';
import { PLANNING } from '../../mcp/names.mjs';
import { comparison } from '../../mcp/compare.mjs';

const ids = libraries.map(l => l.id), intents = Object.keys(read('src/concepts.json')), advise = createAdvisor();

test('the composition schema is version 1, with the documented fields, libraries and components', () => {
  const { catalog } = createPlanner(json('kit/libraries.json')), [names, { properties: p, required }] = inputSchema(catalog).oneOf, c = contracts.composition;
  assert.deepEqual([catalog.schemaVersion, names.enum], [c.schemaVersion, c.libraries]);
  assert.deepEqual(Object.fromEntries(Object.entries(catalog.roles).map(([k, v]) => [k, Object.keys(v)])), c.roles);
  assert.deepEqual(Object.keys(p).sort(), Object.keys(c.fields).map(k => k.replace('?', '')).sort());
  assert.deepEqual(required, Object.keys(c.fields).filter(k => !k.endsWith('?')));
  assert.deepEqual(Object.keys(p.constraints.properties), Object.keys(c.fields['constraints?']).map(k => k.replace('?', '')));
});

test('the rubric keeps its version, criteria and weights', () => {
  assert.equal(rubricVersion, contracts.rubric.version);
  assert.deepEqual(Object.fromEntries(rubric.map(r => [r.id, r.weight])), contracts.rubric.weights);
  const all = n => Object.fromEntries(rubric.map(r => [r.id, n]));
  assert.deepEqual([total(all(5)), total(all(1)), total(all(6)), total(all(0))], [100, 20, null, null]);
  assert.ok(rank({ weighted: 80, simplicity: 4, dimension: '2D' }, { weighted: 80, simplicity: 5, dimension: '3D' }) > 0, 'simplicity first');
  assert.ok(rank({ weighted: 80, simplicity: 5, dimension: '3D' }, { weighted: 80, simplicity: 5, dimension: '2D' }) > 0, 'then 2D');
});

test('the tools and the kinds of goal are the documented ones', () => {
  assert.deepEqual(Object.keys(contracts.tools), [...PLANNING, 'open_studio', 'show_comparison']);
  assert.deepEqual([...intents].sort(), [...contracts.intents].sort());
});

test('every planning answer has the documented fields', async () => {
  answers('list_libraries', { libraries });
  for (const id of ids) answers('get_library', details(id));
  for (const a of ids) for (const b of ids) if (a !== b) answers('compare_libraries', compare(a, b));
  for (const query of ['claims', 'zzzz']) answers('search_gallery', search({ query, limit: 10 }));
  for (const goal of ['Explain how an API call retries', 'zzzz']) for (const intent of [undefined, ...intents]) for (const dimension of [undefined, '2D', '3D']) {
    answers('recommend_visualization', await advise({ goal, intent, dimension }));
    const options = { audience: 'Architects', intent, constraints: { dimension, offline: true } }, list = await propose(advise, { goal, ...options });
    answers('recommend_composition', list);
    for (const x of [...list.recommendations, ...list.alternatives]) answers('validate_composition', validate({ composition: x.composition }));
    for (const mode of ['quick', 'solo', 'composite', 'hybrid']) answers('plan_bakeoff', await propose(advise, { ...options, mode, spec: { objective: goal } }));
  }
  for (const composition of ['zz', { primary: 'p5', layout: 'd3-cloud' }, ...ids]) answers('validate_composition', validate({ composition }));
  for (const id of ids) answers('get_composition_examples', examples({ components: [id], limit: 10 }));
  const found = createAdvisor({ mode: 'hybrid', provider: { model: 'm', embed: async texts => texts.map(() => [1, 0]) } });
  answers('recommend_visualization', await found({ goal: 'Explain how an API call retries' }));
});

test('the comparison has the documented fields', t => {
  const dir = fs.mkdtempSync(path.join(tmpdir(), 'vislab-contract-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  studioProject(dir, 1); const project = studioProject(dir, 2);
  answers('show_comparison', comparison(dir).data);
  for (const version of 'ABCD') answers('show_comparison', comparison(dir, { project, version }).data);
});

test('a field that is missing, new or of another kind is caught', () => {
  const good = { intent: 'x', terms: ['a'] }; matches(good, 'MATCH', 'x');
  for (const bad of [{ intent: 'x' }, { ...good, more: 1 }, { ...good, terms: 'a' }, { ...good, intent: null }]) assert.throws(() => matches(bad, 'MATCH', 'x'));
});
