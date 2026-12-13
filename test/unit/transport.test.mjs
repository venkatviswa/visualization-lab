// kit/transport.js: the transport rules the page template, the lab's preview frames and the lab's play bars share, so the
// spec's `ui` options behave the same in the lab as in a downloaded page. Also checks that all three use it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { read } from '../helpers.mjs';

new Function(read('kit/transport.js'))();
const T = globalThis.labTransport;

test('start: plays from 0; ui.startPaused waits at 0; reduced motion opens on the final state unless the lesson opens paused', () => {
  assert.deepEqual(T.start({}, false), { frac: 0, playing: true });
  assert.deepEqual(T.start(undefined, false), { frac: 0, playing: true });
  assert.deepEqual(T.start({ startPaused: true }, false), { frac: 0, playing: false });
  assert.deepEqual(T.start({}, true), { frac: 1, playing: false });
  assert.deepEqual(T.start({ startPaused: true }, true), { frac: 0, playing: false });
});

test('stepTarget: next and previous marker, the ends when there is none, a tenth of the duration without markers', () => {
  const ms = [4, 0, 2];                                            // any order
  assert.equal(T.stepTarget(ms, 0, 6, 1), 2);
  assert.equal(T.stepTarget(ms, 2.01, 6, 1), 4, 'just inside a step, forward goes to the next step');
  assert.equal(T.stepTarget(ms, 4.5, 6, 1), 6, 'past the last marker: the end');
  assert.equal(T.stepTarget(ms, 4.01, 6, -1), 2, 'just inside a step, back goes to the step before');
  assert.equal(T.stepTarget(ms, 4.5, 6, -1), 4, 'well inside a step, back goes to its start');
  assert.equal(T.stepTarget(ms, 0.1, 6, -1), 0);
  assert.equal(T.stepTarget([], 5, 10, 1), 6);
  assert.equal(T.stepTarget(null, 9.5, 10, 1), 10, 'clamped to the duration');
  assert.equal(T.stepTarget([], 0.5, 10, -1), 0, 'clamped to the start');
});

test('chipGroups: one chip per marker, grouped by the label without its trailing number; missing labels are numbered', () => {
  assert.deepEqual(T.chipGroups([0, 2, 4], ['Step 1', 'Step 2', 'Step 3']), [{ label: 'Step', items: [
    { t: 0, text: '1', name: 'Step 1' }, { t: 2, text: '2', name: 'Step 2' }, { t: 4, text: '3', name: 'Step 3' }] }]);
  const two = T.chipGroups([0, 1, 2, 3], ['BFS 1', 'BFS 2', 'Dijkstra 1', 'Dijkstra 2']);
  assert.deepEqual(two.map(g => g.label + ':' + g.items.map(c => c.text).join('')), ['BFS:12', 'Dijkstra:12']);
  assert.deepEqual(T.chipGroups([0, 5], []), [{ label: '', items: [{ t: 0, text: '1', name: '1' }, { t: 5, text: '2', name: '2' }] }]);
  assert.deepEqual(T.chipGroups([0, 5], ['Ask', 'Answer']).map(g => g.label + ':' + g.items[0].text), ['Ask:1', 'Answer:2'], 'a name with no number is its own group');
  assert.deepEqual(T.chipGroups(undefined, ['x']), []);
});

test('chipFrac lands just inside the step; chipAt names the step a time is in', () => {
  assert.equal(T.chipFrac(4, 6), 4.01 / 6);
  assert.equal(T.chipFrac(6, 6), 1, 'never past the end');
  assert.equal(T.chipFrac(2, 0), 0);
  assert.equal(T.chipAt([0, 2, 4], 0), 0);
  assert.equal(T.chipAt([0, 2, 4], 3.99), 1);
  assert.equal(T.chipAt([0, 2, 4], T.chipFrac(4, 6) * 6), 2, 'the time a chip seeks to is in its own step');
  assert.equal(T.chipAt([1, 2], 0.5), -1, 'before the first marker');
});

test('the template, the preview frames and the lab page all take these rules from kit/transport.js', () => {
  const tpl = read('kit/template.html'), src = read('src/vislab.html'), page = read('dist/vislab.html');
  assert.ok(tpl.includes('<script>{{TRANSPORT}}</script>'), 'the template has the placeholder');
  assert.ok(read('kit/build.mjs').includes("'{{TRANSPORT}}'"), 'kit/build.mjs fills it');
  for (const call of ['labTransport.start(', 'labTransport.stepTarget(', 'labTransport.chipGroups(', 'labTransport.chipFrac(', 'labTransport.chipAt(']) {
    assert.ok(tpl.includes(call), 'template uses ' + call);
    assert.ok(src.includes(call), 'lab page uses ' + call);
  }
  // no private copies of the step rule left behind
  for (const [name, text] of [['template', tpl], ['lab page', src]]) assert.ok(!/cur \+ 0\.05|cur - 0\.3/.test(text), name + ' has its own copy of the step rule');
  assert.ok(page.includes('const TRANSPORT_SRC = '), 'the built page carries the script for its preview frames and downloads');
  assert.ok(page.includes('<script>${TRANSPORT_SRC}<\\/script><script>${HARNESS}<\\/script>'), 'preview frames load it before the harness');
  assert.ok(page.includes('.replace("{{TRANSPORT}}", () => TRANSPORT_SRC)'), 'downloads from the lab fill the template placeholder');
  // every option the template reads (startPaused through labTransport.start), the lab reads too
  const kit = tpl + read('kit/transport.js');
  for (const k of ['choiceButtons', 'stepChips', 'startPaused', 'hideScrub']) { assert.ok(new RegExp('\\b(UI|ui)\\.' + k + '\\b').test(kit), 'template reads ui.' + k); assert.ok(src.includes('"' + k + '"'), 'lab page knows ui.' + k); }
});
