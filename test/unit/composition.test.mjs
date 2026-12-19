import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { createPlanner, createResolver, inputSchema } from '../../kit/composition.mjs';

const read = path => JSON.parse(readFileSync(new URL('../../' + path, import.meta.url), 'utf8'));
const source = read('kit/libraries.json');
const { catalog, plan } = createPlanner(source);

test('every preset round-trips and legacy IDs give identical results', () => {
  assert.equal(catalog.primary.length, source.libraries.length);
  for (const { id, preset } of catalog.primary) {
    const result = plan(id);
    assert.equal(result.buildMode, 'preset');
    assert.equal(result.lib, id);
    assert.deepEqual(plan({ primary: id }), result);
    assert.deepEqual(plan(JSON.parse(JSON.stringify(preset))), result);
  }
});

test('all registered gallery versions retain their original renderer', () => {
  const { order, refs } = read('gallery/gallery.json');
  let count = 0;
  for (const slug of order) {
    const ref = refs[slug];
    const data = read(ref ? 'examples/' + ref.example + '/lesson.json' : 'gallery/items/' + slug + '/meta.json');
    const versions = ref ? data.versions : [...'abcdef'].map(key => data[key]).filter(Boolean);
    assert.ok(versions.length, slug);
    for (const { lib, form } of versions) {
      assert.equal(plan({ primary: lib, form }).buildMode, 'preset', slug);
      assert.equal(plan(lib).lib, lib);
      count++;
    }
  }
  assert.ok(count >= 90);
});

test('separate contender IDs, implicit parts and explicit requirements survive serialization', () => {
  const a = plan({ id: 'handoffs', primary: 'story', supporting: ['chartjs'],
    constraints: { offline: true, accessible: true, dimension: '2D' } });
  const b = plan({ id: 'single-person', primary: 'story', supporting: ['lucide'] });
  assert.notEqual(a.composition.id, b.composition.id);
  assert.deepEqual(a.composition.supporting, ['lucide', 'chartjs']);
  assert.deepEqual(b.composition.supporting, ['lucide']);
  assert.equal(a.composition.animation, 'gsap');
  assert.equal(a.buildMode, 'composite');
  assert.equal(b.buildMode, 'preset');
  assert.deepEqual(plan(JSON.parse(JSON.stringify(a.composition))), a);
  assert.equal(plan({ primary: 'd3', layout: 'd3-sankey' }).buildMode, 'composite');
  assert.equal(plan({ primary: 'plotly', constraints: { dimension: '3D' } }).buildMode, 'preset');
});

test('errors name unknown fields, invalid IDs, incompatible dimensions and misplaced parts', () => {
  for (const [value, reason] of [
    [null, /composition/], ['constructor', /primary/], [{ primary: 'bogus' }, /primary/],
    [{ primary: 'd3', id: '../x' }, /id/], [{ primary: 'svg', script: 'x' }, /script/],
    [{ primary: 'story', animation: null }, /animation/], [{ primary: 'story', layout: 'gsap' }, /layout/],
    [{ primary: 'svg', supporting: 'd3' }, /supporting/],
    [{ primary: 'story', supporting: ['lucide','lucide'] }, /duplicate/],
    [{ primary: 'three', supporting: ['chartjs'] }, /chartjs cannot accompany three/],
    [{ primary: 'svg', constraints: { dimension: '3D' } }, /2D/],
    [{ primary: 'svg', constraints: { accessible: 1 } }, /accessible/],
    [{ primary: 'svg', constraints: { offlin: true } }, /offlin/],
    [{ primary: 'three', style: 'rough' }, /style/],
    [{ primary: 'svg', schemaVersion: 2 }, /schemaVersion/]
  ]) assert.throws(() => plan(value), reason);
});

test('catalog errors fail before building', () => {
  const invalid = structuredClone(source);
  invalid.composition.roles.layout['d3-cloud'].for.push('missing');
  assert.throws(() => createPlanner(invalid), /d3-cloud/);
  const duplicate = structuredClone(source);
  duplicate.libraries.push(duplicate.libraries[0]);
  assert.throws(() => createPlanner(duplicate), /duplicate/);
});

test('CLI works outside the checkout and exports matching metadata and schema', () => {
  const script = fileURLToPath(new URL('../../kit/compose.mjs', import.meta.url));
  const run = (...args) => spawnSync(process.execPath, [script, ...args], { cwd: tmpdir(), encoding: 'utf8' });
  assert.deepEqual(JSON.parse(run('--catalog').stdout), catalog);
  assert.deepEqual(JSON.parse(run('--schema').stdout), inputSchema(catalog));
  assert.deepEqual(JSON.parse(run('--json', '{"primary":"story"}').stdout), createResolver(source)('story'));
  const error = run('--json', '{"primary":"svg","layout":"unknown"}');
  assert.equal(error.status, 1);
  assert.match(error.stderr, /layout/);
  assert.equal(error.stdout, '');
});
