// The pictures one table can be drawn as, for Direct mode. Each is an input for the kit (kit/builders.mjs), and every number in it is
// one of the table's, or is added up or counted from its rows here. A picture the data does not support is not offered, and `left`
// says why. The page uses this file too, to say what will be built before it is, so it uses nothing from Node or the kit.
import { inputFrom, shortNames, plain, unitSaid, UNITS, DATED } from './table.mjs';
import { gapOf, sumOf } from './numbers.mjs';

export const FORMS = { bar: 'bar chart', line: 'line chart', pareto: 'Pareto chart', waterfall: 'waterfall chart', parts: 'share of total', summary: 'key numbers', stacked: 'stacked bar chart', panels: 'bars side by side',
  flow: 'Sankey', sequence: 'sequence diagram', architecture: 'architecture diagram', timeline: 'Gantt timeline' };
const WHY = { bar: 'Compare the values in your table directly.', line: 'See how the values in your table move over time.', pareto: 'See which few rows make up most of the total.', waterfall: 'See how the rows add up, and whether anything is missing.',
  parts: 'See what share of the total each row has.', summary: 'Read the main numbers at a glance.', stacked: 'Compare totals and what each is made of.', panels: 'Compare the rows on every column you chose, each on its own scale.',
  flow: 'See where the amounts in your table go.', sequence: 'Follow the messages in your table in order.', architecture: 'See what your table connects.', timeline: 'See when the tasks in your table run.' };
// What each goal is best served by, first to last. A form the brief names goes ahead of them.
const ORDER = { volume: ['waterfall', 'flow', 'parts', 'bar', 'summary', 'pareto'], trend: ['bar', 'pareto', 'parts', 'summary', 'waterfall', 'flow'], process: ['flow', 'bar', 'parts', 'waterfall', 'summary', 'pareto'], any: ['bar', 'parts', 'pareto', 'waterfall', 'summary', 'flow'] };
const NAMED = [['pareto', /\bpareto\b|\b80[ /-]?20\b|vital few/i], ['waterfall', /\bwaterfall\b|\bbridge chart\b|\breconcil/i], ['stacked', /\bstacked\b/i], ['parts', /\bshares? of\b|\bproportions?\b|\bpie\b|\bdonut\b|\bparts? of (a|the) whole\b/i],
  ['summary', /\bkpis?\b|\bkey (numbers|figures|metrics)\b|\bscorecard\b/i], ['flow', /\bsankey\b/i], ['bar', /\bbar chart\b/i], ['line', /\bline chart\b/i], ['panels', /\bside by side\b/i]];
const listed = a => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1));
// A heading as the picture shows it, with the unit and the scale the values are in.
const measured = (heading, unit, scale, most) => {
  const says = [unitSaid(unit, heading), scale].filter(Boolean).join(', '), room = most - (says ? says.length + 3 : 0), h = plain(heading) || 'Value';
  return (h.length > room ? h.slice(0, Math.max(3, room - 1)).trim() + '…' : h) + (says ? ' (' + says + ')' : '');
};
const scaleOf = values => UNITS.find(u => Math.max(...values.map(Math.abs)) / u[0] <= 1e9);

function fromRows(table, title, note) {
  const views = [], left = [], { rows, whole, totals, adds } = table, add = (kind, input, why = WHY[kind]) => views.push({ kind, form: FORMS[kind], why, input });
  const base = inputFrom(table, title); add(base.input.mark, base.input); base.notes.forEach(note);
  const names = shortNames(rows.map(r => r.name)), name = plain(table.x).slice(0, 40).trim() || 'Name', dated = rows.every(r => DATED.test(r.name)), below = rows.some(r => r.value < 0), some = rows.some(r => r.value > 0);
  const [by, word] = scaleOf([...rows.map(r => r.value), table.total, whole?.value ?? 0]) || [], sum = table.total;
  if (by) {
    const one = { name, measure: measured(table.y, table.unit, word.slice(1), 60), rows: names.map((n, i) => ({ name: n, value: rows[i].value / by })) }, input = kind => ({ kind, title, ...one, ...(whole ? { total: { name: shortNames([whole.name])[0], value: whole.value / by } } : {}) });
    const gap = whole ? gapOf([whole.value], rows.map(r => r.value)) : 0, open = gap !== 0, parts = adds && !below && some && !open;
    if (adds) add('waterfall', input('waterfall'));
    if (parts && !dated && rows.length <= 8) add('parts', { kind: 'parts', title, ...one });
    if (parts && !dated && rows.length > 2 && table.unit !== '%') add('pareto', { kind: 'pareto', title, ...one });
    add('summary', { ...input('summary'), adds, dated });
    const kept = one.rows.filter(r => r.value > 0);
    if (adds && !below && !dated && table.unit !== '%' && kept.length > 1 && (!open || gap > 0) && kept.length + (open ? 1 : 0) <= 23) {
      const [from, lost, ...to] = shortNames([whole?.name || 'Total', 'Not accounted for', ...kept.map(r => r.name)]);
      add('flow', { kind: 'flow', title, measure: measured(table.y, table.unit, word.slice(1), 32), links: [...kept.map((r, i) => ({ from, to: to[i], amount: r.value })), ...(open ? [{ from, to: lost, amount: gap / by }] : [])] }, 'See the total divide into the rows of your table.');
    }
    if (!adds) left.push('The values under ' + table.y + ' are not added up, so there is no total, no share and no waterfall.');
    else if (below) left.push('Some values are below zero, so there are no shares.');
    else if (open) left.push('The rows do not add up to ' + whole.name + ', so there are no shares.');
    else if (dated) left.push('The rows are dates, so there are no shares.');
  } else left.push('The total is too large for the other pictures.');
  if (table.more) {
    const all = [{ y: table.y, unit: table.unit }, ...table.more], values = all.map((_, k) => rows.map(r => (k ? r.more[k - 1] : r.value))), minus = all.findIndex((_, k) => values[k].some(v => v < 0)), empty = all.findIndex((_, k) => !values[k].some(v => v > 0));
    if (minus >= 0) left.unshift(all[minus].y + ' has values below zero, so the columns are not drawn side by side.');
    else if (empty >= 0) left.unshift(all[empty].y + ' has no value above zero, so the columns are not drawn side by side.');
    else {
      const build = scales => ({ title, name, measures: distinct(all.map((c, k) => measured(c.y, c.unit, scales[k][1].slice(1), 60))), rows: names.map((n, i) => ({ name: n, values: values.map((v, k) => v[i] / scales[k][0]) })),
        ...(totals ? { total: { name: shortNames([totals.name])[0], values: totals.values.map((v, k) => (v === null ? null : v / scales[k][0])) } } : {}) });
      const own = values.map((v, k) => scaleOf([...v, totals?.values[k] ?? 0])), shared = scaleOf([...rows.map((_, i) => values.reduce((n, v) => n + v[i], 0)), ...(totals?.values || [])].map(Number));
      if (own.every(Boolean)) add('panels', { kind: 'panels', ...build(own) }, 'Compare the rows on ' + listed(all.map(c => c.y)) + ', each on its own scale.');
      if (table.parts && shared) add('stacked', { kind: 'stacked', ...build(all.map(() => shared)) });
      if (!own.every(Boolean)) left.unshift('A value is too large to draw the columns side by side.');
    }
  }
  return { views, left };
}
const distinct = list => list.map((n, i) => (list.indexOf(n) === i ? n : n.slice(0, 56) + ' ' + (i + 1)));

// A diagram's rows hold numbers of their own: what arrives at each end, how long each task takes, how much each one sends.
function derived(table, title) {
  const { kind, rows } = table, count = (key, list) => { const m = new Map(), first = new Map(); for (const [n, v] of list) { const k = key(n); if (!first.has(k)) first.set(k, n); m.set(k, [...(m.get(k) || []), v]); } return [...m].map(([k, all]) => ({ name: first.get(k), value: sumOf(all) })); }, key = n => n.replace(/\s+/g, ' ').toLowerCase();
  let out = null;
  if (kind === 'flow') { const leaves = new Set(rows.filter(r => r.amount).map(r => key(r.from))); out = { x: 'Where it ends', y: table.columns[2], unit: table.unit, adds: true, rows: count(key, rows.filter(r => r.amount && !leaves.has(key(r.to))).map(r => [r.to, r.amount])), why: 'What arrives at each end of the flow, added up from your rows.', none: 'The flow has one end, so there is nothing more to compare.' }; }
  if (kind === 'sequence') out = { x: 'Sender', y: 'Messages sent', adds: true, rows: count(key, rows.map(r => [r.from, 1])), why: 'How many messages each participant sends, counted from your rows.', none: 'One participant sends every message, so there is nothing more to compare.' };
  if (kind === 'architecture') out = { x: 'System', y: 'Connections', adds: false, rows: count(key, rows.filter(r => r.to).flatMap(r => [[r.from, 1], [r.to, 1]])), why: 'How many connections each system has, counted from your rows.', none: 'There is nothing more to compare.' };
  if (kind === 'timeline') out = { x: 'Task', y: 'Days', adds: false, rows: rows.every(r => r.end) ? shortNames(rows.map(r => r.name)).map((name, i) => ({ name, value: Math.round((Date.parse(rows[i].end) - Date.parse(rows[i].start)) / 864e5) + 1 })) : [], why: 'How many days each task takes, first and last day included.', none: 'Not every task has an end date, so their lengths are not compared.' };
  const { why, none, ...t } = out; if (t.rows.length < 2 || t.rows.length > 32) return { views: [], left: [none] };
  const made = fromRows({ ...t, total: sumOf(t.rows.map(r => r.value)), numbers: null, notes: [] }, title, () => {});
  return { views: made.views.filter(v => ['bar', 'line', 'parts', 'pareto', 'summary'].includes(v.kind)).map(v => ({ ...v, why, ...(v.kind === 'line' ? { kind: 'bar', form: FORMS.bar, input: { ...v.input, mark: 'bar' } } : {}) })), left: [] };
}

// { views, notes, left }: the pictures in the order to build them, how the table was read, and why others are not offered.
export function viewsFrom(table, title, purpose, goal = '') {
  const notes = [], note = n => { if (!notes.includes(n)) notes.push(n); };
  let views, left;
  if (table.kind) {
    const first = inputFrom(table, title), more = derived(table, title); first.notes.forEach(note);
    ({ views, left } = more); const own = { kind: table.kind, form: FORMS[table.kind], why: WHY[table.kind], input: first.input };
    return { views: [own, ...sorted(views, 'trend', goal)], notes, left };
  }
  ({ views, left } = fromRows(table, title, note));
  return { views: sorted(views, purpose, goal), notes, left };
}
function sorted(views, purpose, goal) {
  const wanted = NAMED.filter(([, re]) => re.test(goal)).map(([k]) => k), order = [...wanted, 'stacked', 'panels', ...(ORDER[purpose] || ORDER.any).flatMap(k => (k === 'bar' ? ['bar', 'line'] : [k]))];
  // a time series reads as a line before anything else
  if (views.some(v => v.kind === 'line') && !wanted.length) order.unshift('line');
  return views.slice().sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));
}
