// The release report (scripts/release_report.mjs) turns what the slow gallery tests measured into one summary.
import test from 'node:test';
import assert from 'node:assert/strict';
import { summarize, markdown } from '../../scripts/release_report.mjs';
import { json } from '../helpers.mjs';

const audit = over => Object.assign({ ok: true, axe: [], skipLink: true, text: { open: true, chars: 900, steps: 4 }, controls: { total: 6, reached: 6 },
  reducedMotion: { ready: true, paused: true, check: true, errors: 0 } }, over);
const page = (name, over) => Object.assign({ page: name, pass: true, overflow: false, kb: 40, loadMs: 200 }, over);
const lesson = (slug, hash, versions, results) => ({ slug, hash, audited: true, versions, results });

test('release report: counts versions, medians by library, audit failures with their reasons, and offline results', () => {
  const results = {
    one: lesson('one', 'h1', { a: { lib: 'd3', form: 'bar chart', composition: null }, b: { lib: 'svg', form: 'fishbone', composition: { id: 'x' } } }, [
      page('one__a.def', { kb: 60, loadMs: 300, audit: audit() }), page('one__a.min'), page('one__a.max'),
      page('one__b.def', { kb: 20, loadMs: 100, audit: audit({ ok: false, axe: [{ id: 'color-contrast', impact: 'serious', nodes: 3, where: ['#play'] }], controls: { total: 6, reached: 5 } }) }),
      page('one__b.min'), page('one__b.max', { pass: false })]),
    two: lesson('two', 'old', { a: { lib: 'd3', form: 'line chart', composition: null } }, [page('two__a.def', { kb: 80, loadMs: 500, audit: audit() }), page('two__a.min'), page('two__a.max')])
  };
  const offline = { one: { slug: 'one', hash: 'o1', results: [
    { version: 'a', lib: 'd3', kb: 400, ready: true, pass: true, errors: [], network: [], fonts: 1 },
    { version: 'b', lib: 'svg', kb: 30, ready: true, pass: true, errors: [], network: ['https://example.org/data.json'], fonts: 0 }] } };
  const r = summarize({ slugs: ['one', 'two', 'three'], results, offline, expected: { sweep: { one: 'h1', two: 'h2', three: 'h3' }, offline: { one: 'o1' } } });
  assert.deepEqual(r.gallery.missing, ['three']);
  assert.deepEqual(r.gallery.stale, ['two']);
  assert.deepEqual([r.gallery.versions, r.gallery.passed, r.gallery.composites, r.gallery.forms], [3, 2, 1, 3]);
  assert.deepEqual(r.gallery.failed, ['one B (svg): max']);
  const d3 = r.gallery.byLibrary.find(l => l.lib === 'd3');
  assert.deepEqual([d3.versions, d3.medianKb, d3.maxKb, d3.medianLoadMs, d3.maxLoadMs, d3.medianOfflineKb], [2, 60, 80, 300, 500, 400]);
  assert.deepEqual([r.accessibility.audited, r.accessibility.passed], [3, 2]);
  assert.deepEqual(r.accessibility.failed, ['one B (svg): a control is not a Tab stop; axe color-contrast']);
  assert.deepEqual(r.accessibility.rules, [{ id: 'color-contrast', impact: 'serious', versions: 1, nodes: 3 }]);
  assert.deepEqual([r.offline.versions, r.offline.passed, r.offline.askedForWebFonts], [2, 1, 1]);
  assert.deepEqual(r.offline.failed, ['one B (svg): asked the network for https://example.org/data.json']);
  const md = markdown({ ...r, at: '2026-12-20T00:00:00Z', machine: 'test', generation: { status: 'not run' }, fill: { status: 'not run: needs Claude' },
    retrieval: [{ dataset: 'original 200', mode: 'keyword', status: 'complete', top1: 0.4056, recallAt3: 0.3667, abstentionAccuracy: 1 }, { dataset: 'original 200', mode: 'semantic', status: 'needs a local embedding model' }] });
  for (const part of ['2 of 3 versions pass', '1 of 2 versions pass', '2 of 3 pass', 'top choice 40.6%', 'not run: needs a local embedding model', '| d3 | 2 | 60 KB (80) | 300 ms (500) | 400 KB |', '- one B (svg): max', '- three'])
    assert.ok(md.includes(part), part + '\n' + md);
});

test('package.json: check:release runs the tests, both gallery sweeps with the audit, and the report', () => {
  const s = json('package.json').scripts;
  assert.match(s['check:release'], /npm test/);
  assert.match(s['check:release'], /GALLERY_AUDIT=1 GALLERY_FORCE=1 npm run test:gallery/);
  assert.match(s['check:release'], /npm run report:release/);
  assert.equal(s['report:release'], 'node scripts/release_report.mjs');
});

// 0.28: a lesson exported from the lab can be checked like a gallery lesson before anyone publishes it
test('verify-lesson: an exported lesson passes, and one whose renderer throws fails with the reason', { timeout: 300000 }, async () => {
  const { spawnSync } = await import('child_process'); const fs = await import('fs'); const path = await import('path'); const { root } = await import('../helpers.mjs');
  const run = f => spawnSync(process.execPath, [path.join(root, 'scripts/verify_lesson.mjs'), f, '--out', path.join(root, '.work/verify-lesson-test')], { encoding: 'utf8' });
  const good = path.join(root, 'dist/examples/descent.lesson.json');
  const ok = run(good);
  assert.equal(ok.status, 0, ok.stdout + ok.stderr);
  assert.match(ok.stdout, /^A \(svg\): passed · \d+ KB$/m);
  assert.match(ok.stdout, /^B \(svg\): passed · \d+ KB$/m);
  const doc = JSON.parse(fs.readFileSync(good, 'utf8'));
  doc.lesson.versions[0].code = 'window.lab = { mount() { throw new Error("boom"); }, update() {}, destroy() {} };';
  const bad = path.join(root, '.work/verify-lesson-broken.lesson.json'); fs.writeFileSync(bad, JSON.stringify(doc));
  const r = run(bad);
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stdout, /^A \(svg\): FAILED: .*boom/m);
  assert.match(r.stdout, /^B \(svg\): passed/m);
  assert.equal(run(path.join(root, 'package.json')).status, 2, 'a file that is not an exported lesson');
});
