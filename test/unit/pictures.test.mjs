// The pictures of one pasted table in Direct mode: which are offered, that every number in them comes from the table, and the choices under Columns.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { read } from '../helpers.mjs';
import { dataLesson, KINDS } from '../../kit/builders.mjs';
import { PICTURES } from '../../kit/pictures.mjs';
import { parseTable, columnsOf } from '../../studio/table.mjs';
import { viewsFrom, FORMS } from '../../studio/views.mjs';
import { cleanRequest, createEngine } from '../../studio/engine.mjs';

const load = input => { const { spec } = dataLesson(input).lesson; return { spec, ...new Function(spec.modelCode + '\n' + spec.checkCode + '\nreturn { model, check };')() }; };
const views = (text, purpose = 'volume', goal = '', picks) => viewsFrom(parseTable(text, purpose, 'auto', picks), 'T', purpose, goal);
const kinds = (...a) => views(...a).views.map(v => v.kind);
const close = (a, b, why) => assert.ok(Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(a), Math.abs(b)), `${why || ''} ${a} is not ${b}`);
const numbersIn = x => (typeof x === 'number' ? [x] : x && typeof x === 'object' ? Object.values(x).flatMap(numbersIn) : []);
const LOAD = 'Step,Records\nLoaded,1846000\nDuplicates removed,116000\nSent for review,38000\nTotal,2000000';
const GAP = LOAD.replace('38000', '30000');
const REGIONS = 'Region,Month,Fulfilled,Cancelled,Rate\nWest,Jan,10,3,5%\nEast,Jan,12,2,6%\nWest,Feb,20,1,7%\nEast,Feb,22,4,8%';

test('every picture of a table passes its check at every setting of its control, and is named as the kit names it', () => {
  for (const [kind, form] of Object.entries(FORMS)) if (!['bar', 'line'].includes(kind)) assert.equal(form, PICTURES[kind]?.form || KINDS[kind], kind);
  assert.deepEqual(Object.keys(FORMS).sort(), ['bar', 'line', ...Object.keys(KINDS), ...Object.keys(PICTURES)].sort());
  const seen = new Set();
  for (const [text, picks] of [[LOAD], [GAP], [REGIONS, { same: 'sum', more: ['Cancelled'], parts: true }], ['Month,Sales\n2026-01-01,5\n2026-02-01,9\n2026-03-01,2'], ['Item,Change\nA,-5\nB,9\nC,0'], ['Share,Part\n40%,A\n60%,B'], ['A,B\nx,1000000000000\ny,2'],
    ...[...read('docs/v0.31.md').matchAll(/```csv\n([\s\S]*?)```/g)].map(m => [m[1]])]) {
    const all = views(text, 'any', '', picks).views; assert.ok(all.length > 0, text);
    for (const v of all) {
      const { spec, model, check } = load(v.input), form = dataLesson(v.input).lesson.versions[0].form, p = spec.params[0]; seen.add(v.kind);
      if (!['bar', 'line'].includes(v.kind)) assert.equal(form, v.form);
      if (p) for (let i = p.min; i <= p.max; i += p.step) { const at = { [p.id]: i }, c = check(at); assert.equal(c.pass, true, v.kind + ' at ' + i + ': ' + c.detail + '\n' + text); assert.ok(model(at).summary.length > 10); }
    }
  }
  assert.deepEqual([...seen].sort(), Object.keys(FORMS).sort(), 'every form was drawn');
});
test('a check fails when a picture no longer agrees with the table', () => {
  const broken = (kind, from, to) => { const input = views(kind === 'stacked' || kind === 'panels' ? REGIONS : LOAD, 'any', '', { same: 'sum', more: ['Cancelled'], parts: true }).views.find(v => v.kind === kind).input, { spec } = dataLesson(input).lesson;
    assert.ok(spec.modelCode.includes(from), kind + ': ' + from); return new Function(spec.modelCode.replace(from, to) + '\n' + spec.checkCode + '\nreturn check(' + JSON.stringify(Object.fromEntries(spec.params.map(p => [p.id, p.value]))) + ');')().pass; };
  assert.equal(broken('pareto', 'sumOf([running, r.value])', 'sumOf([running, r.value, 1])'), false);
  assert.equal(broken('waterfall', 'sumOf([at, r.value])', 'sumOf([at, r.value * 1.01])'), false);
  assert.equal(broken('parts', 'r.value / whole * 100', 'r.value / whole * 99'), false);
  assert.equal(broken('summary', 'value: most.value,', 'value: least.value,'), false);
  for (const kind of ['stacked', 'panels']) assert.equal(broken(kind, 'values: r.values,', 'values: r.values.map(v => v + 1),'), false);
});
test('pictures: inputs are bounded, and links, markup and unknown fields are refused', () => {
  const one = { title: 'T', name: 'N', measure: 'M', rows: [{ name: 'a', value: 1 }, { name: 'b', value: 2 }] }, many = { title: 'T', name: 'N', measures: ['M', 'K'], rows: [{ name: 'a', values: [1, 2] }, { name: 'b', values: [3, 4] }] };
  for (const kind of Object.keys(PICTURES)) {
    const wide = ['stacked', 'panels'].includes(kind), base = { kind, ...structuredClone(wide ? many : one) }, set = change => { const s = structuredClone(base); change(s); return () => dataLesson(s); }; dataLesson(base);
    for (const [what, change] of Object.entries({ 'a web address': s => { s.rows[0].name = 'https://example.org'; }, markup: s => { s.rows[0].name = '<b>'; }, 'markup in a heading': s => { if (wide) s.measures[0] = '</script>'; else s.measure = '</script>'; }, 'an unknown field': s => { s.rows[0].href = 'x'; },
      'data from elsewhere': s => { s.data = { url: 'x' }; }, 'one row': s => { s.rows.length = 1; }, '33 rows': s => { s.rows = Array.from({ length: 33 }, (_, i) => ({ ...s.rows[0], name: 'r' + i })); }, 'a name twice': s => { s.rows[1].name = 'a'; }, 'no list': s => { s.rows = {}; }, 'a long title': s => { s.title = 'x'.repeat(101); } }))
      assert.throws(set(change), Error, kind + ': ' + what);
    for (const v of [NaN, Infinity, 1e10, '5', null]) assert.throws(set(s => { if (wide) s.rows[0].values[0] = v; else s.rows[0].value = v; }), /number up to 1 billion/, kind + ': ' + v);
    if (!['waterfall', 'summary'].includes(kind)) assert.throws(set(s => { if (wide) s.rows[0].values[0] = -1; else s.rows[0].value = -1; }), /below zero/, kind);
  }
});
test('a picture is only offered when the table supports it, and what is left out is said', () => {
  assert.deepEqual(kinds(LOAD), ['waterfall', 'flow', 'parts', 'bar', 'summary', 'pareto'], 'a load that reconciles');
  assert.deepEqual(kinds('Outcome,Requests\nSolved,780\nEscalated,290\nOpen,130', 'trend').slice(0, 3), ['bar', 'pareto', 'parts'], 'Compare or trend starts with bars');
  const gap = views(GAP); assert.deepEqual(gap.views.map(v => v.kind), ['waterfall', 'flow', 'bar', 'summary'], 'no shares of a total that does not add up'); assert.match(gap.left.join(), /do not add up to Total, so there are no shares/);
  assert.match(load(gap.views[0].input).model({ focus: 0 }).summary, /8,000 is not accounted for/); assert.ok(gap.views[1].input.links.some(l => l.to === 'Not accounted for' && l.amount === 8000));
  assert.deepEqual(kinds('Item,Change\nA,-5\nB,9'), ['waterfall', 'bar', 'summary']); assert.match(views('Item,Change\nA,-5\nB,9').left.join(), /below zero/);
  const rate = views('Team,Error rate\nA,5%\nB,9%\nC,2%'); assert.deepEqual(rate.views.map(v => v.kind), ['bar', 'summary'], 'rates make no total'); assert.match(rate.left.join(), /not added up, so there is no total, no share and no waterfall/);
  assert.deepEqual(kinds('Month,Sales\n2026-01-01,5\n2026-02-01,9')[0], 'line');
  assert.equal(kinds('A,B\nx,5\ny,9', 'volume', 'Show a Pareto of the reasons')[0] === 'pareto', false, 'two rows make no Pareto'); assert.equal(kinds('A,B\nx,5\ny,9\nz,1', 'volume', 'Show a Pareto of the reasons')[0], 'pareto', 'the brief decides first');
  assert.deepEqual(kinds('From,To,Records\nA,B,100\nA,C,20')[0], 'flow');
});
test('no number in a picture is anything but the table’s, or added up from its rows', () => {
  let seed = 7; const next = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let round = 0; round < 150; round++) {
    const n = 2 + Math.floor(next() * 12), rows = Array.from({ length: n }, (_, i) => ['Row ' + (i + 1), Math.round(next() * 9000) / (next() > 0.5 ? 10 : 1), 1 + Math.floor(next() * 500)]), sum = rows.reduce((t, r) => t + r[1], 0); if (!(sum > 0)) continue;
    const total = next() > 0.6 ? +(sum + (next() > 0.5 ? 25 : 0)).toFixed(4) : null, text = 'Name,Orders,Cost\n' + rows.map(r => r.join(',')).join('\n') + (total ? `\nTotal,${total},${rows.reduce((t, r) => t + r[2], 0)}` : '');
    const known = [...rows.flatMap(r => [r[1], r[2]]), ...(total ? [total, total - sum, rows.reduce((t, r) => t + r[2], 0)] : [])], picks = { more: ['Cost'] };
    for (const v of views(text, 'any', '', picks).views) {
      for (const x of numbersIn(v.input)) assert.ok(known.some(k => Math.abs(k - x) < 1e-6 * Math.max(1, Math.abs(k))), `${v.kind}: ${x} is not in\n${text}`);
      const { check } = load(v.input); assert.equal(check({ focus: 0, count: n }).pass, true, v.kind + '\n' + text);
    }
  }
});
test('columns: names and numbers can be chosen, extra ones drawn beside them, and what is not drawn is still named', () => {
  const table = 'Region,Owner,Orders,Cost ($)\nWest,Ana,10,100\nEast,Raj,12,90', parse = picks => parseTable(table, 'any', 'auto', picks);
  assert.deepEqual([parse().x, parse().y, parse().notes], ['Region', 'Orders', ['Not drawn: Owner, Cost ($). One chart shows one column of numbers, here Orders.']]);
  const own = parse({ name: 'Owner', measure: 'Cost ($)' }); assert.deepEqual([own.x, own.y, own.rows, own.unit], ['Owner', 'Cost ($)', [{ name: 'Ana', value: 100 }, { name: 'Raj', value: 90 }], '$']);
  const both = parse({ more: ['Cost ($)'] }); assert.deepEqual([both.more[0].y, both.rows[0], both.canStack], ['Cost ($)', { name: 'West', value: 10, more: [100] }, false], 'orders and dollars are not parts of one total'); assert.match(both.notes[0], /Not drawn: Owner\. The pictures show Orders and Cost \(\$\)\./);
  assert.deepEqual([parse({ name: 'Nowhere', measure: 'Region' }).x, parse({ measure: 'Region' }).y], ['Region', 'Orders'], 'a choice the table does not have is not used');
  assert.deepEqual(columnsOf(table, 'any', {}), { kind: 'chart', names: ['Region', 'Owner', 'Cost ($)'], numbers: ['Orders', 'Cost ($)'], name: 'Region', measure: 'Orders', repeats: false });
  assert.deepEqual(columnsOf('A,N,N\nx,1,2\ny,3,4', 'any', {}).numbers, ['N (column 2)', 'N (column 3)'], 'two columns with one heading can be told apart'); assert.equal(parseTable('A,N,N\nx,1,2\ny,3,4', 'any', 'auto', { measure: 'N (column 3)' }).total, 6);
  const flow = 'From,To,Orders,Cost\nA,B,3,9\nA,C,4,8'; assert.deepEqual(columnsOf(flow, 'any', { measure: 'Cost' }), { kind: 'flow', names: [], numbers: ['Orders', 'Cost'], measure: 'Cost', repeats: false }); assert.equal(parseTable(flow, 'any', 'auto', { measure: 'Cost' }).rows[0].amount, 9);
  for (const none of ['', 'A,B', 'Task,Start,End\nPlan,2026-01-01,2026-01-05\nBuild,2026-01-06,2026-01-09', 'A,B\nx,y\nz,w']) assert.equal(columnsOf(none, 'any', {}), null, none);
});
test('rows with the same name: asked about, then added up or averaged, and a rate is never added up', () => {
  assert.throws(() => parseTable(REGIONS), e => { assert.equal(e.message, '“West” is in 2 rows. Choose what to do with rows that have the same name, or give each row its own name.'); assert.deepEqual(e.choose, [{ same: 'sum', label: 'Add them up' }, { same: 'average', label: 'Take the simple average' }]); return true; });
  assert.throws(() => parseTable(REGIONS, 'any', 'auto', { measure: 'Rate' }), e => { assert.deepEqual(e.choose, [{ same: 'average', label: 'Take the simple average' }]); return true; });
  const sum = parseTable(REGIONS, 'any', 'auto', { same: 'sum', more: ['Cancelled', 'Rate'] }); assert.deepEqual(sum.rows, [{ name: 'West', value: 30, more: [4, 6] }, { name: 'East', value: 34, more: [6, 7] }]); assert.deepEqual([sum.adds, sum.more.map(c => c.y)], [true, ['Cancelled', 'Simple average of Rate']]);
  assert.equal(sum.notes[0], 'Rows with the same name are added up: 4 rows became 2. Rate gets a simple average instead: every row counts the same, whatever its size.');
  assert.deepEqual(parseTable(REGIONS, 'any', 'auto', { same: 'sum', measure: 'Rate' }).rows.map(r => r.value), [6, 7], 'percentages are averaged even then');
  const mean = parseTable(REGIONS, 'any', 'auto', { same: 'average' }); assert.deepEqual([mean.y, mean.rows[0].value, mean.adds], ['Simple average of Fulfilled', 15, false]); assert.match(mean.notes[0], /^Rows with the same name are combined with a simple average: 4 rows became 2\. Every row counts the same, whatever its size\.$/);
  assert.throws(() => parseTable('A,B\nx,1\nx,2', 'any', 'auto', { same: 'sum' }), /Every row has the same name under A/);
});
test('a total row is taken as the total, never as one more row', () => {
  const t = parseTable(LOAD); assert.deepEqual([t.rows.length, t.total, t.whole, t.adds], [3, 2000000, { name: 'Total', value: 2000000 }, true]); assert.match(t.notes[0], /^“Total” is read as the total of the other rows, so it is not drawn as one of them\.$/);
  assert.match(parseTable(GAP).notes[0], /The other rows add up to 1,992,000, not 2,000,000\./);
  assert.equal(parseTable('A,B\nTotal loss,5\nSome,7').whole, undefined, 'a name that only starts with total'); assert.equal(parseTable('A,B\nTotal loss,5\nx,2\ny,3\nTotal,10').whole.name, 'Total');
  assert.equal(parseTable(GAP, 'any', 'auto', { adds: false }).rows.length, 4, 'the user can say the rows are not parts of a total');
});
test('request: the choices are saved with the project, bounded, and only the user’s own table is drawn unless examples are asked for', async () => {
  const q = cleanRequest({ mode: 'direct', goal: 'g', table: REGIONS, columns: { name: 'Region', more: ['Cancelled', 7, 'x'.repeat(400)], same: 'sum', parts: 'yes', evil: 1, measure: { a: 1 } }, examples: 'yes' }); assert.deepEqual([q.columns, q.examples], [{ name: 'Region', more: ['Cancelled'], same: 'sum' }, false]);
  assert.deepEqual(cleanRequest({ goal: 'g', columns: null, table: '' }).columns, {}); assert.throws(() => cleanRequest({ mode: 'direct', goal: 'g', table: REGIONS }), /is in 2 rows/);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lab-views-')), engine = createEngine({ dir }), wait = async raw => { const job = engine.create({ mode: 'direct', goal: 'Show how each input of the load is accounted for', purpose: 'volume', ...raw }); await job.finished; return job; };
  try {
    const own = await wait({ table: GAP, alternatives: 3 }); assert.deepEqual(own.candidates.map(c => [c.id, c.source, c.form]), [['A', 'table', 'waterfall chart'], ['B', 'table', 'Sankey'], ['C', 'table', 'bar chart']]); assert.match(own.notice, /^“Total” is read as the total/);
    const few = await wait({ table: 'Team,Error rate\nA,5%\nB,9%', alternatives: 4 }); assert.deepEqual([few.candidates.length, few.candidates.every(c => c.source === 'table')], [2, true]); assert.match(few.notice, /^This table gives 2 of the 4 you asked for\. The values under Error rate are not added up/);
    const more = await wait({ table: 'Team,Error rate\nA,5%\nB,9%', alternatives: 4, examples: true }); assert.deepEqual(more.candidates.map(c => c.source), ['table', 'table', 'example', 'example']); assert.ok(more.candidates.filter(c => c.source === 'example').every(c => c.example));
    assert.match((await wait({ table: GAP, alternatives: 2, style: 'Explore 3D' })).notice, /Pictures of a table are 2D/); assert.ok((await wait({ table: '', alternatives: 2 })).candidates.every(c => c.source === 'example'));
  } finally { engine.stopAll?.(); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); }
});
test('the guide: its tables give the pictures and the sentences it quotes', () => {
  const doc = read('docs/v0.37.md'), [adds, gap, regions] = [...doc.matchAll(/```csv\n([\s\S]*?)```/g)].map(m => m[1]), quoted = [...doc.matchAll(/^> (.+)$/gm)].map(m => m[1]);
  assert.deepEqual(views(adds).views.map(v => v.form), ['waterfall chart', 'Sankey', 'share of total', 'bar chart', 'key numbers', 'Pareto chart']);
  let ask; try { parseTable(regions); } catch (e) { ask = e.message; }
  const less = views(gap); assert.deepEqual(quoted, [parseTable(adds).notes[0], parseTable(gap).notes[0], `This table gives ${less.views.length} of the 5 you asked for. ${less.left.join(' ')}`, ask, parseTable(regions, 'any', 'auto', { same: 'sum' }).notes[0]]);
  assert.ok(doc.includes(parseTable(regions, 'any', 'auto', { same: 'sum', more: ['Cancelled', 'Pending', 'On time'] }).notes[1])); assert.equal(views(regions, 'volume', '', { same: 'sum', more: ['Cancelled', 'Pending'] }).views[0].kind, 'panels');
});
test('rows with the same value: no one of them is called the highest, the lowest or the largest', () => {
  const said = (text, picks) => Object.fromEntries(views(text, 'any', '', picks).views.filter(v => !['bar', 'flow'].includes(v.kind)).map(v => { const m = load(v.input).model({ focus: 0 }); return [v.kind, m.summary]; }));
  const two = said('Team,Tickets,Bugs\nA,5,2\nB,5,2\nC,1,1\nD,1,3', { more: ['Bugs'], parts: true });
  assert.equal(two.parts, 'Tickets: 2 parts are the largest, each 5 of 12, 41.7%.'); assert.equal(two.summary, 'Tickets, 4 rows. 2 rows are highest with 5, 2 rows are lowest with 1.');
  assert.equal(two.stacked, '2 rows are the largest, each with 7 of 20.'); assert.equal(two.panels, 'Tickets is highest for 2 rows (5). Bugs is highest for D (3).');
  const level = said('Team,Tickets\nA,5\nB,5\nC,5'); assert.equal(level.summary, 'Tickets, 3 rows. All have 5.'); assert.equal(level.pareto, 'Tickets, 15 in all. No few rows stand out: it takes all 3 to reach 80%.');
});
