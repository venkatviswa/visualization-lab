// The text version of every gallery lesson, as a screen reader meets it: words for labels, and labels that name something.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { read, json, root } from '../helpers.mjs';

const page = {}; page.window = page; vm.runInNewContext(read('kit/textview.js') + ';this.labText = this.labText || window.labText', page);
const view = m => JSON.parse(JSON.stringify(page.labText.view(m)));
const { order, refs } = json('gallery/gallery.json');
const lessons = order.map(slug => {
  const d = refs[slug] ? 'examples/' + refs[slug].example + '/' : 'gallery/items/' + slug + '/', own = fs.existsSync(root + '/' + d + 'spec.json');
  const { params, modelCode = read(d + 'model.js') } = own ? json(d + 'spec.json') : json(d + 'lesson.json').spec;
  return { slug, m: new Function(modelCode + '\nreturn model;')()(Object.fromEntries(params.map(p => [p.id, p.value]))) };
});

test('textNames gives a field, a nested field and a column its label, and null leaves it out', () => {
  const m = { vx: 3, hub: 1, end: { h: 2, deep: 4 }, rows: [{ i: 0, t: 1, x: 2 }, { i: 1, t: 2, x: 3 }], textNames: { vx: 'Speed, m/s', hub: null, h: 'height, m', t: 'time, s', x: null } };
  const v = view(m);
  assert.deepEqual(v.numbers, [['Speed, m/s', '3'], ['End · height, m', '2'], ['End · deep', '4']]);
  assert.deepEqual(v.tables, [{ name: 'Rows', cols: ['Time, s'], rows: [['1'], ['2']] }]);
  assert.deepEqual(view({ vx: 3, constructor: 2 }).numbers, [['Vx', '3'], ['Constructor', '2']], 'without textNames the field names stay');
});

test('no lesson reads out a bare symbol as a label', () => {
  const bare = /(^|· )(\w|[a-z]\w?\d|[b-df-hj-np-tv-xz]{2,3})( ?\d)?$/i, words = /(^|· )(id|p\d\d|crm|mdm|src|dst|years?)$/i;
  for (const { slug, m } of lessons) assert.deepEqual(view(m).numbers.map(n => n[0]).filter(l => bare.test(l) && !words.test(l)), [], slug);
});

test('every name a lesson gives belongs to a field it has', () => {
  for (const { slug, m } of lessons.filter(l => l.m.textNames)) {
    const keys = new Set(); (function walk(v, d) { if (v && typeof v === 'object' && d < 4) for (const [k, x] of Object.entries(v)) { if (k === 'textNames') continue; keys.add(k); walk(x, d + 1); } })(m, 0);
    assert.deepEqual(Object.keys(m.textNames).filter(k => !keys.has(k)), [], slug);
    const labels = view(m).numbers.map(n => n[0]); assert.equal(new Set(labels).size, labels.length, slug + ' repeats a label');
  }
});
