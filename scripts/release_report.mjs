// The release report: what the slow checks measured, in one place.
// Usage: node scripts/release_report.mjs [--ollama]
// Reads what the gallery tests left in .work/gallery-results/ (run them first, see `npm run check:release`), runs the
// retrieval benchmark, and writes .work/release/report.json and .work/release/report.md. It measures and reports; it does
// not decide. Exit code 1 when a lesson is missing or stale, a version failed, or a benchmark run did not complete.
//   --ollama  also runs the semantic and hybrid retrieval modes (needs the local model the guide for 0.17 describes)
import fs from 'fs';
import path from 'path';
import { spawnSync } from 'child_process';
import { fileURLToPath } from 'url';
import { lessonHash } from './lesson_hash.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const json = p => JSON.parse(fs.readFileSync(path.join(root, p), 'utf8'));
const median = xs => { const s = xs.filter(x => typeof x === 'number').sort((a, b) => a - b); return s.length ? s[Math.floor((s.length - 1) / 2)] : null; };
const max = xs => xs.reduce((m, x) => typeof x === 'number' && (m === null || x > m) ? x : m, null);

// Pure: the report from the gallery's results. `results` and `offline` map a slug to the object its test wrote (or nothing);
// `expected` maps a slug to the fingerprint its files have now.
export function summarize({ slugs, results, offline, expected }) {
  const missing = [], stale = [], versions = [], off = [];
  for (const slug of slugs) {
    const r = results[slug];
    if (!r) { missing.push(slug); continue; }
    if (expected && expected.sweep[slug] !== r.hash) stale.push(slug);
    for (const [k, v] of Object.entries(r.versions)) {
      const pages = Object.fromEntries(['def', 'min', 'max'].map(tag => [tag, r.results.find(x => x.page === `${slug}__${k}.${tag}`)]));
      const d = pages.def || {};
      versions.push({ slug, version: k, lib: v.lib, form: v.form, composite: !!v.composition,
        pass: ['def', 'min', 'max'].every(tag => pages[tag] && pages[tag].pass && !pages[tag].overflow),
        failed: ['def', 'min', 'max'].filter(tag => !pages[tag] || !pages[tag].pass || pages[tag].overflow),
        kb: d.kb ?? null, loadMs: d.loadMs ?? null, audit: d.audit || null });
    }
    const o = offline[slug];
    if (o) { if (expected && expected.offline[slug] !== o.hash) stale.push(slug + ' (offline)'); for (const x of o.results) off.push({ slug, ...x }); }
  }
  const libs = [...new Set(versions.map(v => v.lib))].sort();
  const byLibrary = libs.map(lib => { const vs = versions.filter(v => v.lib === lib), os = off.filter(o => o.lib === lib);
    return { lib, versions: vs.length, passed: vs.filter(v => v.pass).length, medianKb: median(vs.map(v => v.kb)), maxKb: max(vs.map(v => v.kb)),
      medianLoadMs: median(vs.map(v => v.loadMs)), maxLoadMs: max(vs.map(v => v.loadMs)), medianOfflineKb: median(os.map(o => o.kb)) }; });
  const audited = versions.filter(v => v.audit);
  const why = a => [a.error && 'audit error', a.skipLink !== true && 'first Tab stop is not the text version', !(a.text && a.text.open && a.text.chars > 0) && 'text version is empty',
    !(a.controls && a.controls.reached === a.controls.total) && 'a control is not a Tab stop',
    !(a.reducedMotion && a.reducedMotion.ready && a.reducedMotion.paused !== false && a.reducedMotion.check !== false && !a.reducedMotion.errors) && 'reduced motion',
    ...(a.axe || []).filter(x => x.impact === 'serious' || x.impact === 'critical').map(x => 'axe ' + x.id)].filter(Boolean);
  const rules = {};
  for (const v of audited) for (const x of v.audit.axe || []) { const r = rules[x.id] ||= { id: x.id, impact: x.impact, versions: 0, nodes: 0 }; r.versions++; r.nodes += x.nodes; }
  const offlineOk = o => o.ready && o.pass && !o.errors.length && !o.network.length;
  return {
    gallery: { lessons: slugs.length, missing, stale, versions: versions.length, passed: versions.filter(v => v.pass).length,
      failed: versions.filter(v => !v.pass).map(v => `${v.slug} ${v.version.toUpperCase()} (${v.lib}): ${v.failed.join(', ')}`),
      composites: versions.filter(v => v.composite).length, forms: new Set(versions.map(v => v.form)).size, byLibrary },
    accessibility: { audited: audited.length, withAxe: audited.filter(v => v.audit.axe).length, passed: audited.filter(v => v.audit.ok).length,
      failed: audited.filter(v => !v.audit.ok).map(v => `${v.slug} ${v.version.toUpperCase()} (${v.lib}): ${why(v.audit).join('; ')}`),
      rules: Object.values(rules).sort((a, b) => b.versions - a.versions),
      textVersionMedianChars: median(audited.map(v => v.audit.text && v.audit.text.chars)) },
    offline: { versions: off.length, passed: off.filter(offlineOk).length,
      failed: off.filter(o => !offlineOk(o)).map(o => `${o.slug} ${o.version.toUpperCase()} (${o.lib}): ` + (o.network.length ? 'asked the network for ' + o.network[0] : o.errors[0] || (!o.ready ? 'not ready' : 'check failed'))),
      askedForWebFonts: off.filter(o => o.fonts).length, medianKb: median(off.map(o => o.kb)), maxKb: max(off.map(o => o.kb)) }
  };
}

const pct = x => x === null || x === undefined ? 'n/a' : (x * 100).toFixed(1) + '%';
export function markdown(report) {
  const g = report.gallery, a = report.accessibility, o = report.offline, out = [];
  out.push(`Measured ${report.at.slice(0, 10)} on ${report.machine}.`, '');
  out.push('| Check | Result |', '| --- | --- |');
  out.push(`| Gallery at defaults, minimum and maximum | ${g.passed} of ${g.versions} versions pass (${g.lessons} lessons, ${g.forms} forms, ${g.composites} compositions) |`);
  out.push(`| Offline, from disk with the network off | ${o.passed} of ${o.versions} versions pass; ${o.askedForWebFonts} asked for a web font and fell back |`);
  out.push(`| Accessibility audit of each version's page | ${a.passed} of ${a.audited} pass |`);
  for (const r of report.retrieval) out.push(`| Retrieval, ${r.dataset}, ${r.mode} | ` + (r.status === 'complete' ? `top choice ${pct(r.top1)}, recall at 3 ${pct(r.recallAt3)}, abstains correctly ${pct(r.abstentionAccuracy)}` : 'not run: ' + r.status) + ' |');
  out.push(`| Generation checks | ${report.generation.status} |`, `| Claude mode: data filled in, against drawing code | ${report.fill.status} |`, '');
  out.push('| Library | Versions | Page size, median (largest) | Load time, median (slowest) | Offline page, median |', '| --- | ---: | ---: | ---: | ---: |');
  for (const l of g.byLibrary) out.push(`| ${l.lib} | ${l.versions} | ${l.medianKb} KB (${l.maxKb}) | ${l.medianLoadMs} ms (${l.maxLoadMs}) | ${l.medianOfflineKb === null ? 'n/a' : l.medianOfflineKb + ' KB'} |`);
  out.push('');
  if (a.rules.length) { out.push('| axe rule | Impact | Versions | Elements |', '| --- | --- | ---: | ---: |'); for (const r of a.rules) out.push(`| ${r.id} | ${r.impact} | ${r.versions} | ${r.nodes} |`); out.push(''); }
  for (const [title, list] of [['Gallery failures', g.failed], ['Lessons with no results', g.missing], ['Lessons whose results are older than their files', g.stale], ['Offline failures', o.failed], ['Accessibility failures', a.failed]])
    if (list.length) { out.push(`**${title}**`, '', ...list.map(x => '- ' + x), ''); }
  return out.join('\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const gal = json('gallery/gallery.json'), slugs = gal.order.filter(s => !gal.refs[s]);
  const dir = path.join(root, '.work/gallery-results');
  const load = f => { try { return JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch (e) { return undefined; } };
  const common = ['test/helpers.mjs', 'scripts/lesson_hash.mjs'];
  const expected = { sweep: Object.fromEntries(slugs.map(s => [s, lessonHash(root, s, gal, ['test/gallery/gallery.test.mjs', ...common])])),
    offline: Object.fromEntries(slugs.map(s => [s, lessonHash(root, s, gal, ['test/gallery/offline.test.mjs', ...common])])) };
  const report = summarize({ slugs, expected, results: Object.fromEntries(slugs.map(s => [s, load(s + '.json')])), offline: Object.fromEntries(slugs.map(s => [s, load(s + '.offline.json')])) });
  report.retrieval = [];
  for (const [dataset, flag] of [['original 200', []], ['extension 40', ['--extension']]]) {
    const r = spawnSync(process.execPath, [path.join(root, 'bench/evaluate.mjs'), ...flag, ...(process.argv.includes('--ollama') ? ['--ollama'] : [])], { encoding: 'utf8' });
    let rows = []; try { rows = JSON.parse(r.stdout); } catch (e) { rows = [{ mode: 'keyword', status: 'failed to run' }]; }
    for (const row of rows) { const { groups, rows: details, ...rest } = row; report.retrieval.push({ ...rest, dataset, groups: groups && Object.fromEntries(Object.entries(groups).map(([k, m]) => [k, { count: m.count, top1: m.top1 }])) }); }
    if (!process.argv.includes('--ollama')) for (const mode of ['semantic', 'hybrid']) report.retrieval.push({ dataset, mode, status: 'needs a local embedding model (run with --ollama)' });
  }
  const gen = path.join(root, '.work/generation/report.json');
  report.generation = fs.existsSync(gen) ? JSON.parse(fs.readFileSync(gen, 'utf8')) : { status: 'not run: needs a model key outside claude.ai' };
  const fill = path.join(root, '.work/fill/report.json');
  report.fill = fs.existsSync(fill) ? JSON.parse(fs.readFileSync(fill, 'utf8')) : { status: 'not run: needs Claude' };
  report.at = new Date().toISOString();
  report.version = json('package.json').version;
  report.machine = `${(await import('os')).cpus().length} CPUs, ${process.platform}, Node ${process.versions.node}`;
  const out = path.join(root, '.work/release'); fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2));
  fs.writeFileSync(path.join(out, 'report.md'), markdown(report) + '\n');
  console.log(markdown(report));
  const g = report.gallery;
  if (g.missing.length || g.stale.length || g.failed.length || report.offline.failed.length || report.retrieval.some(r => r.mode === 'keyword' && r.status !== 'complete')) process.exitCode = 1;
}
