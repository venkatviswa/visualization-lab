// The page reads tables with this file too, so it uses nothing from Node.
import { isNumber, readColumn, unitSuffix } from './numbers.mjs';
// A pasted table or CSV with a heading row and 2 to 32 rows. The headings say what it is:
//   a name and a number: a chart            From, To and an amount: a flow          From, To and a message: a sequence
//   From and To, or From, To and a label: an architecture diagram                   a task with a start date: a timeline
// Anything else is refused with a reason. `purpose` (the Goal list) decides only where the headings leave it open.
// `numbers` is the format the user chose: 'point' (1,234.5) or 'comma' (1.234,5). Without one the table has to settle it, or the
// error asks and lists the readings in `choose`. `notes` says how numbers were read and which columns are not drawn.
export function parseTable(text, purpose, numbers) {
  const lines = String(text || '').split(/\r?\n/).filter(l => l.trim());
  if (!lines.length) return null;
  const tab = lines[0].includes('\t'), split = lines[0].includes(';') && !lines[0].includes(',') ? ';' : ',';   // a spreadsheet with decimal commas saves with semicolons
  const cells = line => {
    if (tab) return line.split('\t').map(c => c.trim());
    const out = []; let cell = '', quoted = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (quoted) { if (c === '"' && line[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') quoted = false; else cell += c; }
      else if (c === '"') quoted = true; else if (c === split) { out.push(cell.trim()); cell = ''; } else cell += c;
    }
    return [...out, cell.trim()];
  };
  const grid = lines.map(cells), head = grid[0];
  if (head.length < 2) throw Error('Use two columns separated by a comma or a tab: a name and a number.');
  if (head.some(isNumber)) throw Error('Start with a heading row, for example: Outcome, Records');
  const body = grid.slice(1);
  if (body.length < 2 || body.length > 32) throw Error('Use 2 to 32 rows under the headings.');
  const bad = body.findIndex(r => r.length !== head.length);
  if (bad >= 0) throw Error('Row ' + (bad + 1) + ' has ' + body[bad].length + ' cells and the headings have ' + head.length + '. Put a number with commas in quotes.');
  const numeric = head.map((_, i) => i).filter(i => body.every(r => isNumber(r[i])));
  const column = i => readColumn(body.map(r => r[i]), head[i], numbers, body.flatMap(r => numeric.filter(n => n !== i).map(n => r[n])));
  const other = linksIn(head, body, numeric, column, purpose) || datesIn(head, body, numeric); if (other) return other;
  const values = numeric.filter(i => !INDEX.test(head[i])), y = values.find(i => i) ?? values[0] ?? numeric.find(i => i) ?? numeric[0] ?? -1;   // years in front are names
  if (y < 0) {
    const almost = head.findIndex((_, i) => body.filter(r => numberish(r[i])).length * 2 >= body.length), at = body.findIndex(r => !isNumber(r[almost]));
    throw Error(almost < 0 ? 'No column holds a number in every row. For a diagram, use the headings From and To. For a timeline, use Task, Start and End.' : 'Row ' + (at + 1) + ': ' + (body[at][almost] ? '“' + body[at][almost].slice(0, 40) + '” under ' + head[almost] + ' is not a number.' : 'there is no number under ' + head[almost] + '.'));
  }
  const names = i => i !== y && !(numeric.includes(i) && INDEX.test(head[i])), x = head.some((_, i) => names(i)) ? head.findIndex((_, i) => names(i)) : head.findIndex((_, i) => i !== y);
  const read = column(y), rows = body.map((r, i) => ({ name: r[x], value: read.values[i] }));
  const blank = rows.findIndex(r => !r.name);
  if (blank >= 0) throw Error('Row ' + (blank + 1) + ' has no name.');
  if (new Set(rows.map(r => r.name)).size !== rows.length) throw Error('Each row needs its own name.');
  return { x: head[x], y: head[y], rows, total: rows.reduce((n, r) => n + r.value, 0), unit: read.unit, numbers: read.numbers,
    notes: [...read.notes, ...leftOut(head, body, [x, y], 'One chart shows one column of numbers, here ' + head[y] + '.')] };
}
// A cell that was meant as a number, whether or not it can be read as one.
const numberish = c => /\d/.test(c) && !/\p{L}{2}/u.test(c) && !dateParts(c);
// What the picture does not show, said by name: a column is never dropped in silence. Row numbers are no loss.
function leftOut(head, body, used, why) {
  const out = head.map((_, i) => i).filter(i => !used.includes(i) && !(INDEX.test(head[i]) && body.every(r => isNumber(r[i]))) && body.some(r => r[i]));
  if (!out.length) return [];
  const broken = out.map(i => [i, body.findIndex(r => !isNumber(r[i]))]).filter(([i, at]) => at >= 0 && body.filter(r => numberish(r[i])).length * 2 >= body.length)
    .map(([i, at]) => ' ' + head[i] + ' has ' + (body[at][i] ? '“' + body[at][i].slice(0, 40) + '”' : 'no number') + ' in row ' + (at + 1) + '.');
  return ['Not drawn: ' + out.map(i => head[i] || 'a column with no heading').join(', ') + '. ' + why + broken.join('')];
}
const FROM = /^(from|source|sender|caller|origin|upstream|from (system|actor|stage|node)|source (system|node))$/i, TO = /^(to|target|destination|receiver|recipient|callee|downstream|connects to|calls|(to|target|destination) (system|actor|stage|node))$/i;
const TALK = /^(messages?|calls?|requests?|requests? or responses?|responses?|actions?|text|events?|says)$/i, INDEX = /^(#|no\.?|nr\.?|number|step|order|seq(uence)?|id|index|row|port)$/i;
const NAMED = /^(labels?|protocols?|via|how|interfaces?|connections?|types?|methods?|relationships?|descriptions?|integration)$/i, LAYER = /^((from|source) )?(layer|tier|zone|group)$/i, TO_LAYER = /^(to|target|destination) (layer|tier|zone|group)$/i;
// Rows that go from one thing to another.
function linksIn(head, body, numeric, column, purpose) {
  const find = (re, ok = () => true) => head.findIndex((h, i) => re.test(h) && ok(i)), words = i => !numeric.includes(i), from = find(FROM, words), to = find(TO, words);
  if (from < 0 || to < 0) return null;
  const rest = head.map((_, i) => i).filter(i => i !== from && i !== to), layer = find(LAYER, words), toLayer = find(TO_LAYER, words), free = rest.filter(i => i !== layer && i !== toLayer);
  const talk = purpose === 'architecture' ? -1 : find(TALK, words), amount = free.find(i => numeric.includes(i) && !INDEX.test(head[i])) ?? -1;
  const label = free.find(i => words(i) && NAMED.test(head[i])) ?? free.find(i => words(i) && !INDEX.test(head[i])) ?? free.find(i => /port/i.test(head[i])) ?? -1, said = talk >= 0 ? talk : purpose === 'protocol' ? label : -1;
  const kind = said >= 0 ? 'sequence' : amount >= 0 ? 'flow' : 'architecture', used = kind === 'flow' ? [from, to, amount] : kind === 'sequence' ? [from, to, said] : [from, to, label, layer, toLayer].filter(i => i >= 0);
  const mixed = kind === 'architecture' ? free.find(i => words(i) && !NAMED.test(head[i]) && !INDEX.test(head[i]) && body.filter(r => numberish(r[i])).length * 2 >= body.length) ?? -1 : -1;
  if (mixed >= 0) { const at = body.findIndex(r => !isNumber(r[mixed])); throw Error('Row ' + (at + 1) + ' has no number under ' + head[mixed] + '. A flow needs one in every row.'); }
  const read = kind === 'flow' ? column(amount) : null;
  const rows = body.map((r, i) => {
    if (!r[from]) throw Error('Row ' + (i + 1) + ' has nothing under ' + head[from] + '.');
    if (!r[to] && kind !== 'architecture') throw Error('Row ' + (i + 1) + ' has nothing under ' + head[to] + '.');
    if (kind === 'sequence' && !r[said]) throw Error('Row ' + (i + 1) + ' has nothing under ' + head[said] + '.');
    return kind === 'flow' ? { from: r[from], to: r[to], amount: read.values[i] } : kind === 'sequence' ? { from: r[from], to: r[to], text: r[said] }
      : { from: r[from], to: r[to], label: r[label] || '', layer: r[layer] || '', toLayer: r[toLayer] || '' };
  });
  const why = kind === 'flow' ? 'A flow shows one amount, here ' + head[amount] + '.' : kind === 'sequence' ? 'A sequence shows who sends what, and the message.' : 'An architecture diagram shows what connects to what, one label and the layers.';
  return { kind, columns: used.map(i => head[i]), cells: body.map((r, n) => used.map(i => (i === amount && read ? read.values[n] : r[i]))), rows, ...(read ? { unit: read.unit, numbers: read.numbers } : {}),
    notes: [...(read?.notes || []), ...leftOut(head, body, used, why)] };
}
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
// A date in one of the usual spellings, as [year, month, day]. A date with slashes keeps its two first numbers for the caller to order.
function dateParts(cell) {
  const s = cell.trim().replace(/^(mon|tue|wed|thu|fri|sat|sun)[a-z]*,?\s+/i, ''), year = y => y.length === 2 ? 2000 + +y : +y; let m;
  if ((m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T ]\d.*)?$/.exec(s))) return { d: [+m[1], +m[2], +m[3]] };
  if ((m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})$/.exec(s))) return { pair: [+m[1], +m[2]], year: year(m[3]), dots: s.includes('.') };
  if ((m = /^(\d{1,2})(?:st|nd|rd|th)?[-\s]+([a-z]{3,9})\.?,?[-\s]+(\d{4}|\d{2})$/i.exec(s)) && MONTHS.includes(m[2].slice(0, 3).toLowerCase())) return { d: [year(m[3]), MONTHS.indexOf(m[2].slice(0, 3).toLowerCase()) + 1, +m[1]] };
  if ((m = /^([a-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})$/i.exec(s)) && MONTHS.includes(m[1].slice(0, 3).toLowerCase())) return { d: [+m[3], MONTHS.indexOf(m[1].slice(0, 3).toLowerCase()) + 1, +m[2]] };
  return null;
}
const START = /^(start|begin|from|starts?( date| on)?|begins?( date| on)?|date|due( date)?|when|milestone( date)?|day)$/i, END = /^(end|finish|to|until|ends?( date| on)?|finish(es)?( date| on)?|due( date)?|complete[ds]?( date| on)?|deadline)$/i;
// Tasks with a start date, and an end date where there is one.
function datesIn(head, body, numeric) {
  const some = i => body.some(r => dateParts(r[i])), dated = head.map((_, i) => i).filter(i => !numeric.includes(i) && some(i));
  const start = dated.find(i => START.test(head[i])) ?? dated[0]; if (start === undefined) return null;
  const end = dated.find(i => i !== start && END.test(head[i])) ?? dated.find(i => i > start) ?? -1;
  const name = head.findIndex((_, i) => !dated.includes(i) && !numeric.includes(i) && body.some(r => r[i])); // dates beside numbers are a chart over time
  if (name < 0 || end < 0 && numeric.some(i => !INDEX.test(head[i]))) return null;
  const all = body.flatMap(r => [r[start], end < 0 ? '' : r[end]]).map(c => dateParts(c || '')).filter(d => d?.pair), over = k => all.some(d => d.pair[k] > 12), dayFirst = over(0) || !over(1) && all.some(d => d.dots);
  if (over(0) && over(1)) throw Error('Some dates start with the day and others with the month. Write them like 2026-03-09.');
  const day = (cell, i, what) => {
    const p = dateParts(cell); if (!p) throw Error('Row ' + (i + 1) + ': ' + (cell ? '“' + cell.slice(0, 40) + '” under ' : 'there is no date under ') + what + (cell ? ' is not a date' : '') + '. Write dates like 2026-03-09.');
    const [y, m, d] = p.d || [p.year, ...(dayFirst ? [p.pair[1], p.pair[0]] : p.pair)], at = new Date(Date.UTC(y, m - 1, d));
    if (at.getUTCFullYear() !== y || at.getUTCMonth() !== m - 1 || at.getUTCDate() !== d) throw Error('Row ' + (i + 1) + ': there is no day “' + cell + '”.');
    return at.toISOString().slice(0, 10);
  };
  const rows = body.map((r, i) => {
    if (!r[name]) throw Error('Row ' + (i + 1) + ' has no name.');
    return { name: r[name], start: day(r[start], i, head[start]), ...(end >= 0 && r[end] ? { end: day(r[end], i, head[end]) } : {}) };
  });
  const used = [name, start, end].filter(i => i >= 0), unsure = all.length && !over(0) && !over(1) && !all.some(d => d.dots) && all.some(d => d.pair[0] !== d.pair[1]);
  return { kind: 'timeline', columns: used.map(i => head[i]), cells: body.map(r => used.map(i => r[i])), rows,
    notes: [...(unsure ? ['Dates such as 3/9 are read with the month first. Write 2026-03-09 to be exact.'] : []), ...leftOut(head, body, used, 'A timeline shows the task and its dates.')] };
}
// The chart kit takes short plain words: no angle brackets, braces, line breaks or anything that reads like a web address.
const plain = s => s.replace(/[\x00-\x1f]+/g, ' ').replace(/-+>/g, '→').replace(/<=/g, '≤').replace(/>=/g, '≥')
  .replace(/\s*([<>])\s*(?=[-+.\d$€£])/g, (_, sign, at) => { const w = sign === '<' ? 'under ' : 'over '; return at ? ' ' + w : w[0].toUpperCase() + w.slice(1); })
  .replace(/[<>{}]/g, c => ({ '<': '‹', '>': '›', '{': '(', '}': ')' })[c])
  .replace(/(https?|file):\/\//gi, '').replace(/(https?|file|data|javascript):/gi, '$1,').replace(/\/{2,}/g, '/').replace(/\s+/g, ' ').trim();
const LONGEST = 32, TITLE = 60;
// Names as the chart shows them: plain, at most 32 characters, and still different from each other.
function shortNames(names, longest = LONGEST) {
  const used = new Set();
  return names.map(name => {
    const s = plain(name) || 'Unnamed', tries = [s, s.slice(0, longest - 1).trim() + '…', s.slice(0, longest / 2 - 1).trim() + '…' + s.slice(-longest / 2).trim()];
    let out = tries.find(t => t.length <= longest && !used.has(t));
    for (let n = 2; !out; n++) { const t = s.slice(0, longest - 5).trim() + '… ' + n; if (!used.has(t)) out = t; }
    used.add(out); return out;
  });
}
// The brief's first sentence as a title: one line, no full web addresses, cut between words.
export function titleFrom(goal, fallback) {
  // a web address at the end of a sentence goes; one inside it leaves its site's name, so the sentence still reads
  const words = goal.replace(/\b(?:https?:\/\/|www\.)\S+?(?=[.,;:!?)]*(?:\s|$))/gi, (at, i) => /^(?:[.!?]+(?:\s|$)|[^\S\n]*(?:\n|$))/.test(goal.slice(i + at.length)) ? ' '
    : at.replace(/^https?:\/\//i, '').replace(/[/?#].*$/, '').replace(/^.*@|:\d+$/g, '').replace(/^www\./i, '')).replace(/\b(?:data|file|javascript):\S+/gi, ' ');
  const tidy = s => s.replace(/(?:[\s,;:(–—-]|\s(?:at|from|on|in|see|of|via|to|with|and|or|for|the|an?))+$/i, '');
  const s = words.split(/[.!?](?=\s|$)|\n\s*\n/).map(x => tidy(plain(x))).find(x => /[\p{L}\p{N}]/u.test(x)) || fallback;
  if (s.length <= TITLE) return s;
  const cut = s.slice(0, TITLE), space = cut.lastIndexOf(' ');
  return (space > TITLE / 2 ? tidy(cut.slice(0, space)) : s.slice(0, TITLE - 1)) + '…';
}
const field = (s, fallback, suffix = '') => { const f = s.replace(/[^A-Za-z0-9]+/g, '_').replace(/^[^A-Za-z]+|_+$/g, '').slice(0, LONGEST - 1 - suffix.length) || fallback; return (f in {} ? f + '_' : f) + suffix; };
const DAY = '(mon(day)?|tue(s(day)?)?|wed(nesday)?|thu(r(s(day)?)?)?|fri(day)?|sat(urday)?|sun(day)?)';
const MONTH = '(jan(uary)?|feb(ruary)?|mar(ch)?|apr(il)?|may|june?|july?|aug(ust)?|sep(t(ember)?)?|oct(ober)?|nov(ember)?|dec(ember)?)';
const DATED = new RegExp('^(\\d{4}|q[1-4]|week|day|' + MONTH + '|' + DAY + ')\\b', 'i');
const UNITS = [[1, ''], [1e6, '_millions'], [1e9, '_billions'], [1e12, '_trillions']];
// The chart for a table, and in `notes` whatever had to change to draw it. The kit takes values up to 1 billion.
export function chartFrom(table, title) {
  const top = Math.max(...table.rows.map(r => Math.abs(r.value))), unit = UNITS.find(u => top / u[0] <= 1e9);
  if (!unit) throw Error('The largest number is too large to chart. Use a larger unit in the table, such as billions.');
  const x = field(table.x, 'Name'); let y = field(table.y, 'Value', unitSuffix(table.unit, table.y) + unit[1]); if (y === x) y = 'Value_2';
  const names = shortNames(table.rows.map(r => r.name)), notes = [...(table.notes || [])];   // a table saved before 0.36.1 has no notes
  if (names.some((n, i) => n.length < table.rows[i].name.length && n.includes('…'))) notes.push('Names over ' + LONGEST + ' characters are shortened on the chart.');
  if (unit[1]) notes.push('The chart shows the values in ' + unit[1].slice(1) + '.');
  const mark = table.rows.every(r => DATED.test(r.name)) ? 'line' : 'bar';
  return { notes, chart: { title, mark, data: { values: names.map((n, i) => ({ [x]: n, [y]: table.rows[i].value / unit[0] })) },
    encoding: { x: { field: x, type: 'nominal' }, y: { field: y, type: 'quantitative' } } } };
}
// The kit's input for any table (kit/builders.mjs, or the chart above), and in `notes` whatever had to change to draw it.
export function inputFrom(table, title) {
  if (!table.kind) { const { chart, notes } = chartFrom(table, title); return { input: chart, notes }; }
  const notes = [...table.notes], { kind, rows } = table, note = t => { if (!notes.includes(t)) notes.push(t); };
  // one name per thing, however the rows capitalize it
  const naming = (all, longest) => { const key = n => n.replace(/\s+/g, ' ').toLowerCase(), first = new Map(); for (const n of all) if (n && !first.has(key(n))) first.set(key(n), n); const short = shortNames([...first.values()], longest), at = new Map([...first.keys()].map((k, i) => [k, short[i]]));
    if ([...first.values()].some((n, i) => short[i].includes('…') && short[i].length < n.length)) note('Names over ' + longest + ' characters are shortened in the picture.'); return n => at.get(key(n)); };
  const cut = (s, most) => { const t = plain(s); if (t.length <= most) return t; note('Texts over ' + most + ' characters are shortened in the picture.'); return t.slice(0, most - 1).trim() + '…'; };
  if (kind === 'timeline') { const name = shortNames(rows.map(r => r.name), 48); return { notes, input: { kind, title, tasks: rows.map((r, i) => ({ ...r, name: name[i] })) } }; }
  const name = naming(rows.flatMap(r => [r.from, r.to]), LONGEST);
  if (kind === 'sequence') return { notes, input: { kind, title, messages: rows.map(r => ({ from: name(r.from), to: name(r.to), text: cut(r.text, 80) || 'Message' })) } };
  if (kind === 'flow') {
    const less = rows.findIndex(r => r.amount < 0); if (less >= 0) throw Error('Row ' + (less + 1) + ' has an amount below zero. A flow needs amounts above zero.');
    const kept = rows.filter(r => r.amount), unit = UNITS.find(u => Math.max(...kept.map(r => r.amount)) / u[0] <= 1e9); if (!unit) throw Error('The largest amount is too large to draw. Use a larger unit in the table, such as billions.');
    if (kept.length < rows.length) note('Rows with an amount of zero are left out.'); if (kept.length < 2) throw Error('Use at least 2 rows with an amount above zero.');
    const word = unit[1].slice(1); if (word) note('The amounts are in ' + word + '.');
    const says = [unitSuffix(table.unit, table.columns[2]).slice(1).replace(/_/g, ' '), word].filter(Boolean).join(', '), measured = cut(table.columns[2], says ? Math.max(7, 29 - says.length) : 32) + (says ? ' (' + says + ')' : '');
    return { notes, input: { kind, title, measure: measured, links: kept.map(r => ({ from: name(r.from), to: name(r.to), amount: r.amount / unit[0] })) } };
  }
  const layerOf = naming(rows.flatMap(r => [r.layer, r.toLayer]), LONGEST), layers = new Map();
  for (const [n, l] of rows.flatMap(r => [[r.from, r.layer], [r.to, r.toLayer]])) if (n) { const at = name(n), layer = l ? layerOf(l) : ''; if (layer && layers.get(at) && layers.get(at) !== layer) throw Error(at + ' is in two layers: ' + layers.get(at) + ' and ' + layer + '.'); layers.set(at, layers.get(at) || layer); }
  return { notes, input: { kind, title, systems: [...layers].map(([n, layer]) => (layer ? { name: n, layer } : { name: n })), connections: rows.filter(r => r.to).map(r => ({ from: name(r.from), to: name(r.to), ...(plain(r.label) ? { label: cut(r.label, 40) } : {}) })) } };
}
