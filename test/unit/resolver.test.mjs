import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { createResolver } from '../../kit/composition.mjs';
import { json } from '../helpers.mjs';

const registry = json('kit/libraries.json');
const resolve = createResolver(registry);

test('presets, scoped packages and all role combinations use pinned, deduplicated scripts', () => {
  for (const { id } of registry.libraries) {
    assert.deepEqual(resolve(id).extraScripts, []);
    for (const [role, parts] of Object.entries(registry.composition.roles)) {
      for (const [name, part] of Object.entries(parts)) {
        if (part.for !== '*' && !part.for.includes(id)) continue;
        const { scripts } = resolve({ primary: id, [role]: role === 'supporting' ? [name] : name });
        assert.equal(new Set(scripts).size, scripts.length);
      }
    }
  }
  const r = resolve({ primary: 'd3', layout: 'd3-sankey', animation: 'gsap', supporting: ['chartjs'] });
  assert.deepEqual(r.scripts.map(p => p.split('@')[0]), ['d3', 'd3-sankey', 'gsap', 'chart.js']);
  assert.deepEqual(r.extraScripts, r.scripts.slice(1));
  assert.equal(resolve({ primary: 'svg', animation: 'gsap' }).scripts.length, 1);
  assert.equal(resolve({ primary: 'story', supporting: ['lucide','chartjs'] }).extraScripts.length, 1);
  assert.throws(() => resolve({ primary: 'svg' }, 'story'), /expected story/);
});

test('cycles, conflicting pins and missing catalog assets fail before rendering', () => {
  const bad = structuredClone(registry);
  bad.composition.roles.supporting.d3.requires = ['d3-sankey'];
  assert.throws(() => createResolver(bad)('d3sankey'), /cycle/);
  const clash = structuredClone(registry);
  const l = clash.libraries.find(x => x.id === 'd3sankey');
  l.head = l.head.replace(/d3@[0-9.]+\//, 'd3@0.0.0/');
  assert.throws(() => createResolver(clash)('d3sankey'), /conflicting versions/);
  l.head = '';
  assert.throws(() => createResolver(clash)('d3sankey'), /pinned script/);
});

test('same-primary CLI builds keep distinct files and never write incomplete offline pages', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lab-compositions-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const spec = path.join(dir, 'spec.json');
  fs.writeFileSync(spec, JSON.stringify({
    ...json('examples/flows/lesson.json').spec,
    modelCode: fs.readFileSync('examples/flows/model.js', 'utf8'),
    checkCode: fs.readFileSync('examples/flows/check.js', 'utf8')
  }));
  const input = path.join(dir, 'plan.json');
  const run = (id, offline = false) => {
    fs.writeFileSync(input, JSON.stringify({ id, primary: 'svg', supporting: ['chartjs'], constraints: { offline } }));
    return spawnSync(process.execPath, ['kit/build.mjs', spec, 'examples/flows/paired.js',
      'svg', 'studio', dir, '--composition', input, '--libdir', dir], { encoding: 'utf8' });
  };
  for (const id of ['first','second']) {
    const result = run(id);
    assert.equal(result.status, 0, result.stderr);
  }
  for (const id of ['first','second']) assert.match(fs.readFileSync(path.join(dir, id + '.html'), 'utf8'), /chart\.js@/);
  assert.notEqual(run('incomplete', true).status, 0);
  assert.ok(!fs.existsSync(path.join(dir,'incomplete.html')));
});
