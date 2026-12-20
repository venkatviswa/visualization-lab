// The bake-off skill packs into one folder that works on its own (scripts/build_skill.mjs): every file its text names is
// in the folder, the archive holds exactly the folder, and an agent that has nothing but the folder can check, build and
// verify the worked examples the way SKILL.md tells it to.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import crypto from 'crypto';
import { spawnSync } from 'child_process';
import { root, read, json, startServer } from '../helpers.mjs';
import { BUILT_IN, TOOLKIT_EXAMPLES, KIT_FILES, SKILL_NAME } from '../../scripts/skill_files.mjs';

const out = path.join(root, 'dist/skill'), folder = path.join(out, SKILL_NAME);
const pack = () => spawnSync(process.execPath, [path.join(root, 'scripts/build_skill.mjs')], { encoding: 'utf8' });
const sha = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const walk = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]);
const rel = f => path.relative(folder, f).split(path.sep).join('/');

// Read a zip's central directory and inflate every entry: [{name, data}]
function unzip(buf) {
  const end = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06])); assert.ok(end >= 0, 'end of central directory');
  const count = buf.readUInt16LE(end + 10); let at = buf.readUInt32LE(end + 16); const files = [];
  for (let i = 0; i < count; i++) {
    assert.equal(buf.readUInt32LE(at), 0x02014b50, 'central directory entry ' + i);
    const method = buf.readUInt16LE(at + 10), csize = buf.readUInt32LE(at + 20), n = buf.readUInt16LE(at + 28), x = buf.readUInt16LE(at + 30), c = buf.readUInt16LE(at + 32), off = buf.readUInt32LE(at + 42);
    const name = buf.toString('utf8', at + 46, at + 46 + n);
    const start = off + 30 + buf.readUInt16LE(off + 26) + buf.readUInt16LE(off + 28), body = buf.subarray(start, start + csize);
    files.push({ name, data: method === 8 ? zlib.inflateRawSync(body) : body });
    at += 46 + n + x + c;
  }
  return files;
}

let server;
before(async () => { const r = pack(); assert.equal(r.status, 0, r.stderr + r.stdout); server = await startServer(); });
after(() => server && server.close());

test('scripts/skill_files.mjs lists every file in kit/, and its examples exist where it says', () => {
  assert.deepEqual([...KIT_FILES].sort(), fs.readdirSync(path.join(root, 'kit')).sort(), 'KIT_FILES and kit/ differ: a new kit file has to be listed, or it reaches neither dist/kit nor the skill');
  for (const dir of BUILT_IN) assert.ok(json(`examples/${dir}/lesson.json`).constant, `${dir} is built into the page, so it needs a constant`);
  for (const dir of TOOLKIT_EXAMPLES.fromExamples) assert.ok(!json(`examples/${dir}/lesson.json`).constant, `${dir} is a toolkit example, not a lesson in the page`);
  assert.deepEqual(fs.readdirSync(path.join(root, 'examples')).sort(), [...BUILT_IN, ...TOOLKIT_EXAMPLES.fromExamples].sort(), 'every folder in examples/ is either built in or a toolkit example');
  const gal = json('gallery/gallery.json');
  for (const slug of Object.values(TOOLKIT_EXAMPLES.fromGallery)) assert.ok(gal.order.includes(slug) && !gal.refs[slug], `${slug} is not a gallery lesson`);
});

test('skill folder: every path uses only the characters a saved skill may hold (letters, digits, space, _ . - / ( ) and the comma), or Claude refuses the archive', () => {
  const odd = walk(folder).map(rel).filter(f => !/^[A-Za-z0-9 _.\-/(),]+$/.test(f));
  assert.deepEqual(odd, [], 'a scoped package name such as @xyflow/react must be spelled without @ and + in a folder name');
});

test('skill folder: the skill text, the guide, the version, the whole kit and every example, and nothing the text names is missing', () => {
  assert.equal(read(`dist/skill/${SKILL_NAME}/SKILL.md`), read('docs/SKILL.lesson-visual-bakeoff.md'));
  assert.equal(read(`dist/skill/${SKILL_NAME}/AUTHORING.md`), read('AUTHORING.md'));
  // the pages the skill builds load other people's libraries: the notices and the licence texts travel with it
  assert.equal(read(`dist/skill/${SKILL_NAME}/THIRD-PARTY-NOTICES.md`), read('THIRD-PARTY-NOTICES.md'));
  for (const n of Object.values(json('licenses/notices.json').packages)) for (const t of n.texts) assert.equal(read(`dist/skill/${SKILL_NAME}/licenses/${t}`), read('licenses/' + t), t);
  assert.ok(read(`dist/skill/${SKILL_NAME}/VERSION`).includes(json('package.json').version));
  assert.deepEqual(fs.readdirSync(path.join(folder, 'kit')).sort(), [...KIT_FILES].sort());
  assert.deepEqual(fs.readdirSync(path.join(folder, 'examples')).sort(), fs.readdirSync(path.join(root, 'dist/examples')).sort());
  for (const f of KIT_FILES) assert.equal(sha(path.join(folder, 'kit', f)), sha(path.join(root, 'kit', f)), 'kit/' + f);
  const skill = read(`dist/skill/${SKILL_NAME}/SKILL.md`);
  assert.match(skill, /^---\nname: "lesson-visual-bakeoff"\ndescription: "[^"\n]{40,1024}"\n---\n/, 'front matter: name and a one-line description');
  const named = [...skill.matchAll(/\b(?:bakeoff\/)?((?:kit|examples)\/[A-Za-z0-9_.-]+\.(?:mjs|js|json|html|css))\b/g)].map(m => m[1]);
  assert.ok(new Set(named).size >= 10, 'the skill text names its kit and example files by path');
  for (const f of named) assert.ok(fs.existsSync(path.join(folder, f)), `SKILL.md names ${f}, which is not in the folder`);
  assert.ok(!/gallery\/items\//.test(skill), 'the skill text points into gallery/items/, which the folder does not carry: point at an example instead');
  assert.ok(!/claude\.ai\/artifact/.test(skill), 'the skill must not depend on a published artifact');
  for (const lib of json('kit/libraries.json').libraries) if (lib.id !== 'svg')
    assert.ok(fs.readdirSync(path.join(folder, 'examples')).some(f => f.endsWith('_' + lib.id + '.js')), `no worked example for ${lib.id} in the skill`);
});

test('skill archive: .zip and .skill are the same bytes, hold exactly the folder under one top-level folder, and a second build gives the same archive', () => {
  const zip = path.join(out, SKILL_NAME + '.zip'), before = sha(zip);
  assert.equal(sha(path.join(out, SKILL_NAME + '.skill')), before);
  const entries = unzip(fs.readFileSync(zip)), files = walk(folder);
  assert.deepEqual(entries.map(e => e.name).sort(), files.map(f => SKILL_NAME + '/' + rel(f)).sort());
  for (const e of entries) assert.ok(e.data.equals(fs.readFileSync(path.join(out, e.name))), e.name + ' differs from the folder');
  assert.ok(entries.some(e => e.name === SKILL_NAME + '/SKILL.md'));
  assert.equal(pack().status, 0); assert.equal(sha(zip), before, 'the archive changed between two builds of the same sources');
});

// From here on: only what the archive holds, unpacked the way section 0 of the skill says (bakeoff/kit, bakeoff/examples).
const work = path.join(root, '.work/skill-run');
const unpack = () => {
  fs.rmSync(work, { recursive: true, force: true });
  for (const e of unzip(fs.readFileSync(path.join(out, SKILL_NAME + '.zip')))) {
    const to = path.join(work, 'bakeoff', e.name.slice(SKILL_NAME.length + 1)); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, e.data);
  }
  return path.join(work, 'bakeoff');
};
const node = (script, args) => spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' });

test('skill folder alone: every example spec passes check_spec, and every example builds with the folder\'s own kit', () => {
  const b = unpack(), ex = path.join(b, 'examples'), ids = json('kit/libraries.json').libraries.map(l => l.id);
  const specs = fs.readdirSync(ex).filter(f => f.endsWith('.spec.json'));
  assert.equal(specs.length, BUILT_IN.length + TOOLKIT_EXAMPLES.fromExamples.length + Object.keys(TOOLKIT_EXAMPLES.fromGallery).length + Object.keys(TOOLKIT_EXAMPLES.fromCharts).length);
  for (const name of Object.keys(TOOLKIT_EXAMPLES.fromCharts)) {
    const r = node(path.join(b, 'kit/chart.mjs'), [path.join(ex, name + '.chart.json')]);
    assert.equal(r.status, 0, r.stderr);
    const { spec, versions } = JSON.parse(r.stdout).lesson;
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(ex, name + '.spec.json'))), spec);
    for (const v of versions) assert.equal(fs.readFileSync(path.join(ex, name + '_' + v.lib + '.js'), 'utf8'), v.code);
  }
  for (const s of specs) {
    const r = node(path.join(b, 'kit/check_spec.mjs'), [path.join(ex, s)]);
    assert.equal(r.status, 0, s + ': ' + (r.stdout + r.stderr).slice(0, 600));
    assert.ok(JSON.parse(fs.readFileSync(path.join(ex, s), 'utf8')).expectAtDefaults, s + ' needs expectAtDefaults: builders copy the examples');
  }
  for (const f of fs.readdirSync(ex).filter(f => f.endsWith('.js'))) {
    const [name, lib] = f.replace(/\.js$/, '').split('_');
    assert.ok(ids.includes(lib), `${f}: ${lib} is not a library id`);
    const extra = lib === 'story3d' ? ['--kit', path.join(b, 'kit/story3d_kit.js')] : lib === 'reactflow' ? ['--rfcss', path.join(b, 'kit/reactflow.css')] : [];
    const page = path.join(work, 'pages', `${name}_${lib}.html`); fs.mkdirSync(path.dirname(page), { recursive: true });
    const r = node(path.join(b, 'kit/build.mjs'), [path.join(ex, name + '.spec.json'), path.join(ex, f), lib, 'studio', page, '--cdn', server.cdn, ...extra]);
    assert.equal(r.status, 0, f + ': ' + r.stderr + r.stdout);
    assert.ok(fs.statSync(page).size > 10000, f + ' built an empty page');
  }
});

test('skill folder alone: the flows example, which no gallery lesson covers, passes verify in Chromium for both libraries', () => {
  const b = fs.existsSync(path.join(work, 'bakeoff/kit/verify.mjs')) ? path.join(work, 'bakeoff') : unpack(), ex = path.join(b, 'examples');
  const pages = ['d3sankey', 'chartjs'].map(lib => {
    const page = path.join(work, 'verify', `flows_${lib}.html`); fs.mkdirSync(path.dirname(page), { recursive: true });
    assert.equal(node(path.join(b, 'kit/build.mjs'), [path.join(ex, 'flows.spec.json'), path.join(ex, `flows_${lib}.js`), lib, 'studio', page, '--cdn', server.cdn]).status, 0, lib);
    return page;
  });
  const r = node(path.join(b, 'kit/verify.mjs'), [path.join(work, 'shots'), ...pages]);
  const lines = r.stdout.split('\n').filter(l => l.startsWith('{')).map(l => JSON.parse(l));
  assert.equal(lines.length, 2, r.stderr + r.stdout);
  for (const v of lines) assert.equal(v.pass, true, JSON.stringify(v).slice(0, 900));
  assert.equal(r.status, 0);
});
