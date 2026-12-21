// Check a lesson exported from the lab the way gallery lessons are checked, before anyone publishes it.
// Usage: node scripts/verify_lesson.mjs <file.lesson.json> [--out dir]      (npm run verify-lesson -- file.lesson.json)
// Each version is built with the toolkit (libraries inside the page, read from .cdn/ after `npm run mirror`, else downloaded)
// and opened in headless Chromium by kit/verify.mjs with the accessibility audit: errors, the model check at the defaults
// and at each control's minimum and maximum, a blank picture, phone overflow, the standard embed, and the audit.
// Prints one line per version and exits 1 when a version fails verify or its audit. Screenshots stay in <out>/shots.
import fs from 'fs';
import os from 'os';
import path from 'path';
import { spawnSync } from 'child_process';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2), file = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--out');
if (!file) { console.error('Usage: node scripts/verify_lesson.mjs <file.lesson.json> [--out dir]'); process.exit(2); }
const lesson = JSON.parse(fs.readFileSync(file, 'utf8')).lesson;
if (!lesson || !Array.isArray(lesson.versions) || !lesson.versions.length) { console.error('verify-lesson: ' + file + ' holds no lesson with versions (export it from the lab with Export lesson).'); process.exit(2); }
const out = args.includes('--out') ? path.resolve(args[args.indexOf('--out') + 1]) : fs.mkdtempSync(path.join(os.tmpdir(), 'verify-lesson-'));
const mirror = path.join(root, '.cdn'), pages = [];
for (const v of lesson.versions) {
  const dir = path.join(out, v.id); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const b = spawnSync(process.execPath, [path.join(root, 'kit/build.mjs'), '--lesson', file, v.id, dir, '--offline', ...(fs.existsSync(mirror) ? ['--libdir', mirror] : [])], { encoding: 'utf8' });
  const html = b.status === 0 && fs.readdirSync(dir).find(f => f.endsWith('.html'));
  if (!html) { console.log(`${v.id} (${v.lib}): did not build: ${(b.stderr || b.stdout).trim().split('\n').pop()}`); process.exitCode = 1; continue; }
  const page = path.join(out, v.id + '.html'); fs.renameSync(path.join(dir, html), page); fs.rmSync(dir, { recursive: true, force: true }); pages.push([v, page]);
}
if (pages.length) {
  const r = spawnSync(process.execPath, [path.join(root, 'kit/verify.mjs'), path.join(out, 'shots'), ...pages.map(p => p[1]), '--audit'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const results = r.stdout.split('\n').filter(l => l.startsWith('{')).map(l => JSON.parse(l));
  for (const [v, page] of pages) {
    const x = results.find(y => y.page === path.basename(page, '.html'));
    if (!x) { console.log(`${v.id} (${v.lib}): no result from verify: ${r.stderr.trim().split('\n').pop()}`); process.exitCode = 1; continue; }
    const a = x.audit || {}, why = [];
    if (!x.pass) why.push(x.errors[0] || (x.blank ? 'blank picture' : x.overflow ? 'overflows at phone width' : x.embedClipped ? 'scrolls inside the standard embed' : x.check && !x.check.pass ? 'check failed: ' + x.check.detail : 'a control fails at its minimum or maximum'));
    if (!a.ok) why.push('audit: ' + [a.skipLink !== true && 'first Tab stop is not the text version', !(a.text && a.text.chars) && 'empty text version',
      a.controls && a.controls.reached !== a.controls.total && 'a control is not a Tab stop', a.reducedMotion && a.reducedMotion.paused === false && 'plays under reduced motion',
      ...(a.axe || []).filter(f => f.impact === 'serious' || f.impact === 'critical').map(f => `${f.id} (${f.where[0]})`)].filter(Boolean).join('; '));
    console.log(`${v.id} (${v.lib}): ${why.length ? 'FAILED: ' + why.join(' | ') : 'passed'} · ${x.kb} KB`);
    if (why.length) process.exitCode = 1;
  }
}
console.log('pages and screenshots: ' + out);
