// More pictures of one table of names and numbers: a Pareto chart, a waterfall, shares of a total, key numbers, stacked bars and
// bars side by side. The same terms as builders.mjs: bounded input copied into plain data, fixed model, check and renderer code from
// this file, and data that reaches them only as JSON. Every number a picture shows is one of the input's, or is added up, divided or
// ranked from them here, and the check works each of them out again another way.
// The models, checks and drawing code also call sumOf, gapOf, num and pct (declarative.mjs), which are written into every lesson beside them.
import { record, label, gapOf, sumOf, num } from './declarative.mjs';

const MOST = 1e9;
const amount = (v, path, least) => {
  if (typeof v !== 'number' || !Number.isFinite(v) || Math.abs(v) > MOST) throw Error(path + ' must be a number up to 1 billion.');
  if (least === 0 && v < 0) throw Error(path + ' is below zero.');
  return v;
};
const several = (rows, most) => { if (!Array.isArray(rows) || rows.length < 2 || rows.length > most) throw Error('Supply 2 to ' + most + ' rows'); return rows; };
const distinct = rows => { if (new Set(rows.map(r => r.name)).size !== rows.length) throw Error('Each row needs its own name.'); return rows; };
// { kind, title, name, measure, rows: [{ name, value }], total?: { name, value } }: `total` is a row of the table that adds up the others.
const oneColumn = (kind, most, least) => input => {
  record(input, ['kind', 'title', 'name', 'measure', 'rows', 'total', ...(kind === 'summary' ? ['adds', 'dated'] : [])], kind);
  const rows = distinct(several(input.rows, most).map((r, i) => { record(r, ['name', 'value'], 'rows[' + i + ']'); return { name: label(r.name, 40, 'rows[' + i + '].name'), value: amount(r.value, 'rows[' + i + '].value', least) }; }));
  const out = { kind, title: label(input.title, 100, 'title'), name: label(input.name ?? 'Name', 40, 'name'), measure: label(input.measure ?? 'Value', 60, 'measure'), rows };
  if (input.total !== undefined) { record(input.total, ['name', 'value'], 'total'); out.total = { name: label(input.total.name, 40, 'total.name'), value: amount(input.total.value, 'total.value', least) }; }
  if (kind === 'summary') { out.adds = input.adds !== false; out.dated = input.dated === true; }
  if (least === 0 && !rows.some(r => r.value > 0)) throw Error('At least one value must be above zero.');
  if (['pareto', 'parts'].includes(kind) && out.total && gapOf([out.total.value], rows.map(r => r.value))) throw Error('The rows add up to ' + num(sumOf(rows.map(r => r.value))) + ', not ' + num(out.total.value) + ', so there are no shares of ' + out.total.name + '.');
  return out;
};
// { kind, title, name, measures: [text], rows: [{ name, values: [number] }], total?: { name, values: [number or null] } }: null for a column
// that is not added up, such as a rate.
const manyColumns = kind => input => {
  record(input, ['kind', 'title', 'name', 'measures', 'rows', 'total'], kind);
  if (!Array.isArray(input.measures) || input.measures.length < 2 || input.measures.length > 4) throw Error('Supply 2 to 4 columns of numbers.');
  const measures = input.measures.map((m, i) => label(m, 60, 'measures[' + i + ']')); if (new Set(measures).size !== measures.length) throw Error('Each column needs its own name.');
  const rows = distinct(several(input.rows, 32).map((r, i) => {
    record(r, ['name', 'values'], 'rows[' + i + ']'); if (!Array.isArray(r.values) || r.values.length !== measures.length) throw Error('rows[' + i + '] needs one value for each column.');
    return { name: label(r.name, 40, 'rows[' + i + '].name'), values: r.values.map((v, k) => amount(v, 'rows[' + i + '].values[' + k + ']', 0)) };
  }));
  measures.forEach((m, k) => { if (!rows.some(r => r.values[k] > 0)) throw Error('No value under ' + m + ' is above zero.'); });
  const out = { kind, title: label(input.title, 100, 'title'), name: label(input.name ?? 'Name', 40, 'name'), measures, rows };
  if (input.total !== undefined) {
    record(input.total, ['name', 'values'], 'total'); if (!Array.isArray(input.total.values) || input.total.values.length !== measures.length) throw Error('total needs one value for each column, or null.');
    out.total = { name: label(input.total.name, 40, 'total.name'), values: input.total.values.map((v, k) => (v === null ? null : amount(v, 'total.values[' + k + ']'))) };
  }
  return out;
};

function paretoModel(p) {
  const { measure } = specData, whole = sumOf(specData.rows.map(r => r.value)), focus = Math.round(p.focus) - 1, picked = specData.rows[focus]?.name;
  let running = 0;
  const rows = specData.rows.map((r, i) => ({ ...r, i })).sort((a, b) => b.value - a.value || a.i - b.i).map(r => { running = sumOf([running, r.value]); return { name: r.name, value: r.value, share: r.value / whole * 100, soFar: Math.min(100, running / whole * 100), on: picked === undefined || r.name === picked }; });
  const few = rows.findIndex((_, i) => gapOf(rows.slice(0, i + 1).flatMap(r => Array(5).fill(r.value)), Array(4).fill(whole)) >= 0) + 1, one = rows.find(r => r.name === picked);
  return { measure, total: whole, rows, few, summary: one ? one.name + ': ' + num(one.value) + ', ' + pct(one.share) + ' of ' + num(whole) + '. It is number ' + (rows.indexOf(one) + 1) + ' of ' + rows.length + '.'
    : few === rows.length ? measure + ', ' + num(whole) + ' in all. No few rows stand out: it takes all ' + rows.length + ' to reach 80%.'
    : 'The largest ' + (few === 1 ? 'row makes' : few + ' of ' + rows.length + ' make') + ' up ' + pct(rows[few - 1].soFar) + ' of ' + measure + ', ' + num(whole) + ' in all.' };
}
function paretoCheck(p) {
  const m = model(p), near = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b)), left = new Map(specData.rows.map(r => [r.name, r.value]));
  const all = specData.rows.map(r => r.value), known = m.rows.every(r => left.get(r.name) === r.value && left.delete(r.name)) && !left.size, order = m.rows.every((r, i) => !i || m.rows[i - 1].value >= r.value);
  let sum = 0; for (let i = specData.rows.length - 1; i >= 0; i--) sum += specData.rows[i].value;   // in plain arithmetic, as a second opinion
  const shares = m.rows.every(r => near(r.share * sum, r.value * 100)), running = m.rows.every((r, i) => near(r.soFar, m.rows.slice(0, i + 1).reduce((n, x) => n + x.value, 0) / sum * 100));
  const least = m.rows.findIndex((_, i) => gapOf(m.rows.slice(0, i + 1).flatMap(r => [r.value, r.value, r.value, r.value, r.value]), all.flatMap(v => [v, v, v, v])) >= 0) + 1;
  return { pass: known && order && shares && running && near(m.total, sum) && !gapOf([m.total], all) && least === m.few, detail: m.rows.length + ' values from the table, largest first. Shares and running shares recomputed from the total.' };
}
function drawPareto(ui, m, w, h) {
  const { add, text, lines, BLUE, HOT, LINE, INK, SOFT } = ui, left = 46, pitch = (w - left - 14) / m.rows.length, focus = m.rows.some(r => !r.on);
  if (pitch < 74) { ui.listing([{ rows: m.rows.map((r, i) => ({ title: (i + 1) + '. ' + r.name, value: num(r.value), note: pct(r.share) + ' of the total, ' + pct(r.soFar) + ' so far', bar: r.share / m.rows[0].share, on: r.on, hot: focus && r.on })) }], w); return; }
  const tags = m.rows.map(r => lines(r.name, 12, pitch - 8, 3)), foot = Math.max(...tags.map(t => t.length)) * 15 + 28, high = Math.max(h, 250), top = 24, s = ui.svg(w, high), y = v => top + (high - top - foot) * (1 - v / 100), x = i => left + pitch * (i + 0.5);
  for (const t of [0, 25, 50, 75, 100]) { add(s, 'line', { x1: left, x2: w - 14, y1: y(t), y2: y(t), stroke: LINE, 'stroke-opacity': t ? 0.55 : 1 }); text(s, [t + '%'], left - 6, y(t), { size: 11, anchor: 'end', fill: SOFT, edge: false }); }
  m.rows.forEach((r, i) => add(s, 'rect', { x: x(i) - pitch * 0.34, y: y(r.share), width: pitch * 0.68, height: Math.max(1, y(0) - y(r.share)), rx: 2, fill: focus ? r.on ? HOT : LINE : BLUE }));
  add(s, 'line', { x1: left, x2: w - 14, y1: y(80), y2: y(80), stroke: INK, 'stroke-dasharray': '4 4', 'stroke-opacity': 0.7 });
  add(s, 'path', { d: m.rows.map((r, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(r.soFar).toFixed(1)).join(''), fill: 'none', stroke: INK, 'stroke-width': 2 });
  m.rows.forEach((r, i) => {
    add(s, 'circle', { cx: x(i), cy: y(r.soFar), r: 4, fill: '#ffffff', stroke: INK, 'stroke-width': 2 }); text(s, [pct(r.soFar)], x(i), y(r.soFar) - 13, { size: 11, anchor: 'middle', fill: INK });
    text(s, tags[i], x(i), y(0) + 10 + tags[i].length * 7.5, { anchor: 'middle', fill: r.on ? INK : SOFT, edge: false }); text(s, [num(r.value)], x(i), y(0) + 18 + tags[i].length * 15, { anchor: 'middle', weight: 600, fill: r.on ? INK : SOFT, edge: false });
  });
  ui.note('Bars are shares of the total. The line adds them up from left to right.');
}

function waterfallModel(p) {
  const { measure } = specData, focus = Math.round(p.focus) - 1, picked = specData.rows[focus]?.name;
  let at = 0;
  const bars = specData.rows.map(r => { const from = at; at = sumOf([at, r.value]); return { name: r.name, value: r.value, from, to: at, on: picked === undefined || r.name === picked }; });
  const sum = at, own = specData.total, gap = own ? gapOf([own.value], specData.rows.map(r => r.value)) : 0, open = gap !== 0, one = bars.find(s => s.name === picked);
  return { measure, bars, sum, difference: gap, end: own ? own.value : sum, endName: own ? own.name : 'Total', given: !!own,
    summary: one ? one.name + (one.value < 0 ? ' takes ' : ' adds ') + num(Math.abs(one.value)) + ', from ' + num(one.from) + ' to ' + num(one.to) + '.'
      : measure + ': ' + bars.length + ' rows add up to ' + num(sum) + '.' + (own ? open ? ' The table gives ' + num(own.value) + ' under ' + own.name + ', so ' + num(Math.abs(gap)) + (gap > 0 ? ' is not accounted for.' : ' is counted too often.') : ' That is what the table gives under ' + own.name + '.' : '') };
}
function waterfallCheck(p) {
  const m = model(p), near = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b)); let sum = 0;
  const same = m.bars.length === specData.rows.length && m.bars.every((s, i) => s.name === specData.rows[i].name && s.value === specData.rows[i].value), joined = m.bars.every((s, i) => s.from === (i ? m.bars[i - 1].to : 0) && !gapOf([s.to], [s.from, s.value]));
  for (const r of [...specData.rows].reverse()) sum += r.value;   // in plain arithmetic, as a second opinion
  const all = specData.rows.map(r => r.value).reverse(), ends = near(m.sum, sum) && !gapOf([m.sum], all) && !gapOf([m.end], [...all, m.difference]) && m.end === (specData.total ? specData.total.value : m.sum);
  return { pass: same && joined && ends, detail: m.bars.length + ' values from the table, each starting where the one before it ends. They add up to ' + num(m.sum) + (specData.total ? ', against ' + num(specData.total.value) + ' in the table.' : '.') };
}
function drawWaterfall(ui, m, w, h) {
  const { add, text, lines, BLUE, HOT, LINE, INK, SOFT } = ui, signed = v => (v < 0 ? '−' : '+') + num(Math.abs(v)), focus = m.bars.some(s => !s.on);
  const rows = [...m.bars.map(s => ({ ...s, said: signed(s.value), fill: focus ? s.on ? HOT : LINE : s.value < 0 ? '#8a5a00' : BLUE })), ...(m.difference ? [{ name: m.difference > 0 ? 'Not accounted for' : 'Counted too often', from: m.sum, to: m.end, said: signed(m.difference), fill: '#b3261e', on: true, gap: true }] : []), { name: m.endName, from: 0, to: m.end, said: num(m.end), fill: '#3a465c', on: true, end: true }];
  const side = w >= 520 ? Math.min(200, w * 0.28) : 0, room = Math.max(...rows.map(r => ui.width(r.said, 12))) + 14, x0 = side + 14, span = w - x0 - 14 - room, low = Math.min(0, ...rows.map(r => Math.min(r.from, r.to))), top = Math.max(0, ...rows.map(r => Math.max(r.from, r.to))), x = v => x0 + (v - low) / (top - low || 1) * span;
  const tags = rows.map(r => lines(r.name, 12, side ? side - 8 : w - 34, side ? 2 : 1)), tall = side ? 40 : 52, more = side ? Math.min(66, Math.max(tall, (h - 16) / rows.length)) : tall, bar = side ? Math.min(30, more * 0.6) : 20, s = ui.svg(w, Math.max(h, rows.length * more + 16));
  const mid = i => 8 + more * i + (side ? more / 2 : 34);
  add(s, 'line', { x1: x(0), x2: x(0), y1: 6, y2: mid(rows.length - 1) + bar / 2 + 4, stroke: SOFT });
  rows.forEach((r, i) => {
    const a = x(Math.min(r.from, r.to)), b = x(Math.max(r.from, r.to));
    if (i < rows.length - 1) add(s, 'line', { x1: x(r.to), x2: x(r.to), y1: mid(i) + bar / 2, y2: mid(i + 1) - bar / 2, stroke: SOFT, 'stroke-dasharray': '3 3' });
    add(s, 'rect', { x: +a.toFixed(1), y: mid(i) - bar / 2, width: +Math.max(2, b - a).toFixed(1), height: bar, rx: 2, fill: r.gap ? '#ffffff' : r.fill, ...(r.gap ? { stroke: r.fill, 'stroke-width': 2, 'stroke-dasharray': '4 3' } : {}) });
    text(s, [r.said], b + 6, mid(i), { weight: 600, fill: r.gap ? r.fill : r.on ? INK : SOFT });
    if (side) text(s, tags[i], side + 4, mid(i), { anchor: 'end', weight: r.end || r.gap ? 600 : 400, fill: r.on ? INK : SOFT, edge: false }); else text(s, tags[i], 20, mid(i) - 21, { weight: r.end || r.gap ? 600 : 400, fill: r.on ? INK : SOFT });
  });
}

function partsModel(p) {
  const { measure } = specData, whole = sumOf(specData.rows.map(r => r.value)), focus = Math.round(p.focus) - 1; let at = 0;
  const parts = specData.rows.map((r, i) => { const share = r.value / whole * 100, from = at; at += share; return { name: r.name, value: r.value, share, from, on: focus < 0 || i === focus }; });
  const top = parts.reduce((a, b) => (b.value > a.value ? b : a)), one = parts[focus] || top, level = parts.filter(r => r.value === top.value).length;
  return { measure, total: whole, parts, summary: measure + ': ' + (!parts[focus] && level > 1 ? level + ' parts are the largest, each ' : one.name + (parts[focus] ? ' is ' : ' is the largest part, ')) + num(one.value) + ' of ' + num(whole) + ', ' + pct(one.share) + '.' };
}
function partsCheck(p) {
  const m = model(p), near = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b)); let sum = 0; for (const r of [...specData.rows].reverse()) sum += r.value;
  const same = m.parts.length === specData.rows.length && m.parts.every((r, i) => r.name === specData.rows[i].name && r.value === specData.rows[i].value), shares = m.parts.every(r => near(r.share * sum / 100, r.value)), full = near(m.parts.reduce((n, r) => n + r.share, 0), 100), side = m.parts.every((r, i) => near(r.from, i ? m.parts[i - 1].from + m.parts[i - 1].share : 0));
  return { pass: same && shares && full && side && near(sum, m.total) && !gapOf([m.total], specData.rows.map(r => r.value).reverse()), detail: m.parts.length + ' values from the table. Their shares add up to 100%.' };
}
function drawParts(ui, m, w, h) {
  const { add, text, lines, LINE, INK, SOFT } = ui, hues = ['#2b59c3', '#0f766e', '#7c3aed', '#b45309', '#be185d', '#475569', '#15803d', '#7f1d1d'], wide = w - 28;
  const said = Math.max(...m.parts.map(r => ui.width(num(r.value), 13))) + 18, share = Math.max(64, ...m.parts.map(r => ui.width(pct(r.share), 13) + 16)), tags = m.parts.map(r => lines(r.name, 13, w - 28 - 26 - said - share, 3)), start = 98, tall = tags.map(t => Math.max(30, t.length * 17 + 10)), s = ui.svg(w, Math.max(h, start + tall.reduce((a, b) => a + b, 0) + 34));
  m.parts.forEach((r, i) => {
    const x = 14 + r.from / 100 * wide, size = r.share / 100 * wide; if (!r.value) return;
    add(s, 'rect', { x: +x.toFixed(1), y: 16, width: +Math.max(1, size - 2).toFixed(1), height: 56, rx: 2, fill: r.on ? hues[i] : LINE });
    if (size > Math.max(52, ui.width(pct(r.share), 14) + 8)) text(s, [pct(r.share)], x + size / 2 - 1, 44, { size: 14, anchor: 'middle', weight: 600, fill: r.on ? '#ffffff' : INK, edge: false });
  });
  let y = start;
  m.parts.forEach((r, i) => {
    const mid = y + tall[i] / 2; add(s, 'rect', { x: 14, y: mid - 7, width: 14, height: 14, rx: 3, fill: r.on ? hues[i] : LINE });
    text(s, tags[i], 40, mid, { size: 13, fill: r.on ? INK : SOFT, edge: false }); text(s, [num(r.value)], w - 14 - share, mid, { size: 13, anchor: 'end', weight: 600, fill: r.on ? INK : SOFT, edge: false }); text(s, [pct(r.share)], w - 14, mid, { size: 13, anchor: 'end', fill: r.on ? INK : SOFT, edge: false });
    y += tall[i]; add(s, 'line', { x1: 14, x2: w - 14, y1: y, y2: y, stroke: LINE, 'stroke-opacity': 0.6 });
  });
  text(s, ['Total'], 40, y + 16, { size: 13, weight: 600, edge: false }); text(s, [num(m.total)], w - 14 - share, y + 16, { size: 13, anchor: 'end', weight: 600, edge: false }); text(s, ['100%'], w - 14, y + 16, { size: 13, anchor: 'end', edge: false });
}

function summaryModel(p) {
  const { measure, rows, total: own, adds, dated } = specData, sum = sumOf(rows.map(r => r.value)), by = rows.slice().sort((a, b) => b.value - a.value), most = by[0], least = by[by.length - 1], tied = v => rows.filter(r => r.value === v).length, first = rows[0], last = rows[rows.length - 1], gap = adds && own ? gapOf([own.value], rows.map(r => r.value)) : 0, open = gap !== 0, whole = adds && !open && rows.every(r => r.value >= 0) && sum > 0;
  const shown = r => (tied(r.value) > 1 ? tied(r.value) + ' rows, one of them ' + r.name : r.name + (whole ? ', ' + pct(r.value / sum * 100) + ' of the total' : ''));
  const cards = [
    ...(adds ? [{ name: own ? 'Rows added up' : 'Total', value: sum, how: 'Sum of ' + rows.length + ' rows' }] : []),
    ...(adds && own ? [{ name: own.name, value: own.value, how: 'As the table gives it' }, { name: open ? gap > 0 ? 'Not accounted for' : 'Counted too often' : 'Difference', value: open ? Math.abs(gap) : 0, how: open ? own.name + ' against the rows added up' : 'The rows add up to ' + own.name }] : []),
    { name: 'Highest', value: most.value, how: shown(most) }, { name: 'Lowest', value: least.value, how: shown(least) },
    ...(dated ? [{ name: 'Change', value: gapOf([last.value], [first.value]), how: 'From ' + first.name + ' to ' + last.name, signed: true }] : [{ name: 'Range', value: gapOf([most.value], [least.value]), how: 'Highest minus lowest' }])];
  const focus = Math.round(p.focus) - 1, one = rows[focus], place = one ? by.indexOf(one) + 1 : 0;
  return { measure, cards, picked: one ? { name: one.name, value: one.value, place } : null, summary: one ? measure + ': ' + one.name + ' has ' + num(one.value) + ', number ' + place + ' of ' + rows.length + ' from the top.' : measure + ', ' + rows.length + ' rows. ' + (most.value === least.value ? 'All have ' + num(most.value) + '.' : [[most, 'highest'], [least, 'lowest']].map(([r, end]) => (tied(r.value) > 1 ? tied(r.value) + ' rows are ' : r.name + ' is ') + end + ' with ' + num(r.value)).join(', ') + '.') + (open ? ' The rows add up to ' + num(sum) + ', not the ' + num(own.value) + ' under ' + own.name + '.' : '') };
}
function summaryCheck(p) {
  const m = model(p), near = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b)), values = specData.rows.map(r => r.value), card = n => m.cards.find(c => c.name === n)?.value; let sum = 0; for (const v of values.slice().reverse()) sum += v;   // in plain arithmetic, as a second opinion
  const high = Math.max(...values), low = Math.min(...values), ends = card('Highest') === high && card('Lowest') === low, own = specData.total, rows = card(own ? 'Rows added up' : 'Total'), added = !specData.adds || near(rows, sum) && !gapOf([rows], values);
  // what is left over is a card of its own, and the card that says nothing is left over is only there when that is so
  const left = card('Not accounted for') ?? -(card('Counted too often') ?? 0), told = !specData.adds || !own || card(own.name) === own.value && !gapOf([own.value], [...values, left]) && (card('Difference') === 0) === !gapOf([own.value], values);
  const last = specData.dated ? !gapOf([card('Change'), values[0]], [values[values.length - 1]]) : !gapOf([card('Range'), low], [high]);
  return { pass: ends && added && told && last, detail: m.cards.length + ' numbers recomputed from ' + values.length + ' rows of the table.' };
}
function drawSummary(ui, m, w, h) {
  const { add, text, lines, BLUE, LINE, INK, SOFT, HOT } = ui, cards = [...m.cards.map(c => ({ ...c, said: (c.signed && c.value ? c.value > 0 ? '+' : '−' : '') + num(c.signed ? Math.abs(c.value) : c.value) })), ...(m.picked ? [{ name: m.picked.name, said: num(m.picked.value), how: 'Number ' + m.picked.place + ' from the top', hot: true }] : [])];
  const fit = Math.min(3, Math.max(1, Math.floor((w - 16) / 190))), across = cards.length === 4 && fit === 3 ? 2 : fit, gap = 12, wide = (w - 28 - gap * (across - 1)) / across, down = Math.ceil(cards.length / across), tall = Math.max(116, Math.min(150, (h - 28 - gap * (down - 1)) / down)), s = ui.svg(w, Math.max(h, 28 + down * tall + gap * (down - 1)));
  cards.forEach((c, i) => {
    const x = 14 + i % across * (wide + gap), y = 14 + Math.floor(i / across) * (tall + gap), warn = /^(Not accounted for|Counted too often)$/.test(c.name), size = Math.min(30, 30 * (wide - 28) / ui.width(c.said, 30)), hue = c.hot ? HOT : warn ? '#b3261e' : BLUE;
    add(s, 'rect', { x, y, width: wide, height: tall, rx: 10, fill: '#ffffff', stroke: c.hot || warn ? hue : LINE, 'stroke-width': c.hot || warn ? 2 : 1 }); add(s, 'rect', { x: x + 14, y: y + 14, width: 26, height: 3, rx: 1.5, fill: hue });
    text(s, lines(c.name, 12, wide - 28, 1), x + 14, y + 30, { weight: 600, fill: SOFT, edge: false }); text(s, [c.said], x + 14, y + 56, { size: Math.max(12, size), weight: 700, fill: warn ? hue : INK, edge: false }); const how = lines(c.how, 12, wide - 28, 2); text(s, how, x + 14, y + 78 + how.length * 7.5, { fill: SOFT, edge: false });
  });
}

function columnsModel(p) {
  const { measures, rows, kind, total: own } = specData, focus = Math.round(p.focus) - 1, one = rows[focus], out = rows.map((r, i) => ({ name: r.name, values: r.values, ...(kind === 'stacked' ? { total: sumOf(r.values) } : {}), on: focus < 0 || i === focus }));
  const columns = measures.map((name, k) => { const top = rows.reduce((a, b) => (b.values[k] > a.values[k] ? b : a)); const tied = rows.filter(r => r.values[k] === top.values[k]).length; return { name, highest: tied > 1 ? tied + ' rows' : top.name, most: top.values[k], ...(own && own.values[k] !== null ? { given: own.values[k], gap: gapOf([own.values[k]], rows.map(r => r.values[k])) } : {}), ...(kind === 'stacked' ? { total: sumOf(rows.map(r => r.values[k])) } : {}) }; });
  const all = kind === 'stacked' ? sumOf(rows.flatMap(r => r.values)) : null, open = columns.map((c, k) => (c.gap ? ' ' + c.name + ': the rows add up to ' + num(sumOf(rows.map(r => r.values[k]))) + ', not the ' + num(c.given) + ' under ' + own.name + '.' : '')).join(''), big = kind === 'stacked' ? out.reduce((a, b) => (b.total > a.total ? b : a)) : null, level = big ? out.filter(r => r.total === big.total).length : 0;
  return { columns, rows: out, ...(kind === 'stacked' ? { total: all } : {}), summary: (one ? one.name + ': ' + measures.map((m, k) => m + ' ' + num(one.values[k])).join(', ') + (kind === 'stacked' ? '. Together ' + num(out[focus].total) + '.' : '.')
    : kind === 'stacked' ? (level > 1 ? level + ' rows are the largest, each with ' : big.name + ' is the largest with ') + num(big.total) + ' of ' + num(all) + '.' : columns.map(c => c.name + ' is highest for ' + c.highest + ' (' + num(c.most) + ')').join('. ') + '.') + (one ? '' : open) };
}
function columnsCheck(p) {
  const m = model(p), near = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b)), same = m.rows.length === specData.rows.length && m.rows.every((r, i) => r.name === specData.rows[i].name && r.values.length === specData.measures.length && r.values.every((v, k) => v === specData.rows[i].values[k]));
  const tops = m.columns.every((c, k) => c.name === specData.measures[k] && c.most === Math.max(...specData.rows.map(r => r.values[k]))); let sum = 0; for (const r of specData.rows) for (const v of r.values) sum += v;
  const down = k => specData.rows.map(r => r.values[k]).reverse(), added = specData.kind !== 'stacked' || near(m.total, sum) && !gapOf([m.total], m.rows.map(r => r.total)) && m.columns.every((c, k) => !gapOf([c.total], down(k)));
  const told = m.columns.every((c, k) => { const v = specData.total?.values[k] ?? null; return v === null ? c.gap === undefined : c.given === v && !gapOf([v], [...down(k), c.gap]); });
  return { pass: same && tops && added && told, detail: m.rows.length + ' rows and ' + m.columns.length + ' columns from the table' + (specData.kind === 'stacked' ? '. Rows and columns both add up to ' + num(m.total) + '.' : ', each column on its own scale.') };
}
function drawStacked(ui, m, w, h) {
  const { add, text, lines, LINE, INK, SOFT } = ui, hues = ['#2b59c3', '#0f766e', '#b45309', '#7c3aed'], side = w >= 520 ? Math.min(190, w * 0.26) : 0, room = Math.max(...m.rows.map(r => ui.width(num(r.total), 12))) + 14, x0 = side + 14, span = w - x0 - 14 - room, top = Math.max(...m.rows.map(r => r.total));
  const key = []; let kx = 14, ky = 16;
  for (const [k, c] of m.columns.entries()) { const t = lines(c.name, 12, w - 60, 1), size = ui.width(t[0], 12) + 34; if (kx > 14 && kx + size > w - 8) { kx = 14; ky += 20; } key.push([k, t, kx, ky]); kx += size; }
  const start = ky + 18, tall = side ? Math.min(56, Math.max(36, (h - start - 8) / m.rows.length)) : 50, bar = side ? Math.min(28, tall * 0.65) : 20, s = ui.svg(w, Math.max(h, start + tall * m.rows.length + 8));
  for (const [k, t, x, y] of key) { add(s, 'rect', { x, y: y - 6, width: 12, height: 12, rx: 3, fill: hues[k] }); text(s, t, x + 17, y, { edge: false }); }
  m.rows.forEach((r, i) => {
    const mid = start + tall * i + (side ? tall / 2 : 32); let x = x0;
    r.values.forEach((v, k) => { const size = v / top * span; if (!v) return; add(s, 'rect', { x: +x.toFixed(1), y: mid - bar / 2, width: +Math.max(1, size - 1).toFixed(1), height: bar, rx: 1, fill: r.on ? hues[k] : LINE }); if (size > ui.width(num(v), 11) + 10) text(s, [num(v)], x + size / 2, mid, { size: 11, anchor: 'middle', fill: r.on ? '#ffffff' : INK, edge: false }); x += size; });
    text(s, [num(r.total)], x + 6, mid, { weight: 600, fill: r.on ? INK : SOFT });
    if (side) text(s, lines(r.name, 12, side - 8, 2), side + 4, mid, { anchor: 'end', fill: r.on ? INK : SOFT, edge: false }); else text(s, lines(r.name, 12, w - 28, 1), 14, mid - 21, { fill: r.on ? INK : SOFT });
  });
}
function drawPanels(ui, m, w, h) {
  const { add, text, lines, BLUE, HOT, LINE, INK, SOFT } = ui, focus = m.rows.some(r => !r.on), side = Math.min(180, w * 0.24), wide = (w - side - 20) / m.columns.length;
  if (wide < 170) { ui.listing(m.columns.map((c, k) => ({ title: c.name, rows: m.rows.map(r => ({ title: r.name, value: num(r.values[k]), bar: r.values[k] / c.most, on: r.on, hot: focus && r.on })) })), w); return; }
  const heads = m.columns.map(c => lines(c.name, 13, wide - 16, 2)), start = Math.max(...heads.map(t => t.length)) * 17 + 14, tall = Math.min(54, Math.max(32, (h - start - 8) / m.rows.length)), bar = Math.min(26, tall * 0.62), s = ui.svg(w, Math.max(h, start + tall * m.rows.length + 8));
  m.columns.forEach((c, k) => {
    const x = side + 14 + wide * k, room = Math.max(...m.rows.map(r => ui.width(num(r.values[k]), 12))) + 10; text(s, heads[k], x, start / 2, { size: 13, weight: 600, edge: false }); add(s, 'line', { x1: x, x2: x, y1: start, y2: start + tall * m.rows.length, stroke: SOFT });
    m.rows.forEach((r, i) => { const size = r.values[k] / c.most * (wide - 12 - room), mid = start + tall * (i + 0.5); add(s, 'rect', { x, y: mid - bar / 2, width: +Math.max(1, size).toFixed(1), height: bar, rx: 2, fill: focus ? r.on ? HOT : LINE : BLUE }); text(s, [num(r.values[k])], x + size + 5, mid, { weight: 600, fill: r.on ? INK : SOFT }); });
  });
  m.rows.forEach((r, i) => text(s, lines(r.name, 12, side - 6, 2), side + 6, start + tall * (i + 0.5), { anchor: 'end', fill: r.on ? INK : SOFT, edge: false }));
  ui.note('Each column has its own scale, so compare down a column and not across.');
}

const byRow = ['Highlight', d => d.rows];
export const PICTURES = {
  pareto: { form: 'Pareto chart', validate: oneColumn('pareto', 32, 0), model: paretoModel, check: paretoCheck, draw: drawPareto, focus: byRow, units: d => [d.measure],
    objective: d => 'See which few rows make up most of ' + d.measure + '.', assumptions: ['Rows run from the largest to the smallest.', 'The dashed line is at 80% of the total.'],
    prompts: ['How many rows does it take to reach 80%?', 'Which one would you work on first, and what would the total become?'], expect: d => 'm.rows.length === ' + d.rows.length + ' && m.few > 0', explanation: 'A bar per row of your table, largest first, with the running share on top.' },
  waterfall: { form: 'waterfall chart', validate: oneColumn('waterfall', 32), model: waterfallModel, check: waterfallCheck, draw: drawWaterfall, focus: byRow, units: d => [d.measure],
    objective: d => 'See how the rows add up to the total of ' + d.measure + '.', assumptions: ['Each bar starts where the one before it ends.', 'Rows are in table order.'],
    prompts: ['Do the rows account for everything?', 'Which row moves the total the most?'], expect: d => 'm.bars.length === ' + d.rows.length, explanation: 'A step per row of your table, ending at the total.' },
  parts: { form: 'share of total', validate: oneColumn('parts', 8, 0), model: partsModel, check: partsCheck, draw: drawParts, focus: byRow, units: d => [d.measure],
    objective: d => 'See what share of ' + d.measure + ' each row has.', assumptions: ['The whole bar is the sum of the rows.', 'Shares are rounded to one decimal.'],
    prompts: ['Which share is larger than you expected?', 'Which two parts together make up most of the whole?'], expect: d => 'm.parts.length === ' + d.rows.length, explanation: 'One bar cut into the rows of your table, with each value and its share.' },
  summary: { form: 'key numbers', validate: oneColumn('summary', 32), model: summaryModel, check: summaryCheck, draw: drawSummary, focus: byRow, units: d => [d.measure],
    objective: d => 'Read the main numbers of ' + d.measure + ' at a glance.', assumptions: ['Every number is a row of the table, or is worked out from the rows as its card says.'],
    prompts: ['Which number would you put in the first sentence of a report?', 'What does the highest row say that the total does not?'], expect: () => 'm.cards.length > 2', explanation: 'The total, the highest and the lowest, each with how it was worked out.' },
  stacked: { form: 'stacked bar chart', validate: manyColumns('stacked'), model: columnsModel, check: columnsCheck, draw: drawStacked, focus: byRow, units: d => d.measures,
    objective: d => 'Compare the totals of ' + d.rows.length + ' rows and what each is made of.', assumptions: ['The columns are parts of one total, as you said, so they are added up.'],
    prompts: ['Which row has the largest total?', 'Which column makes the difference?'], expect: d => 'm.rows.length === ' + d.rows.length, explanation: 'A bar per row of your table, with one part per column.' },
  panels: { form: 'bars side by side', validate: manyColumns('panels'), model: columnsModel, check: columnsCheck, draw: drawPanels, focus: byRow, units: d => d.measures,
    objective: d => 'Compare ' + d.rows.length + ' rows on ' + d.measures.length + ' columns of numbers.', assumptions: ['Each column has its own scale, so bars are compared within a column only.'],
    prompts: ['Is the row that leads one column also ahead in the next?', 'Which row changes place the most?'], expect: d => 'm.columns.length === ' + d.measures.length, explanation: 'A row per row of your table, and a set of bars per column.' }
};
