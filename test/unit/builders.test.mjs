// Direct builders: a flow, a sequence, an architecture diagram and a timeline from bounded data, with no model and no browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { root, read, json } from '../helpers.mjs';
import { dataLesson, KINDS } from '../../kit/builders.mjs';
import { chartLesson } from '../../kit/declarative.mjs';
import { parseTable, inputFrom } from '../../studio/table.mjs';
import { cleanRequest } from '../../studio/engine.mjs';

const EXAMPLES = { flow: 'amounts', sequence: 'signin', architecture: 'systems', timeline: 'plan' };
const sample = kind => json(`examples/flows/${EXAMPLES[kind]}.chart.json`);
const load = input => { const { spec } = dataLesson(input).lesson; return { spec, ...new Function(spec.modelCode + '\n' + spec.checkCode + '\nreturn { model, check };')() }; };
const input = (text, purpose, title = 'T') => inputFrom(parseTable(text, purpose), title);
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i));

test('each builder writes a lesson that passes its check at every setting of its control', () => {
  const work = path.join(root, '.work/builders'); fs.mkdirSync(work, { recursive: true });
  for (const kind of Object.keys(EXAMPLES)) {
    const lesson = dataLesson(sample(kind)), { spec, versions } = lesson.lesson, { model, check } = load(sample(kind)), p = spec.params[0];
    assert.deepEqual([versions.length, versions[0].lib, versions[0].form], [1, 'svg', KINDS[kind]]);
    for (let focus = 0; focus <= p.max; focus++) { const c = check({ focus }); assert.equal(c.pass, true, kind + ' at ' + p.labels[focus] + ': ' + c.detail); if (focus) assert.ok(model({ focus }).summary.includes(p.labels[focus])); }
    const file = path.join(work, kind + '.json'); fs.writeFileSync(file, JSON.stringify(spec));
    const r = spawnSync(process.execPath, ['kit/check_spec.mjs', file], { cwd: root, encoding: 'utf8' }); assert.equal(r.status, 0, kind + ': ' + r.stdout + r.stderr);
  }
  assert.deepEqual(dataLesson(json('examples/flows/weekly.chart.json')), chartLesson(json('examples/flows/weekly.chart.json')), 'an input without a kind is still a chart');
});
test('a check fails when the picture\'s data no longer agrees with the rows', () => {
  const broken = (kind, from, to) => { const { spec } = dataLesson(sample(kind)).lesson; assert.ok(spec.modelCode.includes(from), from); return new Function(spec.modelCode.replace(from, to) + '\n' + spec.checkCode + '\nreturn check({ focus: 0 });')(); };
  assert.equal(broken('flow', 'amount: l.amount,', 'amount: l.amount + 1,').pass, false);
  assert.equal(broken('sequence', 'messages.map((m, i)', 'messages.slice().reverse().map((m, i)').pass, false);
});
test('the four diagrams say what is in the rows', () => {
  const flow = load(sample('flow')).model({ focus: 0 });
  assert.equal(flow.started, 2000); assert.match(flow.summary, /Loaded into CRM \(1,810, 91%\)/);
  assert.match(load(input('From,To,Records\nA,B,100\nB,C,80').input).model({ focus: 0 }).summary, /B \(100 in, 80 out\)/, 'a loss on the way is said');
  const seq = load(sample('sequence')).model({ focus: 0 });
  assert.deepEqual(seq.steps.map(s => s.t), [...seq.steps.map(s => s.t)].sort((a, b) => a - b)); assert.equal(seq.steps.length, 10); assert.equal(seq.markers.length, 10); assert.ok(seq.duration >= seq.steps.at(-1).t);
  const arch = load(sample('architecture')), gateway = arch.spec.params[0].labels.indexOf('API gateway');
  assert.match(arch.model({ focus: gateway }).summary, /reaches 4 and 2 depend on it/);
  const loop = load({ kind: 'architecture', title: 'Loop', connections: [{ from: 'A', to: 'B' }, { from: 'B', to: 'C' }, { from: 'C', to: 'A' }] });
  assert.equal(loop.check({ focus: 1 }).pass, true, 'systems may connect in a circle');
  const plan = load(sample('timeline')).model({ focus: 0 });
  assert.equal(plan.tasks.find(t => t.name === 'Discovery workshops').days, 19, 'the first and the last day count'); assert.equal(plan.tasks.find(t => t.name === 'Go live').days, 1);
});
test('inputs are bounded, and links, markup and unknown fields are refused before anything is drawn', () => {
  const set = (kind, change) => { const s = structuredClone(sample(kind)); change(s); return () => dataLesson(s); };
  for (const [kind, rows] of [['flow', 'links'], ['sequence', 'messages'], ['architecture', 'connections'], ['timeline', 'tasks']]) {
    const name = kind === 'timeline' ? 'name' : 'from';
    for (const [what, change] of Object.entries({ 'a web address': s => { s[rows][0][name] = 'https://example.org'; }, markup: s => { s[rows][0][name] = '</script>'; }, 'a line break': s => { s[rows][0][name] = 'a\nb'; }, 'an unknown field': s => { s[rows][0].href = 'x'; },
      'data from elsewhere': s => { s.data = { url: 'https://example.org/d' }; }, 'one row': s => { s[rows].length = 1; }, '33 rows': s => { s[rows] = Array(33).fill(s[rows][0]); }, 'no list': s => { s[rows] = {}; }, 'a long title': s => { s.title = 'x'.repeat(101); }, 'a name that is not text': s => { s[rows][0][name] = {}; } }))
      assert.throws(set(kind, change), Error, kind + ': ' + what);
  }
  assert.throws(() => dataLesson({ ...sample('flow'), kind: 'constructor' }), /one of these kinds/);
  for (const amount of [0, -1, NaN, Infinity, 1e10, '5']) assert.throws(set('flow', s => { s.links[0].amount = amount; }), /amount above zero/);
  assert.throws(set('flow', s => { s.links.push({ from: 'Loaded into CRM', to: 'Profile check', amount: 1 }); }), /circle/); assert.throws(set('flow', s => { s.links.push(s.links[0]); }), /twice/); assert.throws(set('flow', s => { s.links[0].to = s.links[0].from; }), /itself/);
  assert.throws(set('sequence', s => { s.messages = many(9, i => ({ from: 'P' + i, to: 'P' + (i + 1), text: 'x' })); }), /at most 8 participants/);
  assert.throws(set('architecture', s => { s.connections = many(25, i => ({ from: 'S' + i, to: 'S' + (i + 1) })); }), /at most 24 systems/);
  assert.throws(set('timeline', s => { s.tasks[0].start = '2026-02-30'; }), /must be a date/); assert.throws(set('timeline', s => { s.tasks[0].end = '2025-01-01'; }), /ends before it starts/);
  // data that looks like code stays data
  const tricky = load({ kind: 'sequence', title: '"; throw 1; "', messages: [{ from: 'constructor', to: '__proto__', text: '$(alert(1)) ` \\u2028' }, { from: '__proto__', to: 'constructor', text: '\\' }] });
  assert.equal(tricky.check({ focus: 1 }).pass, true); assert.equal(tricky.model({ focus: 0 }).steps.length, 2);
});
test('the largest inputs still agree with their checks', () => {
  const full = { flow: { kind: 'flow', title: 'T', links: many(32, i => ({ from: 'S' + (i % 8), to: 'E' + (i % 8 + Math.floor(i / 8)) % 16, amount: 1e9 / (i + 3) })) },
    sequence: { kind: 'sequence', title: 'T', messages: many(32, i => ({ from: 'P' + i % 8, to: 'P' + (i * 3) % 8, text: 'x'.repeat(80) })) },
    architecture: { kind: 'architecture', title: 'T', connections: many(32, i => ({ from: 'S' + i % 24, to: 'S' + (i * 7 + 1 + Math.floor(i / 24)) % 24, label: 'l' + i })).filter(l => l.from !== l.to) },
    timeline: { kind: 'timeline', title: 'T', tasks: many(32, i => ({ name: 'T' + i, start: '1900-01-0' + (i % 9 + 1), end: 2168 + i + '-12-31' })) } };
  for (const [kind, data] of Object.entries(full)) { const { check, spec } = load(data); for (let focus = 0; focus <= spec.params[0].max; focus++) assert.equal(check({ focus }).pass, true, kind + ' ' + focus); }
});
test('a pasted table: the headings choose the picture, and the examples in the guide are the examples in the kit', () => {
  const tables = [...read('docs/v0.31.md').matchAll(/```csv\n([\s\S]*?)```/g)].map(m => m[1]);
  assert.equal(tables.length, 4);
  Object.keys(EXAMPLES).forEach((kind, i) => assert.deepEqual(input(tables[i], undefined, sample(kind).title), { notes: [], input: sample(kind) }));
  const kind = (text, purpose) => parseTable(text, purpose).kind;
  assert.equal(kind('Source\tTarget\tCount\nA\tB\t5\nB\tC\t6'), 'flow'); assert.equal(kind('Step,Sender,Receiver,Request\n1,A,B,x\n2,B,A,y'), 'sequence', 'a step number is not an amount');
  assert.equal(kind('From,To\nA,B\nB,C'), 'architecture'); assert.equal(kind('From,To,What\nA,B,x\nB,C,y'), 'architecture'); assert.equal(kind('From,To,What\nA,B,x\nB,C,y', 'protocol'), 'sequence', 'the Goal list decides what the headings leave open');
  assert.equal(input('From,To,Port\nA,B,443\nB,C,80').input.connections[0].label, '443'); assert.equal(kind('Task,Start,End,Days\nA,2026-01-05,2026-01-06,2\nB,2026-01-07,,1'), 'timeline');
  assert.equal(kind('Day,Orders\n2026-01-01,5\n2026-01-02,6'), undefined, 'dates beside numbers are a chart'); assert.equal(kind('Region,Target,Actual\nNorth,5,6\nSouth,7,8'), undefined); assert.equal(kind('Source,Visits\nSearch,5\nMail,7'), undefined);
});
test('a pasted table: dates in the usual spellings, and a reason with the row when one cannot be read', () => {
  const starts = (...days) => { const r = input('Task,Start\n' + days.map((d, i) => 'T' + i + ',"' + d + '"').join('\n')); return [r.input.tasks.map(t => t.start), r.notes.length]; };
  assert.deepEqual(starts('5 Jan 2026', 'March 9, 2026', '2026/3/9', 'Mon, 5-Jan-26', '2026-01-05 09:30'), [['2026-01-05', '2026-03-09', '2026-03-09', '2026-01-05', '2026-01-05'], 0]);
  assert.deepEqual(starts('3/9/2026', '1/23/2026'), [['2026-03-09', '2026-01-23'], 0]); assert.deepEqual(starts('3/9/2026', '23/1/2026'), [['2026-09-03', '2026-01-23'], 0]); assert.deepEqual(starts('9.3.2026', '1.4.2026'), [['2026-03-09', '2026-04-01'], 0]);
  assert.deepEqual(starts('3/9/2026', '4/5/26'), [['2026-03-09', '2026-04-05'], 1], 'a guess is said');
  assert.throws(() => starts('23/1/2026', '1/23/2026'), /start with the day and others/); assert.throws(() => starts('2026-01-05', '2026-02-30'), /Row 2: there is no day/); assert.throws(() => starts('2026-01-05', 'soon'), /Row 2: “soon” under Start is not a date/);
});
test('a pasted table: names and texts become what the kit accepts, and every change is said', () => {
  const long = 'The provider relationship management system', a = input(`From,To,Records\n${long},CRM,5\ncrm,Reports,5\nReports,Archive,0`);
  assert.equal(a.input.links[0].to, a.input.links[1].from, 'one system, however its rows capitalize it'); assert.ok(a.input.links[0].from.length <= 32); assert.match(a.notes.join(' '), /32 characters.*zero are left out/);
  assert.deepEqual(input('From,To,Revenue\nA,B,"3,000,000,000"\nB,C,1').input.measure, 'Revenue (millions)');
  assert.equal(input('From,To,Message\nA,B,GET https://example.com/a -> {id}\nB,A,<ok>').input.messages[0].text, 'GET example.com/a → (id)');
  assert.throws(() => input('From,To,Amount\nA,B,5\nB,C,x'), /Row 2 has no number under Amount/); assert.throws(() => input('From,To,Amount\nA,B,5\nB,C,-1'), /Row 2 has an amount below zero/); assert.throws(() => input('From,To,Message\nA,,x\nB,C,y'), /Row 1 has nothing under To/);
  assert.throws(() => input('From,To,Label,Layer\nA,B,x,One\nA,C,y,Two'), /A is in two layers/); assert.throws(() => parseTable('Web,API\nx,y\nz,w'), /headings From and To/);
});
test('Direct mode refuses a table the builder cannot draw before a job starts; Claude mode may still use it', () => {
  const ask = mode => cleanRequest({ mode, goal: 'g', table: 'From,To,Amount\nA,B,5\nB,A,3' });
  assert.throws(() => ask('direct'), /circle/); assert.equal(ask('claude').table.kind, 'flow');
});
test('CLI: a diagram input becomes a lesson that builds into a page with no library in it', () => {
  const run = (...args) => spawnSync(process.execPath, args, { cwd: root, encoding: 'utf8' }), work = path.join(root, '.work/builders'); fs.mkdirSync(work, { recursive: true });
  for (const kind of Object.keys(EXAMPLES)) {
    const r = run('kit/chart.mjs', `examples/flows/${EXAMPLES[kind]}.chart.json`); assert.equal(r.status, 0, r.stderr);
    const lesson = path.join(work, kind + '.lesson.json'); fs.writeFileSync(lesson, r.stdout);
    const b = run('kit/build.mjs', '--lesson', lesson, 'A', work, '--offline'); assert.equal(b.status, 0, b.stderr);
    const page = fs.readFileSync(path.join(work, 'svg.html'), 'utf8'); assert.doesNotMatch(page, /<script[^>]+src=/); assert.ok(page.length < 200000, kind + ' page is ' + page.length + ' bytes');
  }
});
