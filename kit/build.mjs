// Build one standalone visual page from the shared spec and one renderer.
// Or: node build.mjs --lesson lesson.json A <output-directory> [--offline] [--libdir dir] [--course]
// Usage: node build.mjs <spec.json> <renderer.js> <lib> <theme> <out.html> [--composition plan.json] [--kit story3d_kit.js] [--rfcss reactflow.css] [--cdn https://cdn.jsdelivr.net/npm/] [--course] [--offline [--libdir dir]]
//   --course wraps the visual as a lesson page: title, objective, predict prompt, check line, explain prompt, assumptions.
//   --offline puts the library files inside the page (offline.js) so it runs with no internet; they are read from --libdir
//             (a folder laid out like the CDN, e.g. the repository's .cdn/ or dist/lib/) or downloaded from the CDN.
// spec.json holds {title, params, modelCode, checkCode, ...}; lib is one of the keys in HEADS below.
import fs from 'fs';
import { createResolver, composedHead } from './composition.mjs';
import path from 'path';
import { fileURLToPath } from 'url';

const args = process.argv.slice(2);
const imported = args[0] === '--lesson';
const lesson = imported ? JSON.parse(fs.readFileSync(args[1], 'utf8')).lesson : null;
const version = imported && lesson?.versions?.find(v => v.id === args[2]);
if (imported && (!version?.lib || typeof version.code !== 'string')) throw new Error('Missing version library or code');
if (imported && !version?.composition) throw new Error('Select a version with a composition');
const [specPath, codePath, lib, theme = 'night', destination, ...rest] = imported
  ? [null, null, version.lib, lesson.theme || 'night', ...args.slice(3)] : args;
const opt = k => { const i = rest.indexOf(k); return i >= 0 ? rest[i + 1] : null; };
const flag = k => rest.includes(k);
const CDN = opt('--cdn') || 'https://cdn.jsdelivr.net/npm/';
const here = path.dirname(fileURLToPath(import.meta.url));
const tpl = fs.readFileSync(path.join(here, 'template.html'), 'utf8');
const spec = imported ? lesson.spec : JSON.parse(fs.readFileSync(specPath, 'utf8'));
const code = imported ? version.code : fs.readFileSync(codePath, 'utf8');
const esc = s => String(s).replace(/<\/script/gi, '<\\/script');

// Library heads come from libraries.json (the single source shared with the lab page and AUTHORING.md).
const registry = JSON.parse(fs.readFileSync(path.join(here, 'libraries.json'), 'utf8'));
const LIBJ = registry.libraries;
const custom = imported || flag('--composition');
const resolved = createResolver(registry)(imported ? version.composition : custom ? JSON.parse(fs.readFileSync(opt('--composition'), 'utf8')) : lib, lib);
const outPath = custom && fs.statSync(destination, { throwIfNoEntry: false })?.isDirectory()
  ? path.join(destination, resolved.composition.id + '.html') : destination;
if (imported) {
  const ids = new Set();
  for (const v of lesson.versions.filter(v => v.composition)) {
    const id = createResolver(registry)(v.composition, v.lib).composition.id;
    if (ids.has(id)) throw new Error('Duplicate contender ID ' + id);
    ids.add(id);
  }
}
const offline = flag('--offline') || resolved.composition.constraints.offline;
const kitPath = opt('--kit') || (custom && lib === 'story3d' ? path.join(here, 'story3d_kit.js') : null);
const THREE_HEAD = (LIBJ.find(l => l.id === 'three') || {}).head || '';
const HEADS = {};
for (const l of LIBJ) {
  let head = l.head.replaceAll('{{CDN}}', CDN).replace('{{THREE_HEAD}}', THREE_HEAD.replaceAll('{{CDN}}', CDN));
  if (head.includes('{{STORY3D_KIT}}')) head = head.replace('{{STORY3D_KIT}}', () => kitPath ? esc(fs.readFileSync(kitPath, 'utf8')) : '');
  if (l.id === 'reactflow' && lib === l.id && (custom || opt('--rfcss'))) head += '<style>' + fs.readFileSync(opt('--rfcss') || path.join(here, 'reactflow.css'), 'utf8') + '</style>';
  HEADS[l.id] = [head, !!l.module];
}
if (!HEADS[lib]) { console.error('Unknown lib ' + lib + '. Use one of: ' + Object.keys(HEADS).join(', ')); process.exit(1); }
if (lib === 'story3d' && !kitPath) { console.error('story3d needs --kit <path to story3d_kit.js>'); process.exit(1); }
const [baseHead, isModule] = HEADS[lib];
const head = custom ? composedHead(baseHead, resolved, CDN) : baseHead;
const specLite = Object.assign({}, spec); delete specLite.modelCode; delete specLite.checkCode;
const look2d = (lib === 'story' && theme !== 'studio') ? (() => { new Function(fs.readFileSync(path.join(here, 'look2d.js'), 'utf8'))(); return '<style id="look2d">' + globalThis.look2dCss(code, theme) + '</style>'; })() : '';
const html = tpl
  .replaceAll('{{TITLE}}', () => String(spec.title || 'Lesson visual').replace(/[<&"]/g, ''))
  .replace('{{THEME}}', theme)
  .replace('{{ROOT_BG}}', (lib === 'story3d' || (lib === 'story' && theme !== 'studio')) ? 'var(--bg)' : '#ffffff')
  .replace('{{TEXTVIEW}}', () => esc(fs.readFileSync(path.join(here, 'textview.js'), 'utf8')))
  .replace('{{TRANSPORT}}', () => esc(fs.readFileSync(path.join(here, 'transport.js'), 'utf8')))
  .replace('{{HEAD}}', () => head + look2d)
  .replace('{{SPEC_JSON}}', () => esc(JSON.stringify(specLite)))
  .replace('{{COURSE_JSON}}', () => flag('--course') ? esc(JSON.stringify({ title: spec.title, objective: spec.objective || '', predict: spec.learnerPrompts && spec.learnerPrompts.predict || '', explain: spec.learnerPrompts && spec.learnerPrompts.explain || '', assumptions: spec.assumptions || [], units: spec.units || [], library: (LIBJ.find(l => l.id === lib) || {}).name || lib })) : 'null')
  .replace('{{MODEL}}', () => esc(spec.modelCode))
  .replace('{{CHECK}}', () => esc(spec.checkCode || ''))
  .replace('{{CODE}}', () => esc(code))
  .replaceAll('{{CODE_TYPE}}', isModule ? 'module' : 'text/javascript');
let out = html, note = '';
if (offline) {
  new Function(fs.readFileSync(path.join(here, 'offline.js'), 'utf8'))();
  const libdir = opt('--libdir');
  const fetchText = async p => {
    if (libdir) return fs.readFileSync(path.join(libdir, p), 'utf8');
    const r = await fetch(CDN + p); if (!r.ok) throw new Error(r.status + ' ' + p); return r.text();
  };
  const r = await globalThis.labOffline.inline(html, { cdn: CDN, fetchText });
  out = r.html; note = ', offline' + (r.missing.length ? ' except ' + r.missing.join(', ') : '');
  if (custom && r.missing.length) throw new Error('Missing offline assets: ' + r.missing.join(', '));
  if (r.missing.length) process.exitCode = 2;
}
fs.writeFileSync(outPath, out);
console.log('wrote ' + outPath + ' (' + Math.round(out.length / 1024) + ' KB, ' + lib + ', ' + theme + note + ')');
