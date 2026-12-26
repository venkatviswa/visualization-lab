// The build is reproducible and the built page carries what the sources say.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { spawnSync } from 'child_process';
import { root, read, json } from '../helpers.mjs';

const build = () => { const r = spawnSync(process.execPath, [path.join(root, 'scripts/build.mjs')], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); };

test('build runs and is deterministic', () => {
  build(); const a = read('dist/vislab.html');
  build(); const b = read('dist/vislab.html');
  assert.equal(a, b, 'two builds produced different pages');
});

// Two budgets instead of one ceiling, so a failure says which half grew. The hand-written page is src/vislab.html; the
// build then inlines the kit, the built-in examples and the opener lesson (dist/page-parts.json lists each part's size).
// Both budgets are tripwires against accidental bloat, not hard limits: raise one on purpose, with the reason in the commit.
const SOURCE_BUDGET = 175000, PAGE_BUDGET = 520000;
test('page size: the hand-written source and the built page stay inside their budgets, and the build reports every inlined part', () => {
  const src = read('src/vislab.html').length, built = read('dist/vislab.html').length, parts = json('dist/page-parts.json');
  const biggest = Object.entries(parts.inlined).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, v]) => `${k} ${v}`).join(', ');
  assert.equal(parts.source, src, 'page-parts.json: source size');
  assert.equal(parts.page, built, 'page-parts.json: page size');
  assert.ok(Object.keys(parts.inlined).length >= 15 && parts.inlined.EXAMPLES > 0 && parts.inlined.OPENER > 0, 'every placeholder is reported');
  assert.ok(src > 100000 && src < SOURCE_BUDGET, `src/vislab.html is ${src} characters (budget ${SOURCE_BUDGET})`);
  assert.ok(built > 150000 && built < PAGE_BUDGET, `the built page is ${built} characters (budget ${PAGE_BUDGET}); the largest inlined parts are ${biggest}`);
});

const page = () => read('dist/vislab.html');

test('built page: a complete document on its own (doctype, language, viewport, no body margin, hidden parts stay hidden), not a fragment that relies on the Claude viewer', () => {
  const src = page();
  assert.match(src, /^<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1">\n/);
  assert.match(src, /<\/head>\n<body>\n/);
  assert.match(src, /<\/script>\n<\/body>\n<\/html>\n$/);
  assert.match(src, /\nbody\{margin:0;/, 'the page resets the body margin itself');
  assert.match(src, /\n\[hidden\]:not\(\.frame\)\{display:none!important\}/, 'a class that sets display must not un-hide a hidden element');
});
const scripts = () => [...page().matchAll(/<script(?![^>]*(type="text\/plain"|importmap|type="module"))[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[2]);

test('built page: declares UTF-8 within its first 1024 bytes, so a file or a static host (GitHub Pages) shows no garbled characters', () => {
  assert.match(page().slice(0, 1024), /<meta charset="utf-8">/i);
});

test('built page: previews have a fallback library server and say plainly when a library cannot load', () => {
  const src = page();
  assert.ok(src.includes('https://unpkg.com/'), 'fallback server');
  assert.ok(src.includes("type:'libload'"), 'the preview harness reports library load failures');
  assert.ok(src.includes('data-r": "retry"') || src.includes("\"data-r\": \"retry\""), 'Retry button');
});

test('built page: every inline script parses', () => {
  for (const s of scripts()) new Function(s);
  assert.ok(!/\/\*@[A-Z0-9_]+@\*\/|@@[A-Z_]+@@/.test(page()), 'placeholder left in the page');
});

test('built page: the gallery count the header and empty state show is the number of lessons in gallery.json, and the four examples are in the picker', () => {
  const n = json('gallery/gallery.json').order.length;
  assert.ok(page().includes('const GALLERY_COUNT = ' + n + ';'), 'GALLERY_COUNT');
  for (const k of ['projectile', 'rocket', 'pipeline', 'terms']) assert.ok(page().includes('<option value="' + k + '">'), k + ' in the example picker');
  assert.ok(!page().includes('id="btnExample"'), 'the old example buttons are gone');
});

// Evaluate the data section of the page (STARTERS through the built-in examples) without a DOM
const dataSection = () => {
  const src = page(), a = src.indexOf('const STARTERS = ['), b = src.indexOf('const HARNESS');
  const ctx = {}; vm.createContext(ctx);
  vm.runInContext(src.slice(a, b) + ';this.OUT = { STARTERS, EXAMPLE, ROCKET, PIPELINE, TERMS, OPENER, OPENER_SLUG };', ctx);
  return ctx.OUT;
};

test('built page: built-in lessons match the files in examples/', () => {
  const out = dataSection();
  for (const [name, dir] of [['EXAMPLE', 'projectile'], ['ROCKET', 'rocket'], ['PIPELINE', 'pipeline'], ['TERMS', 'terms']]) {
    const ex = json(`examples/${dir}/lesson.json`);
    assert.equal(out[name].spec.title, ex.spec.title);
    assert.equal(out[name].spec.modelCode.trim(), read(`examples/${dir}/model.js`).trim());
    assert.deepEqual([...out[name].versions.map(v => v.lib)], ex.versions.map(v => v.lib));
    for (const v of out[name].versions) assert.equal(v.code.trim(), read(`examples/${dir}/${v.id.toLowerCase()}.js`).trim());
  }
});

test('built page: the opener is the gallery lesson gallery.json names, inlined with its spec, forms and renderers', () => {
  const g = json('gallery/gallery.json'), out = dataSection();
  assert.ok(g.order.includes(g.opener) && !g.refs[g.opener], 'opener is a gallery lesson, not a built-in example');
  assert.equal(out.OPENER_SLUG, g.opener);
  const d = `gallery/items/${g.opener}/`, meta = json(d + 'meta.json'), spec = json(d + 'spec.json');
  assert.equal(out.OPENER.goal, meta.goal);
  assert.equal(out.OPENER.spec.title, spec.title);
  assert.equal(out.OPENER.spec.modelCode, spec.modelCode);
  assert.ok(!('expectAtDefaults' in out.OPENER.spec), 'toolkit-only fields stay out of the page');
  const keys = ['a', 'b', 'c', 'd', 'e', 'f'].filter(k => meta[k]);
  assert.equal(JSON.stringify(out.OPENER.versions.map(v => [v.id, v.lib, v.form])), JSON.stringify(keys.map(k => [k.toUpperCase(), meta[k].lib, meta[k].form])));   // stringified: vm arrays are from another realm
  for (const v of out.OPENER.versions) assert.equal(v.code, read(d + v.id.toLowerCase() + '.js'));
});

test('built page: library list, runtime notes and pairs come from libraries.json', () => {
  const libj = json('kit/libraries.json'), src = page();
  const a = src.indexOf('const JSD ='), b = src.indexOf('const LIB_IDS');
  const ctx = {}; vm.createContext(ctx);
  vm.runInContext(src.slice(a, b) + ';this.OUT = { LIBS, RUNTIME };', ctx);
  assert.deepEqual([...Object.keys(ctx.OUT.LIBS)].sort(), libj.libraries.map(l => l.id).sort());
  for (const l of libj.libraries) { assert.equal(ctx.OUT.LIBS[l.id].notes, l.notes, l.id); assert.equal(ctx.OUT.RUNTIME[l.id], l.runtime, l.id); }
  const pm = src.match(/const PAIRS = (\[[\s\S]*?\n\]);/); assert.ok(pm);
  const pairs = JSON.parse(pm[1]);
  assert.deepEqual(pairs.map(p => [p.a, p.b]), libj.comparisons.map(c => [c.a, c.b]));
});

test('built page: prompts contain the rules from AUTHORING.md', () => {
  const src = page(), doc = read('AUTHORING.md');
  const firstLine = name => doc.match(new RegExp(`<!-- lab:${name} -->\\n([^\\n]+)`))[1].replace(/`/g, '\\`');
  const spec = src.slice(src.indexOf('const SPEC_PROMPT'), src.indexOf('function renderPrompt'));
  const render = src.slice(src.indexOf('function renderPrompt'), src.indexOf('let specBusy'));
  for (const n of ['spec-rules', 'model-rules', 'check-rules']) assert.ok(spec.includes(firstLine(n)), `spec prompt lacks ${n}`);
  for (const n of ['renderer-contract', 'look', 'phone']) assert.ok(render.includes(firstLine(n)), `renderer prompt lacks ${n}`);
  for (const l of json('kit/libraries.json').libraries) assert.ok(spec.includes(`${l.id} (${l.purpose})`), `spec prompt lacks library ${l.id}`);
});

test('docs: generated tables match libraries.json', () => {
  const libj = json('kit/libraries.json');
  const table = read('AUTHORING.md').match(/<!-- lab:libraries -->\n([\s\S]*?)<!-- \/lab -->/)[1];
  for (const l of libj.libraries) assert.ok(table.includes('| `' + l.id + '` |'), 'library table lacks ' + l.id);
  for (const f of ['README.md', 'AUTHORING.md']) {
    const t = read(f).match(/<!-- lab:comparisons -->\n([\s\S]*?)<!-- \/lab -->/)[1];
    for (const c of libj.comparisons) assert.ok(t.includes(c.kind), `${f} comparisons table lacks ${c.kind}`);
  }
  const trios = read('docs/SKILL.lesson-visual-bakeoff.md').match(/<!-- lab:trios -->\n([\s\S]*?)<!-- \/lab -->/)[1];
  assert.equal(trios.split('\n').filter(l => l.startsWith('| ') && !l.startsWith('| Concept') && !l.startsWith('| ---')).length, libj.trios.length, 'one trio row per libraries.json trio');
  for (const t of libj.trios) assert.ok(trios.includes('| ' + t.concept + ' |'), 'trio table lacks ' + t.concept);
});

test('dist: toolkit and examples are published next to the page', () => {
  for (const f of ['dist/kit/build.mjs', 'dist/kit/verify.mjs', 'dist/kit/check_spec.mjs', 'dist/kit/template.html', 'dist/kit/story3d_kit.js', 'dist/kit/libraries.json', 'dist/clip.js', 'dist/vendor/codemirror.min.js', 'dist/examples/rocket.spec.json', 'dist/README.md', 'dist/AUTHORING.md'])
    assert.ok(fs.existsSync(path.join(root, f)), f);
});

test('dist/lib: every library file the lessons load is there, as plain text (no raw control characters or U+FFFD, which some hosts refuse)', () => {
  const dir = path.join(root, 'dist/lib');
  if (!fs.existsSync(dir)) return;   // no mirror here: the build skipped lib/ with a warning
  const files = JSON.parse(read('kit/libraries.json')).libraries.flatMap(l => [...(l.head || '').matchAll(/\{\{CDN\}\}([^"'\s}]+)/g)].map(m => m[1]).filter(f => !f.endsWith('/')));
  for (const f of files) {
    const t = fs.readFileSync(path.join(dir, f), 'utf8');
    assert.ok(!/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffd]/.test(t), f + ' has a raw control character or U+FFFD');
  }
});

test('p5 loads without asking the network for its translations, and fetch is back for the lesson', async () => {
  // p5 2 fetches two translation files in the microtasks after its script runs. This stand-in does the same.
  const { head } = json('kit/libraries.json').libraries.find(l => l.id === 'p5');
  const asked = [], fetch = u => { asked.push(u); return Promise.resolve({}); };
  const page = vm.createContext({ fetch, Promise, Error }); page.window = page;
  const library = "Promise.resolve().then(() => fetch('./en-US.json')).catch(() => fetch('https://cdn/translations/en-US/extracted.json')).catch(() => {})";
  const scripts = [...head.matchAll(/<script( src="[^"]+")?>([\s\S]*?)<\/script>/g)].map(m => m[1] ? library : m[2]);
  assert.equal(scripts.filter(s => s === library).length, 1);
  for (const s of scripts) { vm.runInContext(s, page); await new Promise(r => setImmediate(r)); }
  assert.deepEqual(asked, []);
  assert.equal(page.fetch, fetch);
  assert.ok(!('__fetch' in page));
});
