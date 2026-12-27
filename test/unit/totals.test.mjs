// A total in the table is compared with the rows in every column drawn, as the numbers were written and before they are scaled. A gap is told in
// every picture and note, however small it is, and decimals raise no false alarm.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { read, root } from '../helpers.mjs';
import * as kit from '../../kit/declarative.mjs';
import * as numbers from '../../studio/numbers.mjs';
import { dataLesson } from '../../kit/builders.mjs';
import { parseTable } from '../../studio/table.mjs';
import { viewsFrom } from '../../studio/views.mjs';
import { createEngine } from '../../studio/engine.mjs';

const csv = [...read('docs/v0.37.1.md').matchAll(/```csv\n([\s\S]*?)```/g)].map(m => m[1].trim()), [TWO, ONE, LOSS, DECIMALS] = csv;
const quoted = [...read('docs/v0.37.1.md').matchAll(/^> (.*)$/gm)].map(m => m[1]);
const table = (text, picks) => parseTable(text, 'volume', 'auto', picks), noted = (text, picks) => table(text, picks).notes.join(' ');
// every picture of a table at the start of its control: { waterfall: { model, check }, … }, each of them checked
const draw = (text, picks) => Object.fromEntries(viewsFrom(table(text, picks), 'T', 'any', '').views.map(v => {
  const { spec } = dataLesson(v.input).lesson, run = new Function(spec.modelCode + '\n' + spec.checkCode + '\nreturn { model, check };')(), p = Object.fromEntries(spec.params.map(q => [q.id, q.value])), check = run.check(p);
  assert.equal(check.pass, true, v.kind + ': ' + check.detail); return [v.kind, { model: run.model(p), detail: check.detail }];
}));
const page = {}; page.window = page; vm.runInNewContext(read('kit/textview.js') + ';this.labText = this.labText || window.labText', page);
const text = m => JSON.stringify(page.labText.view(m));
const REVENUE = 'Under Revenue the other rows add up to 800, not 950.', ORDERS = 'Under Orders the other rows add up to 22, not 25.';
const swap = t => t.split('\n').map(l => { const [a, b, c] = l.split(','); return [a, c, b].join(','); }).join('\n');

test('a total is compared in every column that is drawn, whichever comes first', () => {
  assert.equal(noted(TWO, { more: ['Revenue'] }), quoted[0]); assert.ok(quoted[0].endsWith(REVENUE));
  const first = draw(TWO, { more: ['Revenue'] }), other = draw(swap(TWO), { more: ['Orders'] });
  for (const d of [first, other]) assert.match(d.panels.model.summary, /Revenue: the rows add up to 800, not the 950 under Total\./);
  assert.ok(first.parts && first.waterfall, 'Orders reconciles, so its own pictures stay'); assert.match(first.waterfall.model.summary, /That is what the table gives under Total/);
  assert.match(noted(swap(TWO), { more: ['Orders'] }), new RegExp(REVENUE)); assert.equal(other.parts, undefined, 'no shares of a total the rows miss'); assert.equal(other.pareto, undefined);
  assert.match(other.waterfall.model.summary, /The table gives 950 under Total, so 150 is not accounted for/); assert.match(other.summary.model.summary, /add up to 800, not the 950/);
});
test('a total that fits no column is still read as one, and each gap is named', () => {
  const NEITHER = TWO.replace('22', '25'), d = draw(NEITHER, { more: ['Revenue'] });
  assert.ok(noted(NEITHER, { more: ['Revenue'] }).endsWith(ORDERS + ' ' + REVENUE));
  assert.match(d.panels.model.summary, /Orders: the rows add up to 22, not the 25 under Total\. Revenue: the rows add up to 800, not the 950/); assert.match(d.waterfall.model.summary, /so 3 is not accounted for/);
  const over = draw(TWO.replace('950', '700').replace('22', '20'), { more: ['Revenue'] }); assert.match(over.waterfall.model.summary, /so 2 is counted too often/); assert.match(over.panels.model.summary, /add up to 800, not the 700/);
  // the same with a third column that does add up, and with stacked columns
  const three = 'Region,Kept,Cancelled,Pending\nN,10,1,2\nS,20,3,4\nTotal,30,5,6', stacked = draw(three, { more: ['Cancelled', 'Pending'], parts: true });
  assert.match(stacked.stacked.model.summary, /Cancelled.*4.*5/); assert.doesNotMatch(noted(three, { more: ['Cancelled', 'Pending'] }), /Under (Kept|Pending)/);
});
test('a rate or an average has no total: the row is held against the other columns only, and that is said', () => {
  const rate = 'Step,Rate,Orders\nA,5%,300\nB,7%,500\nTotal,6%,950';
  assert.match(noted(rate, { more: ['Orders'] }), /Under Orders the other rows add up to 800, not 950\. Its Rate is left out too, because that is not added up\./);
  const d = draw(rate, { more: ['Orders'] }); assert.match(d.panels.model.summary, /Orders: the rows add up to 800, not the 950/); assert.doesNotMatch(d.panels.model.summary, /Rate[^.]*add up/); assert.equal(d.waterfall, undefined);
  const alone = 'Step,Rate\nA,5%\nB,7%\nTotal,6%', t = table(alone); assert.equal(t.rows.length, 3, 'nothing to compare, so no row is taken away'); assert.match(t.notes.join(' '), /“Total” is drawn as a row like the others/);
});
test('one record missing in two billion is told in the note, in every picture and in its text version', () => {
  assert.ok(noted(ONE).startsWith(quoted[1]), noted(ONE)); assert.match(quoted[1], /add up to 1,999,999,999, not 2,000,000,000\./);
  const v = viewsFrom(table(ONE), 'T', 'any', ''), d = draw(ONE); assert.deepEqual(Object.keys(d).sort(), ['bar', 'flow', 'summary', 'waterfall'], 'no shares and no Pareto'); assert.match(v.left.join(), /do not add up to Total, so there are no shares/);
  assert.match(d.waterfall.model.summary, /add up to 1,999\.999999\. The table gives 2,000 under Total, so 0\.000001 is not accounted for/); assert.match(d.waterfall.detail, /1,999\.999999, against 2,000/);
  assert.match(d.flow.model.summary, /Rejected \(0\.000001, under 1%\), Not accounted for \(0\.000001, under 1%\)/); assert.match(d.flow.model.summary, /Loaded \(1,999\.999998, over 99%\)/);
  const card = name => d.summary.model.cards.find(c => c.name === name); assert.equal(card('Not accounted for').value, 0.000001); assert.equal(card('Difference'), undefined);
  assert.match(d.bar.model.summary, /Loaded 1,999\.999998 · Rejected 0\.000001/);
  for (const [kind, { model }] of Object.entries(d)) assert.match(text(model), /1,?999\.99999[89]/, kind + ' as text');
  for (const [kind, { model }] of Object.entries(d)) assert.doesNotMatch(model.summary, /That is what the table gives|\b100%|\(0[,)]/, kind);
});
test('a gap is named in words however many rows are larger, and tables made at random are told right', () => {
  const many = 'Step,Records\n' + [500, 400, 300, 200, 100, 50].map((v, i) => 'r' + i + ',' + v).join('\n') + '\nTotal,1551', { flow } = draw(many);
  assert.match(flow.model.summary, /r2 \(300, 19%\), Not accounted for \(1, under 1%\) and 3 more\./);
  const spec = dataLesson(viewsFrom(table(many), 'T', 'volume', '').views.find(v => v.kind === 'flow').input).lesson.spec, model = new Function(spec.modelCode + '\nreturn model;')(); assert.match(model({ [spec.params[0].id]: 1 }).summary, /out to .*Not accounted for \(1\)/);
  // the reference counts in whole cents, thousandths and so on, so it is exact
  let seed = 7; const pick = n => { seed = (seed * 1664525 + 1013904223) >>> 0; return Math.floor(seed / 2 ** 32 * n); };
  for (let i = 0; i < 400; i++) {
    const places = pick(5), size = 10 ** (1 + pick(10)), columns = Array.from({ length: 1 + pick(3) }, () => Array.from({ length: 2 + i % 6 }, () => 1 + pick(size))), off = columns.map(() => pick(4) - 1);
    const say = v => { const s = String(v).padStart(places + 1, '0'); return places ? s.slice(0, -places) + '.' + s.slice(-places) : s; }, totals = columns.map((c, k) => c.reduce((a, b) => a + b, 0) + off[k]);
    const csv = ['Name,' + columns.map((_, k) => 'M' + k), ...columns[0].map((_, r) => 'r' + r + ',' + columns.map(c => say(c[r]))), 'Total,' + totals.map(say)].join('\n'), note = parseTable(csv, 'any', 'point', { more: columns.slice(1).map((_, k) => 'M' + (k + 1)) }).notes.join(' ');
    columns.forEach((_, k) => assert.equal(note.includes(columns.length > 1 ? 'Under M' + k + ' the other rows' : 'The other rows add up'), off[k] !== 0, note + '\n' + csv));
  }
});
test('a table that adds up says so, at two billion and in decimals', () => {
  for (const t of [ONE.replace('Rejected,1', 'Rejected,2'), DECIMALS, 'A,B\nx,0.7\ny,0.1\nz,0.3\nTotal,1.1', 'A,B\nx,1.10\ny,2.20\nTotal,3.30', 'A,B\nx,-0.1\ny,0.3\nTotal,0.2']) {
    assert.doesNotMatch(noted(t), /add up to/, t); const d = draw(t); assert.match(d.waterfall.model.summary, /That is what the table gives under Total\./, t); assert.equal(d.summary.model.cards.find(c => c.name === 'Difference').value, 0, t);
  }
  const d = draw(ONE.replace('Rejected,1', 'Rejected,2')); assert.match(d.parts.model.summary, /over 99\.9%/); assert.match(JSON.stringify(d.summary.model.cards), /under 0\.1% of the total/);
  // no margin for rounding either: three thirds of 100 are not 100
  assert.match(noted('A,B\nx,33.33\ny,33.33\nz,33.33\nTotal,100'), /add up to 99\.99, not 100\./); assert.match(noted('A,B\nx,33.33333333\ny,33.33333333\nz,33.33333333\nTotal,100'), /99\.99999999, not 100\./);
});
test('a flow that loses one record in two billion says so', () => {
  assert.ok(noted(LOSS).startsWith(quoted[2]), noted(LOSS)); assert.match(quoted[2], /which is 1 less\./); assert.doesNotMatch(noted(LOSS.replace('Rejected,1', 'Rejected,2')), /passes on/);
  assert.match(noted(LOSS.replace('Rejected,1', 'Rejected,5')), /which is 3 more\./); assert.doesNotMatch(noted('From,To,Amount\nA,B,0.3\nB,C,0.1\nB,D,0.2'), /passes on/);
  assert.match(draw(LOSS).flow.model.summary, /1,999\.999998/);
});
test('sums are exact on the numbers as written, and the kit and the Studio count alike', () => {
  for (const f of ['sumOf', 'gapOf']) assert.equal(numbers[f].toString(), kit[f].toString(), f + ' is the same in both places');
  assert.equal(kit.sumOf([0.1, 0.2]), 0.3); assert.equal(kit.sumOf([]), 0); assert.equal(kit.sumOf([1e-7, -0.05, 2e21]), 2e21); assert.equal(kit.gapOf([2000000000], [1999999998, 1]), 1); assert.equal(kit.gapOf([2000], [1999.999998, 0.000001]), 0.000001);
  assert.equal(kit.gapOf([1e15], [999999999999998, 1]), 1, 'zeros at the end are digits that count'); assert.equal(kit.gapOf([0.3], [0.1 + 0.2]), 0, 'a number the spreadsheet worked out'); assert.equal(kit.gapOf([1], [1 / 3, 1 / 3, 1 / 3]), 0); assert.notEqual(kit.gapOf([1], [0.3333, 0.3333, 0.3333]), 0);
  assert.deepEqual([0.000001, 1999.999998, 1846000, 50 / 3, 1e-10, 0, -0.5].map(kit.num), ['0.000001', '1,999.999998', '1,846,000', '16.666667', '0.0000000001', '0', '-0.5']);
  assert.deepEqual([0, 5e-8, 12.5, 40, 99.9999, 100].map(kit.pct), ['0%', 'under 0.1%', '12.5%', '40%', 'over 99.9%', '100%']); assert.deepEqual([0, 5e-8, 99.9999, 100].map(numbers.percent), ['0.0%', 'under 0.1%', 'over 99.9%', '100.0%']);
});
test('a number too long to be kept exactly is refused with its row, one that runs on is read', () => {
  assert.throws(() => table('A,B\nx,9007199254740993\ny,1'), /Row 1: “9007199254740993” under B has more than 15 digits/); assert.throws(() => table('A,B\nx,1\ny,"12,345,678,901,234.56"'), /Row 2: .*more than 15 digits/);
  assert.equal(table('A,B\nx,0.30000000000000004\ny,1').rows[0].value, 0.30000000000000004); assert.equal(table('A,B\nx,5000000000000000000\ny,1').rows[0].value, 5e18, 'zeros at the end are not lost');
  assert.doesNotMatch(noted('A,B\nx,16.666666666666668\ny,83.33333333333333\nTotal,100'), /add up to/);
});
test('an average is called a simple average, and every row counts the same', () => {
  const t = table('Region,Orders\nWest,10\nWest,10000\nEast,5', { same: 'average' });
  assert.equal(t.y, 'Simple average of Orders'); assert.equal(t.rows[0].value, 5005); assert.match(t.notes.join(' '), /simple average.*Every row counts the same, whatever its size\./);
  for (const f of ['studio/app.js', 'studio/table.mjs', 'docs/v0.37.md']) assert.doesNotMatch(read(f), /Average them|'Average |\*Average /, f);
});
test('the kit refuses shares of a total its rows do not reach, and a total that does not fit the columns', () => {
  const rows = [{ name: 'a', value: 1999.999998 }, { name: 'b', value: 0.000001 }], one = kind => ({ kind, title: 'T', name: 'N', measure: 'M', rows: kind === 'pareto' ? [...rows, { name: 'c', value: 0.5 }] : rows });
  for (const kind of ['parts', 'pareto']) { dataLesson(one(kind)); assert.throws(() => dataLesson({ ...one(kind), total: { name: 'Total', value: 2001 } }), /add up|total/i, kind); }
  assert.throws(() => dataLesson({ ...one('parts'), total: { name: 'Total', value: 2000 } }), Error);
  const many = { kind: 'panels', title: 'T', name: 'N', measures: ['M', 'K'], rows: [{ name: 'a', values: [1, 2] }, { name: 'b', values: [3, 4] }] }; dataLesson({ ...many, total: { name: 'Total', values: [4, null] } });
  for (const total of [{ name: 'Total', values: [4] }, { name: 'Total', values: ['4', 6] }, { name: '<b>', values: [4, 6] }, { name: 'Total', values: [4, 6], href: 'x' }, 4]) assert.throws(() => dataLesson({ ...many, total }), Error, JSON.stringify(total));
});
test('Claude is told each total of the table, and where the rows miss it', async () => {
  const prompts = [], dir = path.join(root, '.work/totals-ask'); fs.rmSync(dir, { recursive: true, force: true });
  const engine = createEngine({ dir, ask: async p => { prompts.push(p); throw Error('stop here'); } }), told = async (t, extra) => { prompts.length = 0; const job = engine.create({ goal: 'g', mode: 'claude', table: t, alternatives: 1, ...extra }); await job.finished; return prompts.join('\n'); };
  assert.match(await told(TWO, { columns: { more: ['Revenue'] } }), /also gives "Total": Orders 22, Revenue 950, the total of these rows.*Under Revenue the rows add up to 800, not 950: say so/);
  assert.match(await told(ONE), /Under Records the rows add up to 1999999999, not 2000000000: say so/); assert.doesNotMatch(await told(ONE.replace('Rejected,1', 'Rejected,2')), /not 2000000000/);
  fs.rmSync(dir, { recursive: true, force: true });
});
