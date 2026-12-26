// What leaves the Studio: the slide file, the course bundle and the shared gallery. The browser test saves each from a real revision.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { read } from '../helpers.mjs';
import { zip, unzip } from '../../src/zip.mjs';
import { slide, linkTo, pictureSize } from '../../studio/slides.mjs';
import { bundle, embed, EMBED_CSS } from '../../studio/course.mjs';
import { add, entries, index, page } from '../../studio/gallery.mjs';

const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const temp = t => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'vislab-out-')); t.after(() => fs.rmSync(d, { recursive: true, force: true })); return d; };

test('zip: names, text and bytes come back as they went in, and the same files give the same bytes', () => {
  const files = [{ name: 'a/é.txt', data: 'héllo' }, { name: 'a/p.png', data: png }, { name: 'empty', data: '' }], got = unzip(zip(files));
  assert.deepEqual(Object.keys(got), ['a/é.txt', 'a/p.png', 'empty']); assert.equal(String(got['a/é.txt']), 'héllo'); assert.deepEqual(got['a/p.png'], png);
  assert.deepEqual(zip(files), zip(files));
});

test('slide: the title, a picture with words for it, notes, and one link on both the picture and the line below', () => {
  const link = 'https://example.org/v?a=1&b="2"', f = unzip(slide({ title: 'A < B & "C"', picture: png, alt: 'Loaded: 5 > 3', link: linkTo(link), notes: 'Pause & point\n\nThen <ask>', colors: { background: '14161B', ink: 'ECEDF0', accent: 'F2A33C' } }));
  const s = String(f['ppt/slides/slide1.xml']), rels = String(f['ppt/slides/_rels/slide1.xml.rels']);
  assert.match(s, /<a:t>A &lt; B &amp; &quot;C&quot;<\/a:t>/); assert.match(s, /descr="Loaded: 5 &gt; 3"/); assert.match(s, /14161B/);
  assert.equal(s.match(/hlinkClick r:id="rId3"/g).length, 2);
  assert.match(rels, /Id="rId3" Type="[^"]*\/hyperlink" Target="https:\/\/example\.org\/v\?a=1&amp;b=%222%22" TargetMode="External"/);
  assert.match(String(f['ppt/notesSlides/notesSlide1.xml']), /Pause &amp; point.*Then &lt;ask&gt;/); assert.deepEqual(f['ppt/media/image1.png'], png);
  // every part a relationship names is in the file, and every part has a type
  for (const [name, data] of Object.entries(f)) if (name.endsWith('.rels')) for (const [, target, more] of String(data).matchAll(/Target="([^"]+)"( TargetMode)?/g))
    if (!more) assert.ok(f[path.posix.join(path.posix.dirname(path.posix.dirname(name)), target)], name + ' names ' + target);
  for (const name of Object.keys(f)) if (/^ppt\/(?!.*_rels).*\.xml$/.test(name)) assert.ok(String(f['[Content_Types].xml']).includes('"/' + name + '"'), name);
  assert.ok(Math.abs(pictureSize.width / pictureSize.height - 12.33 / 5.5) < 0.01, 'the picture is drawn at the shape of its place');
});
test('slide: only a web address can be the link', () => {
  assert.equal(linkTo('  '), '');
  for (const bad of ['javascript:alert(1)', 'file:///etc/x', 'example.org', 'https://me:pw@example.org/']) assert.throws(() => linkTo(bad), /address/, bad);
});

const spec = { title: 'Loads "in" & out', objective: 'See where records go.', assumptions: ['Sample data'], units: { records: 'count' }, params: [{ id: 'n', label: 'Records', min: 1, max: 9, step: 1, value: 5 }], learnerPrompts: { predict: 'Which is larger?', explain: 'Why?' }, modelCode: 'x', checkCode: 'y' };
const versions = [{ id: 'A', form: 'flow', library: 'SVG', score: { total: 71, why: 'Plain.', revision: 1 } }, { id: 'B', form: 'bars', library: 'D3', score: { total: 84, why: 'Clear.', revision: 1 } }, { id: 'C', form: '3D | scene', library: 'Three.js', score: null }];
const make = over => Object.fromEntries(Object.entries(unzip(bundle({ slug: 'loads', spec, notes: 'Say hi', check: { pass: true, detail: 'adds up' }, picked: 'B', versions, revision: 1, visual: '<p title="x">A & B</p>', picture: png, code: 'window.lab = {}', lesson: '{}', offline: true, ...over }))).map(([k, v]) => [k.replace('loads/', ''), String(v)]));

test('course bundle: the files and fields that the bake-off skill promises the masterclass', () => {
  const f = make(), l = JSON.parse(f['lesson.json']), skill = read('docs/SKILL.lesson-visual-bakeoff.md');
  for (const key of skill.match(/Write `lesson\.json`: `\{([^}]+)\}/)[1].split(',').map(k => k.split(':')[0].trim())) assert.ok(key in l, 'lesson.json has no ' + key);
  assert.deepEqual([l.winner, l.runnerUp, l.scores, l.judgeWhy, l.check.pass, l.speakerNotes, l.needsInternet], ['B', 'A', { B: 84, A: 71 }, 'Clear.', true, 'Say hi', false]);
  assert.ok(skill.includes(EMBED_CSS) && l.embed.join('\n').includes(EMBED_CSS) && read('kit/verify.mjs').includes(EMBED_CSS), 'one embed rule everywhere');
  assert.ok(f['visual.html'] && f['scorecard.md'].includes('| B | bars | D3 | 84 |') && f['scorecard.md'].includes('3D / scene') && !f['fallback.html']);
  assert.ok(!f['visual.html'].includes('Say hi'), 'speaker notes are not in the learner’s page');
});
test('course bundle: the embed is one sandboxed frame that holds the page exactly', () => {
  const e = embed('<p title="x">A & B</p>', 'T "1"'); assert.match(e, /sandbox="allow-scripts" title="T &quot;1&quot;"/);
  assert.equal(e.match(/srcdoc="([^"]*)"/)[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&'), '<p title="x">A & B</p>');
});
test('course bundle: it says when a person passed over the best score, or nothing was scored, and never invents one', () => {
  assert.match(JSON.parse(make({ picked: 'A' })['lesson.json']).judgeWhy, /over version B, which scored higher/);
  assert.match(JSON.parse(make({ picked: 'C', fallback: '<p>flat</p>' })['lesson.json']).judgeWhy, /This version was not scored/); assert.equal(make({ picked: 'C', fallback: '<p>flat</p>' })['fallback.html'], '<p>flat</p>');
  const l = JSON.parse(make({ versions: versions.map(v => ({ ...v, score: null })) })['lesson.json']); assert.equal(l.scores, undefined); assert.equal(l.runnerUp, null); assert.match(l.judgeWhy, /not scored/);
  assert.match(make({ revision: 3 })['scorecard.md'], /84 \(revision 1\)/, 'a score names the revision it was given to');
});

const entry = { slug: 'loads', html: '<p>one</p>', picture: png, lesson: '{}', title: 'Loads', objective: 'See where records go.', form: 'flow', library: 'SVG', audience: 'Architects', alt: 'Five', needsInternet: false };
test('gallery: a visual gets its own folder, adding it again replaces it, and the index lists them all', t => {
  const dir = path.join(temp(t), 'team'), a = add(dir, { key: 'p1/A', ...entry }), b = add(dir, { key: 'p2/A', ...entry, title: 'Other <b>', slug: 'other' });
  assert.deepEqual([a.updated, a.count, b.count], [false, 1, 2]);
  const again = add(dir, { key: 'p1/A', ...entry, html: '<p>two</p>', title: 'Loads, again', slug: 'loads-again' });
  assert.deepEqual([again.updated, again.folder, again.count], [true, a.folder, 2]); assert.equal(fs.readFileSync(path.join(a.folder, 'index.html'), 'utf8'), '<p>two</p>');
  assert.deepEqual(entries(dir).map(e => e.title), ['Loads, again', 'Other <b>']);
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8'); assert.ok(html.includes('Other &#60;b&#62;') && !html.includes('<script') && html.includes(path.basename(a.folder) + '/index.html'));
  assert.deepEqual(fs.readdirSync(dir).concat(fs.readdirSync(a.folder)).filter(f => f.endsWith('.tmp')), []);
  // taking one out is deleting its folder
  fs.rmSync(b.folder, { recursive: true }); assert.equal(index(dir).count, 1);
});
test('gallery: other people write to the folder too, so odd entries are skipped and nothing they wrote becomes markup', t => {
  const dir = temp(t); add(dir, { key: 'p/A', ...entry });
  const put = (name, about, files = ['index.html', 'picture.png']) => { fs.mkdirSync(path.join(dir, name)); for (const f of files) fs.writeFileSync(path.join(dir, name, f), 'x'); fs.writeFileSync(path.join(dir, name, 'about.json'), about); };
  put('half', '{"visualizationLabGallery":1,"title":"Half"}', ['index.html']); put('broken', '{'); put('Not A Name', '{"visualizationLabGallery":1}'); put('else', '{"title":"Not ours"}');
  put('odd', JSON.stringify({ visualizationLabGallery: 1, title: ['x'], objective: '"><img src=x onerror=alert(1)>', updated: 5 }));
  assert.deepEqual(entries(dir).map(e => e.folder.replace(/-[0-9a-f]{6}$/, '')), ['loads', 'odd']);
  assert.ok(!page(entries(dir)).includes('<img src=x'));
});
