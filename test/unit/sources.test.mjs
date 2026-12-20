import { rubric } from '../../kit/scoring.mjs';
// The single sources are well-formed and agree with each other.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { root, read, json } from '../helpers.mjs';

const libj = json('kit/libraries.json');
const ids = libj.libraries.map(l => l.id);

test('libraries.json: every library has the required fields', () => {
  for (const l of libj.libraries) {
    for (const k of ['id', 'name', 'dim', 'module', 'global', 'purpose', 'head', 'runtime', 'notes']) assert.ok(k in l, `${l.id} is missing ${k}`);
    assert.match(l.dim, /^(2D|3D|2D\/3D)$/);
    assert.ok(l.notes.length > 40, `${l.id} notes are too short`);
  }
  assert.equal(new Set(ids).size, ids.length, 'duplicate library ids');
});

test('libraries.json: comparisons reference known libraries and have a lesson line', () => {
  for (const c of libj.comparisons) {
    assert.ok(ids.includes(c.a) && ids.includes(c.b), `${c.kind} references an unknown library`);
    assert.notEqual(c.a, c.b);
    assert.ok(c.learn.length > 10 && c.when && c.kind);
  }
});

test('AUTHORING.md: every block the build reads is present and non-empty', () => {
  const doc = read('AUTHORING.md');
  for (const name of ['spec-rules', 'model-rules', 'check-rules', 'renderer-contract', 'look', 'phone', 'libraries', 'comparisons']) {
    const m = doc.match(new RegExp(`<!-- lab:${name} -->\\n([\\s\\S]*?)<!-- /lab -->`));
    assert.ok(m, `missing block ${name}`);
    assert.ok(m[1].trim().length > 20, `block ${name} is empty`);
  }
});

test('src/vislab.html: every build placeholder is present exactly once', () => {
  const src = read('src/vislab.html');
  for (const ph of ['/*@RFCSS@*/', '/*@LIBS@*/', '/*@STORY3D_KIT@*/', '/*@LOOK2D@*/', '/*@TEMPLATE@*/', '/*@LIBS_STORY3D_AND_RUNTIME@*/', '/*@STARTERS@*/', '/*@EXAMPLES@*/', '/*@PAIRS@*/', '@@SPEC_RULES@@', '@@RENDER_CONTRACT@@'])
    assert.equal(src.split(ph).length - 1, 1, ph);
});

test('examples: each built-in lesson has a lesson.json, model, check and one file per version', () => {
  for (const dir of ['projectile', 'rocket', 'pipeline', 'terms']) {
    const d = path.join(root, 'examples', dir);
    const ex = JSON.parse(fs.readFileSync(path.join(d, 'lesson.json'), 'utf8'));
    assert.ok(ex.constant && ex.spec && ex.versions.length >= 2, dir);
    for (const f of ['model.js', 'check.js', ...ex.versions.map(v => v.id.toLowerCase() + '.js')]) assert.ok(fs.existsSync(path.join(d, f)), `${dir}/${f}`);
    for (const v of ex.versions) assert.ok(ids.includes(v.lib), `${dir} version ${v.id} uses unknown library ${v.lib}`);
    assert.ok(!('modelCode' in ex.spec), `${dir}: modelCode belongs in model.js, not lesson.json`);
  }
});

test('gallery: gallery.json lists every item folder, and every item has the files the gallery build needs', () => {
  const gal = json('gallery/gallery.json');
  const folders = fs.readdirSync(path.join(root, 'gallery/items')).filter(f => fs.statSync(path.join(root, 'gallery/items', f)).isDirectory());
  for (const f of folders) assert.ok(gal.order.includes(f), `gallery.json does not list ${f}`);
  for (const slug of gal.order) {
    if (gal.refs[slug]) { assert.ok(fs.existsSync(path.join(root, 'examples', gal.refs[slug].example)), slug); continue; }
    const d = path.join(root, 'gallery/items', slug);
    assert.ok(fs.existsSync(d), `missing item folder ${slug}`);
    const meta = JSON.parse(fs.readFileSync(path.join(d, 'meta.json'), 'utf8'));
    assert.ok(meta.category && meta.title && meta.goal, `${slug}: meta needs category, title and goal`);
    for (const k of ['a', 'b', 'c', 'd', 'e', 'f']) if (meta[k]) {
      assert.ok(ids.includes(meta[k].lib), `${slug} ${k}: unknown library ${meta[k].lib}`);
      assert.ok(meta[k].explanation && meta[k].explanation.length > 60, `${slug} ${k}: explanation too short`);
      assert.ok(fs.existsSync(path.join(d, k + '.js')), `${slug}/${k}.js`);
    }
    assert.ok(meta.a && meta.b, `${slug}: a gallery lesson needs at least two versions`);
  }
});

test('chart forms: every gallery and example version names a form that is in the guide\'s forms table, and the page carries the vocabulary', () => {
  const guide = read('AUTHORING.md'), m = guide.match(/<!-- lab:forms -->\n([\s\S]*?)<!-- \/lab -->/);
  assert.ok(m, 'AUTHORING.md needs a <!-- lab:forms --> block');
  const rows = m[1].split('\n').filter(l => l.startsWith('| ') && !l.startsWith('| Form') && !l.startsWith('| ---')).map(l => l.split('|').slice(1, -1).map(c => c.trim()));
  const names = rows.map(r => r[0]);
  assert.ok(names.length >= 30, 'forms table is short');
  assert.equal(new Set(names).size, names.length, 'duplicate form names');
  for (const r of rows) assert.ok(r[1] && r[2], `form ${r[0]} needs a fit and a library list`);
  const gal = json('gallery/gallery.json'), used = new Set();
  for (const slug of gal.order) {
    if (gal.refs[slug]) continue;
    const meta = json(`gallery/items/${slug}/meta.json`);
    for (const k of ['a', 'b', 'c', 'd', 'e', 'f']) if (meta[k]) { assert.ok(meta[k].form, `${slug} ${k}: missing form`); assert.ok(names.includes(meta[k].form), `${slug} ${k}: form "${meta[k].form}" is not in the guide's forms table`); used.add(meta[k].form); }
  }
  for (const ex of fs.readdirSync(path.join(root, 'examples'))) {
    const lesson = json(`examples/${ex}/lesson.json`);
    for (const v of lesson.versions) { assert.ok(v.form, `${ex} ${v.id}: missing form`); assert.ok(names.includes(v.form), `${ex} ${v.id}: form "${v.form}" is not in the guide's forms table`); used.add(v.form); }
  }
  for (const r of rows) if (r[3] === 'planned' || r[3].startsWith('planned')) assert.ok(!used.has(r[0]), `form ${r[0]} is marked planned but a lesson uses it`);
  const page = read('dist/vislab.html');
  assert.ok(page.includes('Chart forms. Name the form each version should take'), 'the spec prompt carries the forms line');
  assert.ok(page.includes('Chart form names (use one of these for "form"'), 'the renderer prompt carries the form names');
  for (const n of ['Gantt timeline', 'swimlane', 'heatmap']) assert.ok(page.includes(n), n);
});

test('docs/SKILL.lesson-visual-bakeoff.md: every library is a contender with a notes row, and the kit files it names exist', () => {
  const skill = read('docs/SKILL.lesson-visual-bakeoff.md');
  const table = skill.slice(skill.indexOf('## 2. Choose three contenders'), skill.indexOf('## 3.'));
  const notes = skill.slice(skill.indexOf('Library notes (paste'), skill.indexOf('## 4.'));
  for (const id of ids) {
    assert.ok(table.includes('`' + id + '`'), `${id} is never offered as a contender`);
    assert.ok(notes.includes(`- **${id}**:`), `${id} has no library notes row`);
  }
  const setup = skill.slice(skill.indexOf('## 0.'), skill.indexOf('## 1.'));
  for (const f of fs.readdirSync(path.join(root, 'kit'))) assert.ok(setup.includes(f), `kit/${f} is not listed in the skill's setup section`);
  for (const f of fs.readdirSync(path.join(root, 'dist/examples'))) assert.ok(setup.includes(f), `examples/${f} is not listed in the skill's setup section`);
});

test('the page\'s scoring rubric is the bake-off skill\'s judge rubric (same criteria, weights summing to 100)', () => {
  assert.ok(read('dist/vislab.html').includes(read('kit/scoring.mjs').replaceAll('export ', '').trim()));
  assert.equal(rubric.reduce((t, r) => t + r.weight, 0), 100);
  const skill = read('docs/SKILL.lesson-visual-bakeoff.md');
  const rows = [...skill.matchAll(/^\| ([^|]+?) \| (\d+)% \| ([^|]+?) \|$/gm)].map(r => ({ label: r[1], weight: Number(r[2]), q: r[3] }));
  assert.equal(rows.length, rubric.length, 'judge table rows');
  rows.forEach((row, i) => { assert.equal(rubric[i].label, row.label); assert.equal(rubric[i].weight, row.weight); assert.equal(rubric[i].q, row.q); });
});

test('the embed rule is identical in verify.mjs, AUTHORING.md, README.md and the bake-off skill', () => {
  const m = read('kit/verify.mjs').match(/const EMBED_CSS = '([^']+)'/); assert.ok(m, 'EMBED_CSS in verify.mjs');
  for (const f of ['AUTHORING.md', 'README.md', 'docs/SKILL.lesson-visual-bakeoff.md']) assert.ok(read(f).includes(m[1]), `${f} does not carry the embed rule ${m[1]}`);
});

test('CI workflows: no ${{ }} inside a one-line { } mapping (the file would not parse and no job would start); jobs have room to finish', () => {
  const dir = path.join(root, '.github/workflows');
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.yml'))) {
    const src = fs.readFileSync(path.join(dir, f), 'utf8');
    for (const [i, line] of src.split('\n').entries()) assert.ok(!/:\s*\{[^}]*\$\{\{/.test(line), `${f}:${i + 1} puts an expression inside a one-line mapping; use block style`);
  }
  const t = fs.readFileSync(path.join(dir, 'test.yml'), 'utf8');
  assert.match(t, /key: gallery-lessons-\$\{\{ hashFiles\(/, 'the checked lessons are cached'); assert.match(t, /actions\/cache\/save@/, 'saved before the tests');
  for (const m of t.matchAll(/timeout-minutes: (\d+)/g)) assert.ok(Number(m[1]) >= 60, 'a job timeout under an hour cannot fit a gallery build');
  assert.match(fs.readFileSync(path.join(dir, 'pages.yml'), 'utf8'), /actions\/deploy-pages@/);
  // a lesson that runs out of time while four browsers share the runner gets a second, solo attempt (run 37521047038:
  // five 3D lessons timed out taking a screenshot); the retry must be one browser at a time, or it is the same attempt again
  for (const f of ['test.yml', 'pages.yml']) assert.match(fs.readFileSync(path.join(dir, f), 'utf8'), /if ! npm run build:gallery; then[\s\S]*?npm run build:gallery -- --jobs 1/, f + ': gallery build retries one at a time');
  assert.match(t, /if ! npm run test:gallery[^\n]*; then[\s\S]*?GALLERY_JOBS=1 npm run test:gallery/, 'gallery sweep retries one at a time');
  assert.match(t, /gallery-retry\.log/, 'the summary reads the second attempt');
});

test('no placeholder system names are left in the lessons (the pipeline example once said "Sourceprimary" and "deploytarget")', () => {
  const dirs = ['examples', 'gallery/items'].map(d => path.join(root, d));
  const files = dirs.flatMap(d => fs.readdirSync(d, { recursive: true }).map(f => path.join(d, String(f)))).filter(f => /\.(js|json)$/.test(f));
  for (const f of files) assert.doesNotMatch(fs.readFileSync(f, 'utf8'), /Sourceprimary|\bdeploytarget\b/, path.relative(root, f));
});

test('lesson renderers and the kit name only real border properties (a rename of "top" once left "border-chTop", and a browser drops what it does not know without a word)', () => {
  const real = new Set(['top', 'right', 'bottom', 'left', 'radius', 'color', 'width', 'style', 'collapse', 'spacing', 'box', 'block', 'inline', 'image']);
  const dirs = ['examples', 'gallery/items', 'kit'].map(d => path.join(root, d));
  const files = dirs.flatMap(d => fs.readdirSync(d, { recursive: true }).map(f => path.join(d, String(f)))).filter(f => /\.(js|mjs|html|css)$/.test(f));
  for (const f of files) for (const m of fs.readFileSync(f, 'utf8').matchAll(/(?<![\w-])border-([a-zA-Z]+)/g))
    assert.ok(real.has(m[1]), `${path.relative(root, f)}: border-${m[1]}`);
});

test('docs/ARCHITECTURE.md names every message of the preview frame protocol, and its Mermaid diagrams avoid the statement separator', () => {
  const doc = read('docs/ARCHITECTURE.md'), src = read('src/vislab.html');
  const h = src.slice(src.indexOf('const HARNESS'), src.indexOf('})();`;', src.indexOf('const HARNESS')));
  const types = new Set([...h.matchAll(/type:'(\w+)'/g), ...h.matchAll(/d\.type==='(\w+)'/g)].map(m => m[1]));
  assert.ok(types.size >= 15, 'found the protocol in the harness');
  for (const t of types) assert.ok(doc.includes('`' + t + '`'), `ARCHITECTURE.md does not describe the "${t}" message`);
  const diagrams = [...doc.matchAll(/```mermaid\n([\s\S]*?)```/g)].map(m => m[1]);
  assert.ok(diagrams.length >= 3, 'diagrams');
  for (const d of diagrams) assert.ok(!d.includes(';'), 'a ; inside a Mermaid diagram ends the statement (GitHub shows a parse error)');
});

test('scripts/ci_summary.mjs reports each failing test with its error and location, not its parent or stack', async () => {
  const { summarise } = await import('../../scripts/ci_summary.mjs');
  const tap = ['# Subtest: group', '    # Subtest: inner fails', '    not ok 1 - inner fails', '      ---', '      duration_ms: 3.2', "      location: '/repo/test/e2e/lab.test.mjs:40:3'", '      failureType: \'testCodeFailure\'', '      error: |-', '        Expected values to be strictly deep-equal:', "      name: 'AssertionError'", '      stack: |-', '        TestContext.<anonymous> (file:///x.mjs:4:69)', '      ...', 'not ok 1 - group', '  ---', "  error: '1 subtest failed'", '  ...', 'ok 2 - passes', '# tests 3', '# pass 1', '# fail 2'].join('\n');
  const md = summarise(tap);
  assert.match(md, /1 of 3 passed, 2 failed/);
  assert.match(md, /### ✗ inner fails/);
  assert.match(md, /lab\.test\.mjs:40:3/);
  assert.match(md, /strictly deep-equal/);
  assert.doesNotMatch(md, /### ✗ group/);
  assert.doesNotMatch(md, /TestContext/);
  const { annotations } = await import('../../scripts/ci_summary.mjs');
  const ann = annotations(tap);
  assert.equal(ann.length, 1); assert.match(ann[0], /^::error title=inner fails::.*lab\.test\.mjs:40:3.*%0A/);
});

test('the library guide covers the catalog and ships beside the Lab', () => {
  const guide = read('LIBRARIES.md');
  for (const {id} of libj.libraries) assert.ok(guide.includes('`'+id+'`'), id);
  assert.equal(read('dist/LIBRARIES.md'),guide);
  assert.ok(read('README.md').includes('](LIBRARIES.md)'));
  assert.ok(read('dist/vislab.html').includes('data-doc="LIBRARIES.md"'));
});

test("the README's Libraries table has a row for every library in the catalog", () => {
  // Hand-written (it says what each library is best for), so nothing regenerates it: Vega-Lite and ECharts were missing for five versions.
  const section = read('README.md').split('\n## Libraries\n')[1].split('\n---\n')[0];
  const rows = [...section.matchAll(/^\| (?!Library \||--- )([^|]+) \|/gm)].map(m => m[1]);
  for (const { id, name } of libj.libraries) assert.ok(rows.some(r => r.startsWith(name.split(' ')[0])), 'no README row for ' + id + ' (' + name + ')');
  assert.equal(rows.length, libj.libraries.length, 'README rows: ' + rows.join(' · '));
});
