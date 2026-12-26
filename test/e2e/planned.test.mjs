// The pilot from end to end: a plan from the remote planner over HTTP, then everything else on this computer, down to the bundle a
// course takes. Claude is a stand-in that writes one simple drawing for every form.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { root, read, json, launch } from '../helpers.mjs';
import { serve } from '../../mcp/remote.mjs';
import { createEngine } from '../../studio/engine.mjs';
import { make } from '../../studio/planned.mjs';
import { rubric } from '../../kit/scoring.mjs';
import { unzip } from '../../src/zip.mjs';

let browser; before(async () => { browser = await launch(); }); after(() => browser?.close());
const spec = { ...json('examples/rocket/lesson.json').spec, modelCode: read('examples/rocket/model.js'), checkCode: read('examples/rocket/check.js') };
const code = color => `window.lab = { mount(root, p) { this.root = root; this.update(p); },
  update(p) { this.root.innerHTML = '<div style="padding:16px;font:600 18px system-ui;color:#123">' + Object.keys(model(p)).length + ' fields</div><svg width="300" height="110" role="img" aria-label="shapes"><rect x="10" y="10" width="180" height="80" fill="${color}"/><circle cx="240" cy="50" r="30" fill="#b0480f"/></svg>'; },
  destroy() { if (this.root) this.root.innerHTML = ''; } };`;

test('a plan from the remote planner becomes a checked, scored lesson here and a bundle that runs in a course', { timeout: 600000 }, async t => {
  const lines = [], prompts = [], planner = await serve({ env: {}, log: l => lines.push(l) }), dir = path.join(root, '.work/planned'); t.after(() => planner.close()); fs.rmSync(dir, { recursive: true, force: true });
  const ask = async (prompt, images) => {
    prompts.push(prompt);
    if (prompt.startsWith('You did not build')) { assert.ok(images.length >= 4); return JSON.stringify(Object.fromEntries(['A', 'B', 'C'].map((k, i) => [k, { ...Object.fromEntries(rubric.map(r => [r.id, 5 - i])), why: 'Version ' + k + '.' }]))); }
    if (/\nRequest: \{"goal"/.test(prompt)) return JSON.stringify({ ...spec, forms: [{ library: 'plotly', form: 'not this one', why: 'x' }] });
    return JSON.stringify({ code: code('#2b59c3'), form: '', explanation: 'A stand-in.' });
  };
  const { job, pick, bundle } = await make(createEngine({ ask, dir }), { address: planner.url, token: planner.token, goal: 'Explain how a launch request is handled, step by step', audience: 'Architects', purpose: 'process', table: 'Stage\tCount\nAsked\t1846000\nDone\t1200000' });
  assert.deepEqual(job.candidates.map(c => c.lib), ['story', 'story3d', 'reactflow'], 'the planned forms, not the drafted ones'); assert.ok(job.candidates.some(c => c.status === 'ready'), job.candidates.map(c => c.error).join('; '));
  assert.ok(job.candidates.filter(c => c.status === 'ready').length >= 2 && job.scoring && job.bestFit === pick && job.winner === pick);
  assert.match(prompts[0], /1846000/); assert.deepEqual([...new Set(lines.map(l => l.caller))], ['local']); assert.ok(lines.filter(l => l.call === 'plan_bakeoff').length === 1);
  const files = unzip(fs.readFileSync(bundle.file)), at = f => String(files[Object.keys(files).find(k => k.endsWith('/' + f))]), lesson = JSON.parse(at('lesson.json'));
  assert.equal(lesson.winner, pick); assert.ok(lesson.check.pass && Object.keys(lesson.scores).length >= 2);
  const page = await browser.newPage(); await page.setContent('<!doctype html><title>Course</title>' + at('embed.html')); const lab = await (await page.waitForSelector('iframe.lab-embed')).contentFrame();
  await lab.waitForFunction(() => window.__ready); assert.equal(await lab.evaluate(() => window.__check.pass), true); await page.close();
});
