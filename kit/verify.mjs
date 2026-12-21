// Verify built visuals in headless Chromium: errors, model check, blank-canvas test, phone overflow, embed clipping,
// the text status line, and screenshots along the timeline and at each slider's extremes.
// Usage: node verify.mjs <outDir> <page1.html> [page2.html ...] [--audit | --audit=<part of a page's path>]
//   --audit adds an accessibility audit to each page's line (to the pages whose path holds the given text, when one is given):
//           axe-core's findings (when axe-core is installed), whether the first Tab stop is the text version, whether the text
//           version has content, whether every control is a Tab stop, and whether the page starts paused and still passes its
//           check under prefers-reduced-motion. It is reported as `audit` and does not change `pass`.
// Writes <outDir>/<name>/{t00,t35,t70,t100,phone,embedPhone,embedColumn}.png plus x-<param>-{min,max}.png (a slider at each end,
// or a choice-button group at its first and last button) and prints one JSON line per page. Exit code 1 when any page fails.
// A page passes when it is ready, has no errors, its check passes, the visual is not blank, no play bar shows without seek(),
// nothing overflows at phone width and (unless it is a --course page) it fits the standard embed without scrolling.
import fs from 'fs';
import path from 'path';
let chromium;
try { ({ chromium } = await import('playwright')); } catch (e) { console.error('Install Playwright first: npm i playwright'); process.exit(1); }
const argv = process.argv.slice(2);
const auditArg = argv.find(a => a === '--audit' || a.startsWith('--audit='));
const [outDir, ...pages] = argv.filter(a => a !== auditArg);
const audited = page => auditArg != null && (auditArg === '--audit' || page.includes(auditArg.slice('--audit='.length)));
let AXE = null;
if (auditArg) try { const { createRequire } = await import('module'); AXE = fs.readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8'); } catch (e) { console.error('axe-core is not installed (npm i axe-core): the audit runs without it'); }
const exe = ['/opt/pw-browsers/chromium', process.env.CHROMIUM_PATH].find(p => p && fs.existsSync(p));
const browser = await chromium.launch(Object.assign({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }, exe ? { executablePath: exe } : {}));
// The embed rule a course must use (kept identical in AUTHORING.md, the bake-off SKILL.md section 7 and the masterclass skill)
const EMBED_CSS = '.lab-embed{display:block;width:100%;aspect-ratio:16/10;min-height:680px;max-height:85vh;border:0}';
const EMBEDS = [{ tag: 'embedPhone', viewport: { width: 390, height: 844 }, column: null }, { tag: 'embedColumn', viewport: { width: 1440, height: 900 }, column: 560 }];
// A heavy 3D page on a busy machine (software rendering, several browsers on one runner) can take longer than Playwright's
// default to paint the frame a screenshot waits for: allow 90 s, and try once more before the page counts as failed.
const shot = async (target, opts = {}) => {
  try { return await target.screenshot({ timeout: 90000, ...opts }); }
  catch (e) { await new Promise(r => setTimeout(r, 1500)); return target.screenshot({ timeout: 90000, ...opts }); }
};
// The audit: what a keyboard or screen-reader user meets on the page. Structural items (skip link, text version, controls,
// reduced motion) come from the template and should hold for every page; axe's findings depend on what the renderer drew.
async function audit(url) {
  const out = { ok: false, axe: null, skipLink: null, text: null, controls: null, reducedMotion: null };
  const view = { width: 1000, height: 640 };
  const p = await browser.newPage({ viewport: view });
  try {
    await p.goto(url); await p.waitForTimeout(3500);
    await p.evaluate(() => window.__seekFrac && window.__seekFrac(1)); await p.waitForTimeout(500);   // the finished picture, paused
    if (AXE) {
      await p.addScriptTag({ content: AXE });
      out.axe = await p.evaluate(async () => (await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'] }))
        .violations.map(v => ({ id: v.id, impact: v.impact, nodes: v.nodes.length, where: v.nodes.slice(0, 2).map(n => n.target.join(' ').slice(0, 100)) })));
    }
    const want = await p.evaluate(() => [...document.querySelectorAll('#params input, #params button, #params select, #transport button, #transport input, #transport select')]
      .filter(e => e.offsetParent && !e.disabled).map((e, i) => (e.dataset.auditId = 'c' + i)));
    await p.evaluate(() => document.activeElement && document.activeElement.blur());
    await p.keyboard.press('Tab');
    out.skipLink = await p.evaluate(() => !!document.activeElement && document.activeElement.id === 'textLink');
    const seen = new Set();
    for (let i = 0; i < 400 && seen.size < want.length; i++) {
      await p.keyboard.press('Tab');
      const at = await p.evaluate(() => { const a = document.activeElement; return !a || a === document.body ? 'out' : a.id === 'textLink' ? 'wrapped' : (a.dataset && a.dataset.auditId) || ''; });
      if (at === 'out' || at === 'wrapped') break;
      if (at) seen.add(at);
    }
    out.controls = { total: want.length, reached: seen.size };
    await p.evaluate(() => document.getElementById('textLink').click()); await p.waitForTimeout(250);
    out.text = await p.evaluate(() => { const v = document.querySelector('.textview'), panel = document.getElementById('textPanel'), d = document.getElementById('courseText');
      return { open: d ? d.open : !!panel && !panel.hidden, chars: v ? v.innerText.trim().length : 0, steps: v ? v.querySelectorAll('ol li').length : 0 }; });
  } catch (e) { out.error = String(e.message || e).slice(0, 200); }
  await p.close();
  const ctx = await browser.newContext({ viewport: view, reducedMotion: 'reduce' });
  try {
    const q = await ctx.newPage(); await q.goto(url); await q.waitForTimeout(3500);
    out.reducedMotion = await q.evaluate(() => { const t = document.getElementById('transport'), play = document.getElementById('play'), bar = !!t && t.offsetHeight > 0;
      return { ready: !!window.__ready, paused: bar ? play.textContent !== 'Pause' : null, check: window.__check ? !!window.__check.pass : null, errors: (window.__errors || []).length }; });
  } catch (e) { out.error = String(e.message || e).slice(0, 200); }
  await ctx.close();
  const rm = out.reducedMotion;
  out.ok = !out.error && out.skipLink === true && !!out.text && out.text.open && out.text.chars > 0 && !!out.controls && out.controls.reached === out.controls.total
    && !!rm && rm.ready && rm.paused !== false && rm.check !== false && !rm.errors && !(out.axe || []).some(v => v.impact === 'serious' || v.impact === 'critical');
  return out;
}
let failed = 0;
for (const page of pages) {
  const name = path.basename(page, '.html'), dir = path.join(outDir, name);
  fs.mkdirSync(dir, { recursive: true });
  const p = await browser.newPage({ viewport: { width: 1000, height: 640 } });
  const consoleErrors = [];
  p.on('pageerror', e => consoleErrors.push(e.message));
  const url = page.startsWith('http') ? page : 'file://' + path.resolve(page);
  const started = performance.now(); await p.goto(url); const loadMs = Math.round(performance.now() - started); await p.waitForTimeout(3500);
  const st = await p.evaluate(() => ({ ready: !!window.__ready, check: window.__check || null, timeline: document.getElementById('transport').offsetHeight > 0,
    canSeek: !!(window.lab && typeof window.lab.seek === 'function'), status: window.__status || '', course: document.body.classList.contains('course'),
    params: (typeof SPEC !== 'undefined' && SPEC.params || []).map(q => ({ id: q.id, min: q.min, max: q.max, value: q.value })) }));
  const shots = [];
  for (const [f, tag] of [[0, 't00'], [0.35, 't35'], [0.7, 't70'], [1, 't100']]) {
    if (st.timeline || f === 0) { await p.evaluate(f => window.__seekFrac && window.__seekFrac(f), f); await p.waitForTimeout(700); const file = path.join(dir, tag + '.png'); await shot(p, { path: file }); shots.push(file); }
  }
  // Blank test: a screenshot of the visual area must show more than a couple of flat colors (works for WebGL too)
  const png = await shot(p.locator('#root'));
  const blank = await p.evaluate(async b64 => {
    const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
    const g = document.createElement('canvas'); g.width = g.height = 48; const x = g.getContext('2d'); x.drawImage(img, 0, 0, 48, 48);
    const d = x.getImageData(0, 0, 48, 48).data, seen = new Set();
    for (let i = 0; i < d.length; i += 4) seen.add((d[i] >> 4) << 8 | (d[i + 1] >> 4) << 4 | (d[i + 2] >> 4));
    return seen.size < 4;
  }, png.toString('base64'));
  // Extreme states: each control at its minimum and maximum (__setParams clicks the first or last choice button), at the end of the timeline, so the judge sees what a control does
  const extremes = [];
  if (st.ready && typeof st.params === 'object') for (const q of st.params) {
    for (const [v, tag] of [[q.min, 'min'], [q.max, 'max']]) {
      await p.evaluate(([id, v]) => { window.__setParams && window.__setParams({ [id]: v }); window.__seekFrac && window.__seekFrac(1); }, [q.id, v]); await p.waitForTimeout(600);
      const file = path.join(dir, 'x-' + q.id + '-' + tag + '.png'); await shot(p, { path: file }); shots.push(file);
      extremes.push({ param: q.id, value: v, check: await p.evaluate(() => window.__check && window.__check.pass), status: await p.evaluate(() => window.__status || '') });
    }
    await p.evaluate(([id, v]) => window.__setParams && window.__setParams({ [id]: v }), [q.id, q.value]);
  }
  const errorsAfter = await p.evaluate(() => window.__errors || []);
  await p.setViewportSize({ width: 420, height: 800 }); await p.waitForTimeout(600);
  const phone = path.join(dir, 'phone.png'); await shot(p, { path: phone }); shots.push(phone);
  const overflow = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
  await p.close();
  // Embed test: the page inside the standard embed, on a phone and in a 560 px column, must not scroll inside the frame.
  // Course pages are whole-page documents that scroll by design, so they are not embedded this way.
  const clipped = {};
  if (!st.course && fs.existsSync(page)) {
    const html = fs.readFileSync(page, 'utf8');
    for (const e of EMBEDS) {
      const host = await browser.newPage({ viewport: e.viewport });
      await host.setContent(`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;padding:16px}${EMBED_CSS}</style><div style="${e.column ? 'width:' + e.column + 'px;' : ''}max-width:100%"><iframe class="lab-embed" sandbox="allow-scripts" title="lab"></iframe></div>`);
      await host.evaluate(h => { document.querySelector('iframe').srcdoc = h; }, html);
      await host.waitForTimeout(3000);
      const fr = host.frames().find(f => f !== host.mainFrame());
      clipped[e.tag] = fr ? await fr.evaluate(() => { const d = document.documentElement; return d.scrollHeight > d.clientHeight + 4 || d.scrollWidth > d.clientWidth + 1; }).catch(() => true) : true;
      const file = path.join(dir, e.tag + '.png'); await shot(host, { path: file }); shots.push(file);
      await host.close();
    }
  }
  const bytes = fs.existsSync(page) ? fs.statSync(page).size : null;
  // A play bar on screen with no seek() behind it is a dead control (author CSS overriding [hidden], for example)
  const deadBar = st.timeline && !st.canSeek;
  // Chromium reports a benign warning when a ResizeObserver callback resizes its own target during a busy frame; it is not a page error
  const errors = errorsAfter.concat(consoleErrors).filter(e => !/ResizeObserver loop/.test(String(e)));
  // null for course pages (not embed-tested), else true when either embed scrolls; `embeds` says which
  const embedClipped = st.course || !Object.keys(clipped).length ? null : Object.values(clipped).some(Boolean);
  const pass = extremes.every(e => e.check !== false) && st.ready && !deadBar && !errors.length && (!st.check || st.check.pass) && !blank && !overflow && !embedClipped;
  if (!pass) failed++;
  const auditResult = audited(page) ? await audit(url) : undefined;
  console.log(JSON.stringify({ page: name, loadMs, pass, audit: auditResult, ready: st.ready, errors, check: st.check, timeline: st.timeline, deadBar, blank, overflow, embedClipped, embeds: clipped, status: st.status, extremes, kb: bytes && Math.round(bytes / 1024), shots }));
}
await browser.close();
process.exitCode = failed ? 1 : 0;
