// Slow: every gallery lesson, every version, built with `build.mjs --offline` (the library files inside the page) and opened
// from disk in Chromium with the network switched off. A version passes when it is ready, reports no errors, its check
// passes and it asked the network for nothing. A request for a web font is counted apart: the page falls back to a system
// font, so it is reported, not failed. Run with `npm run test:gallery`; GALLERY_ONLY=slug,slug limits it.
// Like the sweep beside it, a lesson that passed with exactly the same inputs is skipped (GALLERY_FORCE=1 checks everything),
// and each lesson that runs leaves its results in .work/gallery-results/<slug>.offline.json for scripts/release_report.mjs.
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { spawnSync } from 'child_process';
import { root, json, launch, sleep } from '../helpers.mjs';
import { lessonHash } from '../../scripts/lesson_hash.mjs';

let browser;
before(async () => { browser = await launch(); });
after(() => browser && browser.close());

const gal = json('gallery/gallery.json');
const slugs = gal.order.filter(s => !gal.refs[s]).filter(s => !process.env.GALLERY_ONLY || process.env.GALLERY_ONLY.split(',').includes(s));
const work = path.join(root, '.work/gallery-offline'); fs.rmSync(work, { recursive: true, force: true }); fs.mkdirSync(work, { recursive: true });
const passedDir = path.join(root, '.work/gallery-passed'); fs.mkdirSync(passedDir, { recursive: true });
const resultsDir = path.join(root, '.work/gallery-results'); fs.mkdirSync(resultsDir, { recursive: true });
const kit = f => path.join(root, 'kit', f);
const slow = new Set(['plotly', 'story3d', 'three', 'echarts', 'vegalite']);

describe('gallery offline', () => {
for (const slug of slugs) {
  const hash = lessonHash(root, slug, gal, ['test/gallery/offline.test.mjs', 'test/helpers.mjs', 'scripts/lesson_hash.mjs']);
  const record = path.join(passedDir, `${slug}.offline.${hash}`);
  it(`gallery ${slug}: every version runs from disk with the network switched off`, async t => {
    if (!process.env.GALLERY_FORCE && fs.existsSync(record)) { t.skip('passed with these inputs on ' + fs.readFileSync(record, 'utf8').trim()); return; }
    const d = path.join(root, 'gallery/items', slug), meta = json(`gallery/items/${slug}/meta.json`);
    const results = [];
    for (const k of ['a', 'b', 'c', 'd', 'e', 'f']) if (meta[k]) {
      const lib = meta[k].lib, out = path.join(work, `${slug}__${k}.html`);
      const extra = lib === 'story3d' ? ['--kit', kit('story3d_kit.js')] : lib === 'reactflow' ? ['--rfcss', kit('reactflow.css')] : [];
      if (meta[k].composition) { const config = out + '.composition.json'; fs.writeFileSync(config, JSON.stringify(meta[k].composition)); extra.push('--composition', config); }
      const r = spawnSync(process.execPath, [kit('build.mjs'), path.join(d, 'spec.json'), path.join(d, k + '.js'), lib, 'studio', out, '--offline', '--libdir', path.join(root, '.cdn'), ...extra], { encoding: 'utf8' });
      assert.equal(r.status, 0, `${slug} ${k}: ${r.stderr}${r.stdout}`);
      const ctx = await browser.newContext({ viewport: { width: 900, height: 640 } });
      const net = [], fonts = [];
      await ctx.route(/^https?:/, q => { const u = q.request().url(); (/fonts\.(googleapis|gstatic)\.com/.test(u) ? fonts : net).push(u.slice(0, 160)); q.abort(); });
      const page = await ctx.newPage(); const pe = []; page.on('pageerror', e => pe.push(e.message));
      await page.goto('file://' + out);
      // ready as soon as the page says so, up to 20 s (a 3D page under software rendering is slow), then let its first frames run
      const t0 = Date.now(); while (Date.now() - t0 < 20000 && !(await page.evaluate(() => !!window.__ready).catch(() => false))) await sleep(250);
      await sleep(slow.has(lib) ? 2500 : 1200);
      const st = await page.evaluate(() => ({ ready: !!window.__ready, errors: (window.__errors || []).map(String), pass: !!(window.__check && window.__check.pass) }));
      await ctx.close();
      results.push({ version: k, lib, composition: meta[k].composition ? meta[k].composition.id || true : null, kb: Math.round(fs.statSync(out).size / 1024),
        ready: st.ready, pass: st.pass, errors: st.errors.concat(pe).filter(e => !/ResizeObserver loop/.test(e)), network: net, fonts: fonts.length });
    }
    fs.writeFileSync(path.join(resultsDir, slug + '.offline.json'), JSON.stringify({ slug, hash, at: new Date().toISOString(), results }));
    assert.deepEqual(results.filter(x => !x.ready || !x.pass || x.errors.length || x.network.length).map(x => `${x.version} (${x.lib}): ` + JSON.stringify({ ready: x.ready, pass: x.pass, errors: x.errors, network: x.network })), []);
    for (const f of fs.readdirSync(passedDir)) if (f.startsWith(slug + '.offline.')) fs.rmSync(path.join(passedDir, f));
    fs.writeFileSync(record, new Date().toISOString() + '\n');
  });
}
});
