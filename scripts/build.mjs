#!/usr/bin/env node
// Assemble dist/vislab.html from src/, kit/, examples/ and the docs, and regenerate the generated doc tables.
// Single sources: AUTHORING.md (rules in <!-- lab:* --> blocks), kit/libraries.json (libraries, comparisons, trios),
// examples/*/ (built-in lessons), kit/story3d_kit.js, kit/reactflow.css, src/starters.json.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { dataLesson } from '../kit/builders.mjs';
import { createPlanner, inputSchema } from '../kit/composition.mjs';
import { libraryFiles } from './libfiles.mjs';
import { BUILT_IN, TOOLKIT_EXAMPLES, KIT_FILES } from './skill_files.mjs';
import { noticesMarkdown } from './notices.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const esc = s => String(s).replace(/<\/script/gi, '<\\/script');
const js = v => JSON.stringify(v).replace(/<\//g, '<\\/');
// A JS template literal whose {{CDN}} becomes the page's JSD constant
const tpl = s => '`' + s.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${').replaceAll('{{CDN}}', '${JSD}').replace(/<\/script>/g, '<\\/script>') + '`';
const inLiteral = s => s.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${');

const libj = JSON.parse(read('kit/libraries.json'));
const { catalog } = createPlanner(libj);
const libs = libj.libraries, comps = libj.comparisons;
let doc = read('AUTHORING.md');
let readme = read('README.md');
const block = name => {
  const m = doc.match(new RegExp(`<!-- lab:${name} -->\\n([\\s\\S]*?)<!-- /lab -->`));
  if (!m) throw new Error('AUTHORING.md is missing the <!-- lab:' + name + ' --> block');
  return m[1].trim();
};
const setBlock = (text, name, body) => text.replace(new RegExp(`(<!-- lab:${name} -->\\n)[\\s\\S]*?(<!-- /lab -->)`), (_, a, b) => a + body + '\n' + b);

// ---- generated doc tables
const names = Object.fromEntries(libs.map(l => [l.id, l.name]));
const cell = s => String(s).replace(/\|/g, '\\|').replace(/\n/g, ' ');
const libTable = ['| id | Library | View | Global | Purpose | Notes and traps |', '| --- | --- | --- | --- | --- | --- |',
  ...libs.map(l => `| \`${l.id}\` | ${l.name} | ${l.dim} | ${cell(l.global)} | ${cell(l.purpose)} | ${cell(l.notes)} |`)].join('\n');
const compTable = ['| Concept | Version A | Version B | What it teaches |', '| --- | --- | --- | --- |',
  ...comps.map(c => `| ${c.kind} | ${names[c.a]} | ${names[c.b]} | ${c.learn} |`)].join('\n');
doc = setBlock(setBlock(doc, 'libraries', libTable), 'comparisons', compTable);
readme = setBlock(readme, 'comparisons', compTable);
fs.writeFileSync(path.join(root, 'AUTHORING.md'), doc);
fs.writeFileSync(path.join(root, 'README.md'), readme);
// The bake-off skill's default contenders (libraries.json "trios"), in docs/SKILL.lesson-visual-bakeoff.md section 2
const pick = p => p.alt.map(a => { if (!names[a.id]) throw new Error('libraries.json trios: unknown library ' + a.id); return '`' + a.id + '`' + (a.as ? ' (' + a.as + ')' : ''); }).join(' or ');
const trioTable = ['| Concept | Default trio |', '| --- | --- |', ...libj.trios.map(t => `| ${cell(t.concept)} | ${cell(t.picks.map(pick).join(', '))} |`)].join('\n');
const roleTable = ['| Role | Component | Compatible primary IDs |', '| --- | --- | --- |',
  ...Object.entries(catalog.roles).flatMap(([role, parts]) => Object.entries(parts).map(([name, part]) =>
    '| ' + role + ' | ' + name + ' | ' + (part.for === '*' ? 'All' : part.for.join(', ')) + ' |'))].join('\n');
const skillDoc = setBlock(read('docs/SKILL.lesson-visual-bakeoff.md'), 'composition', roleTable);
if (!skillDoc.includes('<!-- lab:composition -->')) throw new Error('Missing skill composition table');
if (!skillDoc.includes('<!-- lab:trios -->')) throw new Error('docs/SKILL.lesson-visual-bakeoff.md is missing the <!-- lab:trios --> block');
fs.writeFileSync(path.join(root, 'docs/SKILL.lesson-visual-bakeoff.md'), setBlock(skillDoc, 'trios', trioTable));

// ---- page pieces
const plain = libs.filter(l => l.id !== 'story3d');
const LIBS = 'const LIBS = {\n' + plain.map(l => `  ${l.id}: { name: ${js(l.name)}, dim: ${js(l.dim)}, module: ${l.module},\n    head: ${l.head ? tpl(l.head) : '""'},\n    notes: ${js(l.notes)} }`).join(',\n') + '\n};\n// Generated from kit/libraries.json by scripts/build.mjs.\n';
const s3 = libs.find(l => l.id === 'story3d');
const [pre, post] = s3.head.replace('{{THREE_HEAD}}', '').split('{{STORY3D_KIT}}');
const STORY3D = `LIBS.story3d = { name: ${js(s3.name)}, dim: ${js(s3.dim)}, module: true,\n  head: LIBS.three.head + ${tpl(pre)} + STORY3D_KIT + ${tpl(post)},\n  notes: ${js(s3.notes)} };\n`
  + 'const RUNTIME = {\n' + libs.map(l => `  ${l.id}: ${js(l.runtime)}`).join(',\n') + '\n};\n';
const KIT = 'const STORY3D_KIT = ' + js(read('kit/story3d_kit.js')) + ';';
const STARTERS = 'const STARTERS = ' + JSON.stringify(JSON.parse(read('src/starters.json')), null, 2) + ';\n';
const PAIRS = 'const PAIRS = ' + JSON.stringify(comps.map(({ when, ...c }) => c), null, 2) + ';\n// Generated from kit/libraries.json ("comparisons").\n';

const EXAMPLES = BUILT_IN.map(dir => {
  const d = 'examples/' + dir + '/';
  const ex = JSON.parse(read(d + 'lesson.json'));
  const name = ex.constant; delete ex.constant;
  ex.spec.modelCode = read(d + 'model.js').replace(/\n$/, '');
  ex.spec.checkCode = read(d + 'check.js').replace(/\n$/, '');
  for (const v of ex.versions) v.code = read(d + v.id.toLowerCase() + '.js');
  return `const ${name} = ${js(ex)};`;
}).join('\n') + '\n';

// The opener: the gallery lesson the lab shows on a first visit (gallery.json "opener"), inlined so the first paint needs no gallery download.
// Same shape as the lab objects scripts/build_gallery.mjs puts in gallery/data.js.
const gallery = JSON.parse(read('gallery/gallery.json'));
const openerSlug = gallery.opener;
if (!gallery.order.includes(openerSlug) || gallery.refs[openerSlug]) throw new Error('gallery.json "opener" must name a gallery lesson in "order" that is not a built-in example');
function galleryLesson(slug) {
  const d = 'gallery/items/' + slug + '/';
  const meta = JSON.parse(read(d + 'meta.json')), { expectAtDefaults, ...spec } = JSON.parse(read(d + 'spec.json'));
  const versions = ['a', 'b', 'c', 'd', 'e', 'f'].filter(k => meta[k]).map(k => ({ id: k.toUpperCase(), lib: meta[k].lib, composition: meta[k].composition, code: read(d + k + '.js'), form: meta[k].form || '', explanation: meta[k].explanation, caveats: meta[k].caveats || [] }));
  return { goal: meta.goal, view: 'Auto', libChoice: 'recommend', spec, versions, chat: [] };
}
const OPENER = `const OPENER_SLUG = ${js(openerSlug)};\nconst OPENER = ${js(galleryLesson(openerSlug))};\n`;

const specRules = 'Rules that matter most (from the lesson authoring guide):\n' + block('spec-rules') + '\n\nModel rules:\n' + block('model-rules') + '\n\nCheck rules:\n' + block('check-rules')
  + '\n\nLibrary ids: ' + libs.map(l => `${l.id} (${l.purpose})`).join('; ') + '.\n'
  + 'Default comparisons, used for "alternative" unless the request clearly calls for something else: '
  + comps.map(c => `${c.when} -> recommended ${c.a}, alternative ${c.b} (${c.learn.replace(/\.$/, '')})`).join('; ') + '.';
// Chart forms: the vocabulary table in the guide becomes one line for the spec prompt (names and what each fits) and the renderer prompt (names only)
const forms = block('forms').split('\n').filter(l => l.startsWith('| ') && !l.startsWith('| Form') && !l.startsWith('| ---'))
  .map(l => l.split('|').slice(1, -1).map(c => c.trim())).map(([name, fits, libs, where]) => ({ name, fits, libs, where }));
if (forms.length < 20) throw new Error('AUTHORING.md forms table looks truncated');
const formsLine = 'Chart forms. Name the form each version should take in recommended.why and alternative.why, using these names: ' + forms.map(f => `${f.name} (${f.fits})`).join('; ') + '.';
const renderContract = 'Contract (mandatory, from the lesson authoring guide):\n' + block('renderer-contract') + '\n\nLook:\n' + block('look') + '\n\nPhone:\n' + block('phone')
  + '\n\nChart form names (use one of these for "form" when it fits, otherwise two to four plain words): ' + forms.map(f => f.name).join(', ') + '.';

let page = read('src/vislab.html');
// What each placeholder adds to the page, written to dist/page-parts.json so the size test can say which part grew.
const parts = { source: page.length, page: 0, inlined: {} };
const fill = (ph, val) => { if (!page.includes(ph)) throw new Error('src/vislab.html is missing ' + ph); parts.inlined[ph.replace(/[^A-Z0-9_]/g, '')] = val.length; page = page.replace(ph, () => val); };
fill('/*@RFCSS@*/', read('kit/reactflow.css').replace(/<\/script/gi, '<\\/script'));
fill('/*@LIBS@*/\n', LIBS);
fill('/*@STORY3D_KIT@*/\n', KIT + '\n');
fill('/*@TEMPLATE@*/\n', '// kit/template.html (inlined by scripts/build.mjs)\nconst KIT_TEMPLATE = ' + js(read('kit/template.html')) + ';\n');
fill('/*@LOOK2D@*/\n', '// kit/look2d.js (inlined by scripts/build.mjs)\n' + read('kit/look2d.js') + '\n');
// inlined kit code must not close the page's <script> element
const inlineJs = f => read(f).replace(/<\/script/gi, '<\\/script');
fill('/*@OFFLINE@*/\n', '// kit/offline.js (inlined by scripts/build.mjs)\n' + inlineJs('kit/offline.js') + '\n');
// Share one script body between the Lab, preview frames and exported HTML.
// These helpers install on window and depend on no enclosing variables.
for (const name of ['textview', 'transport']) {
  const id = name.toUpperCase();
  fill('/*@' + id + '@*/\n', `function install_${name}() {
${inlineJs('kit/' + name + '.js')}
}
install_${name}();
const ${id}_SRC = '(' + install_${name}.toString() + ')();';
`);
}
fill('/*@LIBS_STORY3D_AND_RUNTIME@*/\n', STORY3D);
// Keep the browser on the same planner and dependency rules as the standalone kit.
const registry = { composition: libj.composition, libraries: libs.map(({ id, name, dim, head }) => ({ id, name, dim, head })) };
// The Lab opens data files for a chart and the four diagrams. The Studio's other pictures of a table (kit/pictures.mjs) reach it as lesson files,
// so their drawing code stays out of the page, which has a size budget.
fill('/*@CHART@*/\n', 'const dataLesson = (() => {\nconst PICTURES = {};\n' +
  [inlineJs('kit/declarative.mjs'), inlineJs('kit/builders.mjs')].join('\n').replace(/^import .*$/gm, '').replace(/^export (?=function |const )/gm, '') +
  '\nreturn dataLesson; })();\n');
fill('/*@SCORING@*/\n', 'const scoring = (() => {\n' +
  inlineJs('kit/scoring.mjs').replaceAll('export ', '') +
  '\nreturn { rubric, rubricVersion, total, compare }; })();\n');
fill('/*@COMPOSITION@*/\n', 'const compositionKit = (() => {\n' +
  inlineJs('kit/composition.mjs').replaceAll('export function ', 'function ') +
  '\nreturn { resolve: createResolver(' + js(registry) + '), composedHead }; })();\n');
fill('/*@STARTERS@*/\n', STARTERS);
fill('/*@EXAMPLES@*/\n', EXAMPLES + 'const WEEKLY = ' + js(JSON.parse(read(TOOLKIT_EXAMPLES.fromCharts.weekly))) + ';\n');
fill('/*@OPENER@*/\n', OPENER);
fill('/*@GALLERY_COUNT@*/\n', `const GALLERY_COUNT = ${gallery.order.length}; // from gallery/gallery.json at build time\n`);
fill('/*@PAIRS@*/\n', PAIRS);
fill('@@SPEC_RULES@@', inLiteral(specRules + '\n\n' + formsLine));
fill('@@RENDER_CONTRACT@@', inLiteral(renderContract));
if (/\/\*@[A-Z0-9_]+@\*\/|@@[A-Z_]+@@/.test(page)) throw new Error('Unfilled placeholder: ' + page.match(/\/\*@[A-Z0-9_]+@\*\/|@@[A-Z_]+@@/)[0]);

await import("./build_recommend.mjs");
const dist = path.join(root, 'dist');
fs.mkdirSync(path.join(dist, 'vendor'), { recursive: true });
fs.mkdirSync(path.join(dist, 'kit'), { recursive: true });
fs.writeFileSync(path.join(dist, 'vislab.html'), page);
parts.page = page.length;
// The page's own prompts and spec rules as a module, taken from the built page, so the Studio (studio/engine.mjs) sends exactly
// what the lab sends. renderPrompt reads the current lesson from `state`; here it is passed in.
const take = re => { const m = page.match(re); if (!m) throw new Error('src/vislab.html no longer has what dist/generator.mjs needs: ' + re); return m[0]; };
const fn = name => take(new RegExp('^function ' + name + '\\([\\s\\S]*?^}', 'm'));
fs.writeFileSync(path.join(dist, 'generator.mjs'), '// Generated by scripts/build.mjs from src/vislab.html. Do not edit.\n'
  + 'export const LIBS = ' + js(Object.fromEntries(libs.map(l => [l.id, { name: l.name, dim: l.dim, purpose: l.purpose, notes: l.notes }]))) + ';\n'
  + 'const LIB_IDS = Object.keys(LIBS);\n' + PAIRS + take(/^const UI_KEYS = .*$/m) + '\n' + take(/^function specUi\(.*$/m) + '\n'
  + 'export ' + take(/^const SPEC_PROMPT = `[\s\S]*?^[^\n]*(?<!\\)`;$/m) + '\n'
  + 'export ' + fn('validateSpec') + '\n'
  + 'export ' + fn('renderPrompt').replace('function renderPrompt(v, lib, mode, extra)', 'function renderPrompt(state, v, lib, mode, extra)') + '\n');
fs.writeFileSync(path.join(dist, 'page-parts.json'), JSON.stringify(parts, null, 2) + '\n');
for (const [name, data] of [['composition-catalog', catalog], ['composition-schema', inputSchema(catalog)]]) {
  fs.writeFileSync(path.join(dist, name + '.json'), JSON.stringify(data, null, 2) + '\n');
}
fs.copyFileSync(path.join(root, 'vendor/codemirror.min.js'), path.join(dist, 'vendor/codemirror.min.js'));
for (const f of KIT_FILES) fs.copyFileSync(path.join(root, 'kit', f), path.join(dist, 'kit', f));
// Save image or clip in the lab: loaded by the page when it is first opened, so it is not part of the page's size
fs.copyFileSync(path.join(root, 'src/clip.js'), path.join(dist, 'clip.js'));
// The library files themselves, beside the page in dist/lib/ (from the mirror in .cdn/): a hosted copy loads its previews from
// here first, and "Works offline" downloads inline them from here, so neither depends on a CDN. Skipped with a warning without a mirror.
const libFiles = libraryFiles(libs, libj.composition), haveMirror = libFiles.every(f => fs.existsSync(path.join(root, '.cdn', f)));
// Raw control characters and U+FFFD (Plotly carries both inside string literals) are written as \u escapes, which mean the
// same in a JS string, so the files are plain text wherever they are published.
if (haveMirror) for (const f of libFiles) {
  const to = path.join(dist, 'lib', f); fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.writeFileSync(to, fs.readFileSync(path.join(root, '.cdn', f), 'utf8').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffd]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')));
}
else console.warn('warning: .cdn/ is incomplete (run npm run mirror), so dist/lib/ was not written; hosted previews and offline downloads will use the CDN');
fs.mkdirSync(path.join(dist, "docs"), { recursive: true });
// The libraries under dist/lib/ and dist/vendor/ keep their own licences: the notices page and the licence texts ship beside them.
fs.writeFileSync(path.join(root, "THIRD-PARTY-NOTICES.md"), noticesMarkdown());
fs.rmSync(path.join(dist, "licenses"), { recursive: true, force: true });
fs.cpSync(path.join(root, "licenses"), path.join(dist, "licenses"), { recursive: true });
for (const f of ["README.md", "AUTHORING.md", "LIBRARIES.md", "THIRD-PARTY-NOTICES.md", "ROADMAP.md", "BACKLOG.md", "CHANGELOG.md", ...fs.readdirSync(path.join(root, "docs")).filter(f => /^v[0-9.]+\.md$/.test(f)).map(f => "docs/" + f)]) fs.copyFileSync(path.join(root, f), path.join(dist, f));
// examples for the published toolkit and the bake-off skill, as <name>.spec.json and <name>_<library>.js: the four built-in
// lessons, the toolkit-only examples (examples/<name>/ without a "constant", so not in the page), and the gallery lessons
// the skill's library notes point to (TOOLKIT_EXAMPLES in scripts/skill_files.mjs), copied from the gallery so there is one source.
const exd = path.join(dist, 'examples'); fs.rmSync(exd, { recursive: true, force: true }); fs.mkdirSync(exd, { recursive: true });
for (const dir of [...BUILT_IN, ...TOOLKIT_EXAMPLES.fromExamples]) {
  const d = 'examples/' + dir + '/', ex = JSON.parse(read(d + 'lesson.json'));
  const spec = { ...ex.spec, modelCode: read(d + 'model.js').replace(/\n$/, ''), checkCode: read(d + 'check.js').replace(/\n$/, '') };
  fs.writeFileSync(path.join(exd, dir + '.spec.json'), JSON.stringify(spec, null, 2));
  for (const v of ex.versions) fs.copyFileSync(path.join(root, d + v.id.toLowerCase() + '.js'), path.join(exd, `${dir}_${v.lib}.js`));
}
for (const [name, slug] of Object.entries(TOOLKIT_EXAMPLES.fromGallery)) {
  const d = 'gallery/items/' + slug + '/', meta = JSON.parse(read(d + 'meta.json'));
  fs.copyFileSync(path.join(root, d + 'spec.json'), path.join(exd, name + '.spec.json'));
  for (const k of ['a', 'b', 'c', 'd', 'e', 'f']) if (meta[k]) fs.copyFileSync(path.join(root, d + k + '.js'), path.join(exd, `${name}_${meta[k].lib}.js`));
}
// Package same-primary contenders together so their code and component IDs stay distinct.
for (const [name, slug] of Object.entries(TOOLKIT_EXAMPLES.lessons)) {
  const lesson = galleryLesson(slug);
  fs.writeFileSync(path.join(exd, name + '.lesson.json'), JSON.stringify({ visualizationLab: 1, lesson }, null, 2));
}
// Bounded data inputs with the lesson each one becomes: a chart (also importable in the browser), and the four diagrams of kit/builders.mjs.
for (const [name, source] of Object.entries(TOOLKIT_EXAMPLES.fromCharts)) {
  const { spec, versions } = dataLesson(JSON.parse(read(source))).lesson;
  fs.copyFileSync(path.join(root, source), path.join(exd, name + '.chart.json'));
  fs.writeFileSync(path.join(exd, name + '.spec.json'), JSON.stringify(spec, null, 2));
  for (const v of versions) fs.writeFileSync(path.join(exd, name + '_' + v.lib + '.js'), v.code);
}
const flowSpec = JSON.parse(read('dist/examples/flows.spec.json'));
flowSpec.learnerPrompts.explain = 'As containment rises, how does the number of conversations reaching a human change?';
const flowPair = { id: 'A', lib: 'svg', form: 'bar chart', code: read('examples/flows/paired.js'),
  composition: { id: 'conversation-counts', primary: 'svg', supporting: ['chartjs'] },
  explanation: 'Follow a single count through four stages. The label and the bars use the same model and playback clock.' };
fs.writeFileSync(path.join(exd, 'flows-paired.lesson.json'), JSON.stringify({ visualizationLab: 1,
  lesson: { goal: flowSpec.objective, theme: 'studio', spec: flowSpec, versions: [flowPair] } }, null, 2));
const baselines = JSON.parse(read('examples/flows/lesson.json')).versions.map(v => ({
  ...v, composition: { id: v.lib, primary: v.lib }, code: read('examples/flows/' + v.id.toLowerCase() + '.js')
}));
fs.writeFileSync(path.join(exd, 'flows-hybrid.lesson.json'), JSON.stringify({ visualizationLab: 1,
  lesson: { goal: flowSpec.objective, theme: 'studio', spec: flowSpec, versions: [...baselines, { ...flowPair, id: 'C' }] } }, null, 2));
console.log(`built dist/vislab.html (${Math.round(page.length / 1024)} KB), kit, examples and docs`);
