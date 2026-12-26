// What show_comparison returns, from the files the Studio saves. The page it draws in is tested in test/e2e/compare.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { root, PNG, studioProject } from '../helpers.mjs';
import { comparison, withApp } from '../../mcp/compare.mjs';

const dir = path.join(root, '.work/compare-unit');
test('the comparison: the newest project, or the one asked for, with checks, scores and the user\'s pick', () => {
  fs.rmSync(dir, { recursive: true, force: true });
  assert.throws(() => comparison(dir), /no comparison on this computer yet.*open_studio/);
  const old = studioProject(dir, 1), id = studioProject(dir, 2); studioProject(dir, 3, { candidates: [] });
  fs.mkdirSync(path.join(dir, '00000000-0000-4000-8000-000000000009')); fs.writeFileSync(path.join(dir, '00000000-0000-4000-8000-000000000009/job.json'), '{"half');
  const { data } = comparison(dir);
  assert.deepEqual([data.project, data.title, data.otherProjects.map(p => p.project)], [id, 'Project 2', [old]], 'a project with nothing in it, or a broken file, is passed over');
  const [a, b, c, d] = data.versions;
  assert.deepEqual([a.status, a.chosen, a.bestFit, a.revision, a.checks, a.score], ['ready', true, true, 2, { passed: 2, of: 2, failed: [] }, { total: 87, of: 100, why: 'Clear <img src=x onerror=alert(1)>', ofRevision: 1 }]);
  assert.deepEqual([b.status, b.problem, b.checks.failed], ['failed', 'boom', ['Contrast and labels']]);
  assert.deepEqual([c.status, c.checks, c.form], ['in progress', undefined, 'Visual']); assert.equal(d.from, 'built from your table');
  assert.equal(comparison(dir, { project: old }).data.title, 'Project 1');
  assert.throws(() => comparison(dir, { project: '00000000-0000-4000-8000-000000000404' }), /No such project.*Project 2/);
});
test('one version comes with its picture, small enough for a client to accept', () => {
  fs.rmSync(dir, { recursive: true, force: true }); studioProject(dir, 1);
  const a = comparison(dir, { version: 'A' }); assert.equal(a.picture, PNG); assert.deepEqual(a.data.versions.map(v => v.id), ['A']);
  assert.equal(comparison(dir, { version: 'D' }).picture, PNG, 'the phone picture stands in for one that is too large');
  assert.equal(comparison(dir, { version: 'C' }).picture, null); assert.throws(() => comparison(dir, { version: 'E' }), /This project has A, B, C, D/);
  assert.equal('picture' in comparison(dir), false);
});
test('the App class goes into the page as code, and another version of the package is refused in words', () => {
  const bundle = 'var a=1,b="</script>";class c{}\nexport{c as App,a as applyDocumentTheme,b as applyHostStyleVariables,applyHostFonts};\n';
  const page = withApp('<script>const kit = {};\n/*@APP@*/\n</script>', bundle);
  assert.match(page, /\{ App: c, applyDocumentTheme: a, applyHostStyleVariables: b, applyHostFonts: applyHostFonts \}/); assert.equal(page.match(/<\/script>/g).length, 1); assert.doesNotMatch(page, /export\{/);
  assert.throws(() => withApp('/*@APP@*/', 'var a;export{a as Other};'), /not the one the comparison was written for/);
});
