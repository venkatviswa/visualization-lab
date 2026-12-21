// The generation check (scripts/generation_check.mjs) drives the built page's own Draft spec and Generate with a stand-in
// for Claude. Here the stand-in replays the rocket example's spec and a renderer that needs no library, so the path is tested without a model: it is the only test that
// goes through Draft spec and Generate at all. With a key, the same script measures how often a first answer passes.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, labUrlForTests, launch, read, json } from '../helpers.mjs';
import { runGoal, summarize, jsonFrom } from '../../scripts/generation_check.mjs';

let server, browser;
before(async () => { server = await startServer(); browser = await launch(); });
after(async () => { await browser?.close(); server?.close(); });

const lesson = json('examples/rocket/lesson.json');
const spec = { ...lesson.spec, modelCode: read('examples/rocket/model.js'), checkCode: read('examples/rocket/check.js') };
// A renderer that needs no library, so it is a valid answer whichever two libraries the page proposes for A and B
const renderer = `window.lab = {
  mount(root, p) { this.root = root; this.update(p); },
  update(p) { const m = model(p); this.root.innerHTML = '<div style="padding:20px;font:600 20px system-ui;color:#123">' + Object.keys(m).length + ' model fields</div>'
    + '<svg width="320" height="120"><rect x="10" y="10" width="200" height="80" fill="#2b59c3"/><circle cx="260" cy="50" r="30" fill="#e67e22"/></svg>'; },
  destroy() { if (this.root) this.root.innerHTML = ''; }
};`;
// what a model would send back: the spec for a Draft spec prompt, a renderer for a Generate prompt (named by its "Library:" line)
const replay = ({ wrap = false, broken = false } = {}) => async (kind, prompt) => {
  if (/\nRequest: \{"goal"/.test(prompt)) return (wrap ? 'Here is the spec.\n```json\n' : '') + JSON.stringify(spec) + (wrap ? '\n```' : '');
  if (!/\nLibrary: .+\. /.test(prompt)) throw new Error('unexpected prompt: ' + prompt.slice(0, 80));
  return JSON.stringify(broken ? { code: 'console.log("no lab here")', form: 'line chart', explanation: 'x', caveats: [] }
    : { code: renderer, form: 'line chart', explanation: 'A stand-in renderer that uses no library.', caveats: [] });
};

test('jsonFrom reads a bare object and one wrapped in prose or a code fence', () => {
  assert.deepEqual(jsonFrom('{"a":1}'), { a: 1 });
  assert.deepEqual(jsonFrom('Sure:\n```json\n{"a":{"b":2}}\n```\nDone.'), { a: { b: 2 } });
  assert.throws(() => jsonFrom('no object here'));
});

test('generation check: a replayed goal goes through Draft spec and Generate, and a reply without window.lab is counted as a failure', { timeout: 240000 }, async () => {
  const url = labUrlForTests(server, { name: 'generation' });
  const good = await runGoal(browser, url, lesson.goal, replay({ wrap: true }), { wait: 60000 });
  assert.equal(good.spec.ok, true, JSON.stringify(good.spec));
  assert.deepEqual(good.versions.map(v => [v.id, v.status]), [['A', 'Check passed'], ['B', 'Check passed']], JSON.stringify(good.versions));
  const bad = await runGoal(browser, url, lesson.goal, replay({ broken: true }), { wait: 60000 });
  assert.equal(bad.spec.ok, true);
  assert.deepEqual(bad.versions.map(v => v.status), ['Not generated', 'Not generated'], JSON.stringify(bad.versions));
  const report = summarize([good, bad], { model: 'replay' });
  assert.deepEqual([report.goals, report.specsPassed, report.versions, report.passed], [2, 2, 4, 2]);
  assert.equal(report.status, '2 of 4 first answers pass, from 2 of 2 specs that passed their own check');
  assert.deepEqual(report.failuresByKind, { 'no usable code': 2 });
  assert.equal(report.byLibrary.reduce((n, l) => n + l.versions, 0), 4);
});
