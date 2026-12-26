// Shared helpers for the test suite: repo paths, a static server on a free port, and a Chromium launcher.
import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const read = p => fs.readFileSync(path.join(root, p), 'utf8');
export const json = p => JSON.parse(read(p));
export const exists = p => fs.existsSync(path.join(root, p));

export function startServer() {
  // Each suite owns its server. A successful fetch on a random port could belong to another suite.
  const proc = spawn(process.execPath, [path.join(root, 'scripts/serve.mjs'), '0'],
    { stdio: ['ignore', 'ignore', 'ignore', 'ipc'] });
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { proc.kill(); reject(new Error('server did not start')); }, 10000);
    const fail = error => { clearTimeout(timer); reject(error); };
    proc.once('error', fail);
    proc.once('exit', code => fail(new Error('server exited with code ' + code)));
    proc.once('message', ({ port }) => {
      clearTimeout(timer);
      const base = 'http://localhost:' + port;
      resolve({ base, cdn: base + '/.cdn/', close: () => proc.kill() });
    });
  });
}

// Outside Claude the lab's previews load libraries from lib/ beside the page first, then jsDelivr, then unpkg. Tests serve the
// page from .work/lab/ with lib/ linked to dist/lib, and point both CDNs at the local mirror. A test can drop lib/ (local: false)
// or point a CDN somewhere else (a missing folder plays a server that is down: Playwright's request routing does not see requests
// from the sandboxed preview frames, so blocking has to happen at the URL). Each `name` gets its own folder.
export function labUrlForTests(server, { primary = server.cdn, fallback = server.cdn, local = true, name } = {}) {
  const src = read('dist/vislab.html').replaceAll('https://cdn.jsdelivr.net/npm/', primary).replaceAll('https://unpkg.com/', fallback);
  const sub = name ? 'lab-' + name : 'lab', dir = path.join(root, '.work', sub); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'vislab.test.html'), src);
  // vendor/, gallery/, lib/ and the guides are resolved relative to the page, so link them next to it
  for (const d of ['vendor', 'gallery', 'lib', 'clip.js', 'README.md', 'AUTHORING.md', 'LIBRARIES.md']) {
    const l = path.join(dir, d); try { fs.unlinkSync(l); } catch (e) {}
    if (d !== 'lib' || local) fs.symlinkSync(path.join(root, 'dist', d), l);
  }
  return server.base + '/.work/' + sub + '/vislab.test.html';
}

export async function launch() {
  const { chromium } = await import('playwright');
  const exe = ['/opt/pw-browsers/chromium', process.env.CHROMIUM_PATH].find(p => p && fs.existsSync(p));
  return chromium.launch(Object.assign({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }, exe ? { executablePath: exe } : {}));
}

const readStatuses = page => page.$$eval('.pane', ns => ns.map(n => [n.dataset.vid, n.querySelector('[data-r=status]').innerText]));
// Pane statuses once every version has settled: a slower machine (a CI runner) takes longer to load libraries and run
// the check, so instead of trusting a fixed sleep this polls until no pane says Running or Generating (up to 30 s).
export async function statuses(page, timeout = 30000) {
  const t0 = Date.now(); let st = await readStatuses(page);
  while (Date.now() - t0 < timeout && (!st.length || st.some(([, s]) => s === '' || s === 'Running' || s === 'Generating'))) { await new Promise(r => setTimeout(r, 300)); st = await readStatuses(page); }
  return st;
}
export const sleep = ms => new Promise(r => setTimeout(r, ms));
// What each version's Problems list says, for an assertion message: "2 errors" alone does not say which errors.
export const problems = page => page.$$eval('.pane', ns => ns.map(n => [n.dataset.vid, [...n.querySelectorAll('[data-r=problems] li')].map(li => li.innerText.split('\n')[0].slice(0, 200))]).filter(([, list]) => list.length));

// Accessibility audit with axe-core (WCAG 2.1 A and AA plus best practices) of the page as it is now; the sandboxed preview
// frames are skipped (their content is the lesson's own drawing; the Text tab and the downloaded pages' text version cover it).
export async function audit(page) {
  // through the debugger, not a script tag, so a page with a strict content policy (the Studio) is audited as it is
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Runtime.evaluate', { expression: read('node_modules/axe-core/axe.min.js') }); await cdp.detach();
  return page.evaluate(async () => {
    const r = await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'], iframes: false });
    // CodeMirror's scroller holds a contenteditable that Tab reaches, which axe does not count as focusable content
    const vs = r.violations.map(v => v.id === 'scrollable-region-focusable' ? Object.assign({}, v, { nodes: v.nodes.filter(n => !/cm-scroller/.test(n.target.join(' '))) }) : v).filter(v => v.nodes.length);
    return vs.map(v => v.impact + ' ' + v.id + ': ' + v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(' | '));
  });
}

// A Studio project as the engine saves it: A passed, was scored and changed since, B failed, C is still being built, D has a picture too large to send.
export const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
export function studioProject(dir, n = 1, change = {}) {
  const id = '00000000-0000-4000-8000-' + String(n).padStart(12, '0'), rev = (k, pass, shot) => ({ n: k, pass, status: 'In 5, out 5', shot, phone: 'phone.png', checks: [{ label: 'Playback reaches the end', pass: true }, { label: 'Contrast and labels', pass }, { label: 'Not measured', pass: null }] });
  const job = { id, at: `2026-12-2${n}T10:00:00.000Z`, title: 'Project ' + n, request: { goal: 'Explain <b>it</b>', mode: 'claude' }, status: 'working', scoring: { by: 'A second Claude call that did not build them' }, bestFit: 'A', winner: 'A', notice: '', candidates: [
    { id: 'A', lib: 'svg', libName: 'SVG', form: 'flow map', why: 'Shows where it goes.', source: 'claude', status: 'ready', error: '', current: 2, revisions: [rev(1, true, 'a.png'), rev(2, true, 'a.png')], score: { total: 87, revision: 1, why: 'Clear <img src=x onerror=alert(1)>' } },
    { id: 'B', lib: 'd3', libName: 'D3', form: 'line chart', why: 'Shows change.', source: 'claude', status: 'failed', error: 'boom', current: 1, revisions: [rev(1, false, 'b.png')], score: null },
    { id: 'C', lib: 'story', libName: 'Story', form: '', why: 'Shows a journey.', source: 'claude', status: 'checking', error: '', current: null, revisions: [], score: null },
    { id: 'D', lib: 'svg', libName: 'SVG', form: 'bar chart', why: 'Compares.', source: 'table', status: 'ready', error: '', current: 1, revisions: [rev(1, true, 'd.png')], score: null }], ...change };
  for (const [shots, file, data] of [['A.2', 'a.png'], ['B.1', 'b.png'], ['D.1', 'd.png', Buffer.alloc(800000)], ['D.1', 'phone.png']]) {
    fs.mkdirSync(path.join(dir, id, 'shots', shots), { recursive: true }); fs.writeFileSync(path.join(dir, id, 'shots', shots, file), data || Buffer.from(PNG, 'base64'));
  }
  fs.writeFileSync(path.join(dir, id, 'job.json'), JSON.stringify(job)); return id;
}
