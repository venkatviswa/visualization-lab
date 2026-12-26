// Save image or clip: what is saved is what the preview shows, for SVG, HTML, canvas and WebGL versions; clips have every frame.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { startServer, labUrlForTests, launch, audit } from '../helpers.mjs';

let server, browser, url;
before(async () => { server = await startServer(); browser = await launch(); url = labUrlForTests(server, { name: 'clip' }); });
after(async () => { await browser?.close(); server?.close(); });

async function lab(tail = '') {
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 2600 } }), page = await ctx.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message)); await page.goto(url + tail); return { ctx, page, errors };
}
const open = async (page, id) => { await page.click(`.pane[data-vid="${id}"] [data-r=clip]`); await page.waitForSelector('[data-r=clippng]:enabled', { timeout: 40000 }); };
const save = async (page, key, timeout = 30000) => {
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout }), page.click(`[data-r=${key}]`)]);
  await page.waitForFunction(() => /^Saved /.test(document.querySelector('[data-r=clipnote]').textContent)); return { name: dl.suggestedFilename(), data: fs.readFileSync(await dl.path()) };
};
// Two PNGs at the same small size: how far apart they are on average (0..255), and how many different colors the first has
const compare = (page, a, b) => page.evaluate(async list => {
  const [p, q] = await Promise.all(list.map(async s => { const i = await createImageBitmap(await (await fetch('data:image/png;base64,' + s)).blob()), c = new OffscreenCanvas(640, 360), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, 640, 360); return x.getImageData(0, 0, 640, 360).data; }));
  let d = 0; const colors = new Set(); for (let i = 0; i < p.length; i++) { d += Math.abs(p[i] - q[i]); if (i % 4 === 0) colors.add(p[i] >> 3 << 10 | p[i + 1] >> 3 << 5 | p[i + 2] >> 3); } return { apart: d / (p.length * 0.75), colors: colors.size };
}, [a.toString('base64'), b.toString('base64')]);

for (const [what, lesson, ids] of [['SVG', '#eval-regression', ['A']], ['canvas and WebGL', 'projectile', ['A', 'B']], ['a story in SVG and one in 3D', 'pipeline', ['A', 'C']]])
  test('save an image of ' + what + ': the file matches the picture on screen, at the moment chosen', { timeout: 150000 }, async () => {
    const { ctx, page, errors } = await lab(lesson[0] === '#' ? lesson : ''); if (lesson[0] !== '#') await page.selectOption('#examplePick', lesson);
    for (const id of ids) {
      await open(page, id); const files = [];
      for (const [label, tail] of [['35%', 't35'], ['End', 't100']]) {
        await page.click(`#clipBox .seg button:text-is("${label}")`); await page.waitForTimeout(400);
        const shot = await page.locator('.clipstage iframe').screenshot(), f = await save(page, 'clippng'); files.push(f.data);
        assert.match(f.name, new RegExp(`-${id}-${tail}\\.png$`)); assert.deepEqual([f.data.readUInt32BE(16), f.data.readUInt32BE(20)], [2560, 1440]);
        const r = await compare(page, f.data, shot); assert.ok(r.colors > 12, `${id} ${label}: only ${r.colors} colors`); assert.ok(r.apart < 6, `${id} ${label}: ${r.apart.toFixed(1)} away from the preview`);
      }
      assert.ok((await compare(page, files[0], files[1])).apart > 0.3, id + ': 35% and the end look the same');
      await page.click('#clipBox button:text-is("Close")');
    }
    assert.deepEqual(errors, []); await ctx.close();
  });

test('save a clip: a video that plays the whole lesson and holds the end, and a GIF with the same length', { timeout: 240000 }, async () => {
  const { ctx, page, errors } = await lab(); await page.selectOption('#examplePick', 'projectile'); await open(page, 'A');
  assert.deepEqual(await audit(page), []);
  const stage = await (await page.$('.clipstage iframe')).contentFrame(), secs = await stage.evaluate(() => window.lab.duration), video = await save(page, 'clipvideo', 120000), type = video.name.endsWith('.mp4') ? 'video/mp4' : 'video/webm';
  const v = await page.evaluate(async ([s, type]) => {
    const n = document.createElement('video'); n.muted = true; n.src = URL.createObjectURL(await (await fetch('data:' + type + ';base64,' + s)).blob());
    await new Promise((ok, bad) => { n.onloadeddata = ok; n.onerror = () => bad(new Error('the video does not open: ' + n.error.message)); });
    const c = new OffscreenCanvas(64, 36), x = c.getContext('2d', { willReadFrequently: true }), at = async t => { n.currentTime = t; await new Promise(r => { n.onseeked = r; }); x.drawImage(n, 0, 0, 64, 36); return [...x.getImageData(0, 0, 64, 36).data]; };
    const a = await at(0.05), b = await at(n.duration - 0.9), z = await at(n.duration - 0.05), far = (p, q) => p.reduce((d, k, i) => d + Math.abs(k - q[i]), 0) / p.length;
    return { duration: n.duration, w: n.videoWidth, h: n.videoHeight, moved: far(a, b), held: far(b, z) };
  }, [video.data.toString('base64'), type]);
  assert.deepEqual([v.w, v.h], [1280, 720]); assert.ok(Math.abs(v.duration - secs - 1) < 0.15, `${v.duration} s for a lesson of ${secs} s`);
  assert.ok(v.moved > 0.3 && v.held < v.moved, JSON.stringify(v));
  const gif = await save(page, 'clipgif', 120000), g = await page.evaluate(async s => {
    const d = new ImageDecoder({ type: 'image/gif', data: await (await fetch('data:image/gif;base64,' + s)).arrayBuffer() }); await d.tracks.ready; await d.completed; let us = 0; const n = d.tracks.selectedTrack.frameCount;
    for (let i = 0; i < n; i++) { const { image } = await d.decode({ frameIndex: i }); us += image.duration; image.close(); } return { n, s: us / 1e6, loops: d.tracks.selectedTrack.repetitionCount };
  }, gif.data.toString('base64'));
  assert.ok(g.n > secs * 5 && g.loops === Infinity, JSON.stringify(g)); assert.ok(Math.abs(g.s - secs - 1) < 0.35, `${g.s} s of GIF for ${secs} s`);
  // Stop keeps the dialog open and saves nothing
  let saved = 0; page.on('download', () => saved++); await page.click('[data-r=clipgif]'); await page.click('[data-r=clipstop]');
  await page.waitForFunction(() => /^Stopped/.test(document.querySelector('[data-r=clipnote]').textContent)); assert.equal(saved, 0);
  // the browser closes the box first and tells the page a moment later, so wait for the lesson inside it to be gone
  await page.keyboard.press('Escape'); await page.waitForFunction(() => !document.querySelector('#clipBox').open && !document.querySelector('.clipstage iframe'), null, { timeout: 5000 });
  assert.deepEqual(errors, []); await ctx.close();
});

test('Save image or clip says so when its script cannot load', async () => {
  const { ctx, page } = await lab('#eval-regression'); await page.route('**/clip.js', r => r.abort());
  await page.click('.pane[data-vid="A"] [data-r=clip]'); await page.waitForFunction(() => /couldn't load/.test(document.querySelector('[data-r=clipnote]').textContent));
  await page.unroute('**/clip.js'); await page.click('#clipBox button:text-is("Close")'); await open(page, 'A'); await ctx.close();
});
