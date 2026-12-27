// How a pasted table's numbers are read: a value is right, or the Studio asks or stops. Nothing is changed or dropped in silence.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { root, read } from '../helpers.mjs';
import { parseTable, chartFrom, inputFrom } from '../../studio/table.mjs';
import { readCell, headUnit } from '../../studio/numbers.mjs';
import { cleanRequest, createEngine } from '../../studio/engine.mjs';
import { validateChart } from '../../kit/declarative.mjs';
import { dataLesson } from '../../kit/builders.mjs';

const values = (text, numbers) => parseTable(text, '', numbers).rows.map(r => r.value ?? r.amount);
const refused = (text, numbers) => { try { parseTable(text, '', numbers); } catch (e) { return e; } assert.fail('read without a word: ' + text); };
const REVIEW = { comma: 'Outcome,Orders\nA,"1,5"\nB,"2,5"', percent: 'Outcome,Orders\nA,20%\nB,3', more: 'Outcome,Orders,Revenue\nA,10,300\nB,12,500' };

test('numbers: “1,5” is asked about, never read as 15', () => {
  for (const text of [REVIEW.comma, 'Outcome\tOrders\nA\t1,5\nB\t2,5', 'Outcome;Orders\nA;1,5\nB;2,5', 'From\tTo\tAmount\nA\tB\t1,5\nB\tC\t2,5']) {
    const e = refused(text), name = text.startsWith('From') ? 'Amount' : 'Orders';
    assert.equal(e.message, '“1,5” (row 1, ' + name + ') is not clear: with a decimal comma it is 1.5. Choose that number format or correct the table.');
    assert.deepEqual(e.choose, [{ numbers: 'comma', value: '1.5', label: 'Decimal comma: 1,5 is 1.5' }]);
    assert.deepEqual(values(text, 'comma'), [1.5, 2.5]);
  }
  assert.equal(refused(REVIEW.comma, 'point').message, 'Row 1: “1,5” under Orders does not fit a decimal point. Choose another number format or correct the table.');
  assert.match(refused('Outcome,Orders\nA,"1,2,3"\nB,5').message, /^Row 1: “1,2,3” under Orders is not a number\.$/);
});
test('numbers: “1.234” is asked about when nothing else settles it', () => {
  const e = refused('Outcome,Orders\nA,1.234\nB,2.500');
  assert.equal(e.message, '“1.234” (row 1, Orders) could be 1.234 or 1234. Choose a number format.');
  assert.deepEqual(e.choose.map(c => c.label), ['Decimal point: 1.234 is 1.234', 'Decimal comma: 1.234 is 1234']);
  assert.deepEqual([values('Outcome,Orders\nA,1.234\nB,2.500', 'point'), values('Outcome,Orders\nA,1.234\nB,2.500', 'comma')], [[1.234, 2.5], [1234, 2500]]);
  // another cell, or another column, settles it
  assert.deepEqual(values('Outcome,Orders\nA,1.234\nB,2.5'), [1.234, 2.5]);
  assert.deepEqual(values('Outcome;Orders;Cost\nA;1.234;0,5\nB;2.500;7,25'), [1234, 2500]);
});
test('numbers: each usual way of writing them is read as it was meant', () => {
  for (const [cell, value] of [['1,846,000', 1846000], ['1,234', 1234], ['1,23,456', 123456], ['12,34,567.5', 1234567.5], ['1.234,56', 1234.56], ['1.234.567', 1234567], ['1 234 567', 1234567], ["1'234.50", 1234.5], ['0,5', 0.5], ['.5', 0.5], ['-3', -3], ['−3', -3], ['$1,200.50', 1200.5], ['1.234,50 €', 1234.5], ['US$5', 5], ['45 %', 45]]) {
    const { rows } = parseTable('Outcome\tOrders\nA\t' + cell + '\nB\t' + cell); assert.deepEqual(rows.map(r => r.value), [value, value], cell);
  }
  const euro = parseTable('Outcome;Orders\nA;1.234,56\nB;2');
  assert.deepEqual([euro.rows[1].value, euro.numbers, euro.notes], [2, 'comma', ['The numbers under Orders are read with a decimal comma: “1.234,56” is 1234.56.']]);
  assert.match(refused('Outcome\tOrders\nA\t0,5\nB\t2.75').message, /^The numbers under Orders are written in two ways: “2\.75” \(row 2\) .* “0,5” \(row 1\) has a decimal comma\. Write them the same way\.$/);
  for (const c of ['1,2,3', '12.3.26', '2026-03-09', '$5%', '€5 $', '1..5', '1,', '--5', 'n/a', '']) assert.equal(readCell(c), null, c);
});
test('units: one column has one unit, or it is refused with both rows named', () => {
  for (const [a, b, says] of [['20%', '3', 'mix percent with plain numbers: “20%” in row 1 and “3” in row 2. Write the unit in every row or in the heading.'], ['$20', '€30', 'have different currencies: “$20” in row 1 and “€30” in row 2. Use one for the whole column.'],
    ['$20', '30', 'mix dollars with plain numbers: “$20” in row 1 and “30” in row 2. Write the unit in every row or in the heading.'], ['20%', '$3', 'have different units: “20%” in row 1 and “$3” in row 2. Use one for the whole column.']]) {
    assert.equal(refused('Outcome,Orders\nA,' + a + '\nB,' + b).message, 'The numbers under Orders ' + says);
    assert.equal(refused('From,To,Amount\nA,B,' + a + '\nB,C,' + b).message, 'The numbers under Amount ' + says);
  }
  assert.equal(refused('Outcome,Revenue ($)\nA,€20\nB,€3').message, 'The heading Revenue ($) says dollars, and row 1 has “€20”. Use one for the whole column.');
  assert.deepEqual(values('Outcome,Revenue ($)\nA,$20\nB,30'), [20, 30]); assert.deepEqual(values('Outcome,Orders\nA,$20\nB,0'), [20, 0]);
  assert.equal(parseTable('Outcome,Orders\nA,$20\nB,30 USD').unit, 'USD');
  assert.deepEqual(['Share (%)', 'Cost ($)', 'Revenue USD', 'Cost in EUR', 'CADENCE', 'Weight', 'Orders'].map(headUnit), ['%', '$', 'USD', 'EUR', '', '', '']);
});
test('units: the picture names the unit, once', () => {
  const y = text => validateChart(chartFrom(parseTable(text), 'T').chart).y;
  assert.equal(y('Outcome,Orders\nA,20%\nB,30%'), 'Orders_percent'); assert.equal(y('Region,Revenue\nA,€20\nB,€30'), 'Revenue_euros');
  assert.equal(y('Region,Revenue USD\nA,20\nB,30'), 'Revenue_USD'); assert.equal(y('Region,Revenue\nA,"$2,000,000,000"\nB,$5'), 'Revenue_dollars_millions');
  const flow = inputFrom(parseTable('From,To,Amount\nA,B,$20\nB,C,$5'), 'T'); assert.equal(flow.input.measure, 'Amount (dollars)'); assert.ok(dataLesson(flow.input));
  for (const unit of ['US$', 'CA$', '¥', '₹', '£']) { const { input } = inputFrom(parseTable('From,To,Amount of money\nA,B,' + unit + '2000000000000\nB,C,' + unit + '5'), 'T'); assert.ok(input.measure.length <= 32, input.measure); assert.ok(dataLesson(input)); }
});
test('columns: what is not drawn is named, with the reason when a column could not be read', () => {
  const notes = text => inputFrom(parseTable(text), 'T').notes.join(' ');
  assert.equal(notes(REVIEW.more), 'Not drawn: Revenue. One chart shows one column of numbers, here Orders.');
  assert.equal(notes('Outcome,Orders,Revenue\nA,n/a,300\nB,12,500'), 'Not drawn: Orders. One chart shows one column of numbers, here Revenue. Orders has “n/a” in row 1.');
  assert.equal(notes('From,To,Amount,Cost\nA,B,5,1\nB,C,4,2'), '“B” receives 5 and passes on 4, which is 1 less. Not drawn: Cost. A flow shows one amount, here Amount.');
  assert.match(notes('Task,Start,End,Owner\nPlan,2026-01-05,2026-01-09,Sam\nBuild,2026-01-10,2026-02-01,Ana'), /Not drawn: Owner\. A timeline shows the task and its dates\./);
  assert.equal(notes('Outcome,Orders\nA,1\nB,2'), ''); assert.equal(notes('#,Outcome,Orders\n1,A,5\n2,B,6'), '');
  assert.deepEqual(parseTable('#,Outcome,Orders\n1,A,5\n2,B,6').rows[0], { name: 'A', value: 5 }, 'a row number is neither the name nor the value');
  assert.match(refused('Outcome,Orders\nA,1\nB,2\nC,n/a').message, /^Row 3: “n\/a” under Orders is not a number\.$/);
});
test('request: the chosen format is saved with the project, reaches both modes, and an older project still opens', async () => {
  for (const mode of ['claude', 'direct']) {
    const r = cleanRequest({ goal: 'g', mode, table: REVIEW.comma, numbers: 'comma' });
    assert.deepEqual([r.numbers, r.table.rows.map(x => x.value), r.table.numbers], ['comma', [1.5, 2.5], 'comma']);
    assert.throws(() => cleanRequest({ goal: 'g', mode, table: REVIEW.comma }), /is not clear/); assert.throws(() => cleanRequest({ goal: 'g', mode, table: REVIEW.percent }), /mix percent/);
    assert.equal(cleanRequest({ goal: 'g', mode, numbers: 'x' }).numbers, 'auto');
  }
  assert.deepEqual(chartFrom({ x: 'A', y: 'B', rows: [{ name: 'x', value: 1 }, { name: 'y', value: 2 }], total: 3 }, 'T').notes, []);
  const prompts = [], dir = path.join(root, '.work/numbers-ask'); fs.rmSync(dir, { recursive: true, force: true });
  const engine = createEngine({ dir, ask: async p => { prompts.push(p); throw Error('stop here'); } });
  for (const [table, numbers] of [['Outcome;Orders;Region\nA;"1,5 €";N\nB;"2,5 €";S', 'comma'], ['From;To;Amount\nA;B;1.234,5 €\nB;C;0,5 €', 'auto']]) {
    const job = engine.create({ goal: 'g', mode: 'claude', table, numbers, alternatives: 1 }); await job.finished;
    assert.match(job.notice, /read with a decimal comma/);
    if (numbers === 'comma') assert.match(job.notice, /Not drawn: Region/);
    assert.equal(JSON.parse(fs.readFileSync(path.join(dir, job.id, 'job.json'), 'utf8')).request.numbers, numbers);
  }
  assert.match(prompts[0], /\[\["A",1\.5\],\["B",2\.5\]\]/); assert.match(prompts[0], /The values under Orders are in euros/);
  assert.ok(prompts.some(p => /\[\["A","B",1234\.5\],\["B","C",0\.5\]\]/.test(p)), 'Claude gets the amounts as they were read');
});
test('the kit and the Lab import take numbers only, so no text is guessed at there', () => {
  const chart = v => ({ title: 'T', mark: 'bar', data: { values: [{ a: 'x', b: v }, { a: 'y', b: 2 }] }, encoding: { x: { field: 'a', type: 'nominal' }, y: { field: 'b', type: 'quantitative' } } });
  for (const v of ['1,5', '1.5', '20%', '$20']) assert.throws(() => validateChart(chart(v)), v);
  for (const f of ['numbers.mjs', 'table.mjs', 'views.mjs']) assert.doesNotMatch(read('studio/' + f), /from 'node:|require\(|process\./, f + ' also runs in the page');
});
