// Every library file this project ships keeps its own licence: licenses/notices.json records what each package declares,
// licenses/<package>/ holds the licence texts unchanged, and THIRD-PARTY-NOTICES.md is the page people read. These tests
// fail when a library is added or its version changes until its licence has been fetched and recorded again
// (scripts/notices.mjs says how), so a bump cannot quietly ship a file under terms nobody looked at.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { root, read, json, exists } from '../helpers.mjs';
import { shippedPackages, noticesMarkdown, VENDORED } from '../../scripts/notices.mjs';

const notices = json('licenses/notices.json').packages;
const shipped = shippedPackages();

test('notices: every shipped package has a record at its pinned version, with a declared licence and its licence text', () => {
  assert.ok(Object.keys(shipped).length >= 20, 'the list of shipped packages looks truncated');
  for (const [name, s] of Object.entries(shipped)) {
    const n = notices[name];
    assert.ok(n, `${name}@${s.version} ships without a record: fetch its licence and run node scripts/notices.mjs --from <dir>`);
    assert.equal(n.version, s.version, `${name}: recorded at ${n.version}, shipped at ${s.version}. Fetch the new version's licence and record it again`);
    assert.ok(n.license && n.license !== 'not declared', `${name}: no licence declared`);
    assert.match(n.repository, /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/, `${name}: repository`);
    assert.ok(n.texts.length || n.licenseUrl, `${name}: neither a licence text nor a link to its terms`);
    for (const t of n.texts) assert.ok(fs.statSync(path.join(root, 'licenses', t)).size > 100, `licenses/${t} is missing or empty`);
  }
});

test('notices: nothing is recorded that no longer ships, and no licence folder is left without a record', () => {
  assert.deepEqual(Object.keys(notices).filter(n => !shipped[n]), []);
  const folders = fs.readdirSync(path.join(root, 'licenses'), { withFileTypes: true }).filter(e => e.isDirectory()).map(e => e.name);
  const used = new Set(Object.values(notices).flatMap(n => n.texts.map(t => t.split('/')[0])));
  assert.deepEqual(folders.filter(f => !used.has(f)), []);
});

test('notices: every library file the build copies into dist/lib belongs to a recorded package, and the vendored editor is the version on record', () => {
  const files = new Set(Object.values(shipped).flatMap(s => s.files));
  const walk = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]);
  if (exists('dist/lib')) for (const f of walk(path.join(root, 'dist/lib'))) {
    const rel = 'lib/' + path.relative(path.join(root, 'dist/lib'), f).split(path.sep).join('/');
    assert.ok(files.has(rel), `${rel} is in dist/lib but in no package's record`);
  }
  assert.ok(read('vendor/codemirror.min.js').slice(0, 200).includes('codemirror ' + VENDORED.codemirror.version), 'vendor/codemirror.min.js names another version than the record');
});

test('notices: the page is generated (in step with the record), names the licences that ask for more, and ships beside the libraries', () => {
  const page = read('THIRD-PARTY-NOTICES.md');
  assert.equal(page, noticesMarkdown(), 'THIRD-PARTY-NOTICES.md is out of date: run npm run build');
  for (const [name, s] of Object.entries(shipped)) assert.ok(page.includes(`| ${s.version} | ${notices[name].license.replace(/\|/g, '\\|')} |`), name + ' row');
  for (const name of ['p5', 'elkjs', 'echarts', 'gsap']) assert.match(page, new RegExp(`- \\*\\*${name}\\*\\* \\(`), name + ' needs its plain-language note');
  assert.match(page, /It is not legal advice\./);
  assert.equal(read('dist/THIRD-PARTY-NOTICES.md'), page);
  for (const n of Object.values(notices)) for (const t of n.texts) assert.equal(read('dist/licenses/' + t), read('licenses/' + t), 'dist/licenses/' + t);
  assert.match(read('README.md'), /THIRD-PARTY-NOTICES\.md/, 'the README points to the notices');
});
