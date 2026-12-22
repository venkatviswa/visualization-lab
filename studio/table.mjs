// The page reads tables with this file too, so it uses nothing from Node.
// A pasted table or CSV: one column of names, one column of numbers, 2 to 32 rows. Anything else is refused with a reason.
export function parseTable(text) {
  const lines = String(text || '').split(/\r?\n/).filter(l => l.trim());
  if (!lines.length) return null;
  const tab = lines[0].includes('\t');
  const cells = line => {
    if (tab) return line.split('\t').map(c => c.trim());
    const out = []; let cell = '', quoted = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (quoted) { if (c === '"' && line[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') quoted = false; else cell += c; }
      else if (c === '"') quoted = true; else if (c === ',') { out.push(cell.trim()); cell = ''; } else cell += c;
    }
    return [...out, cell.trim()];
  };
  const num = c => /^[-+]?[$€£]?\d[\d,]*(\.\d+)?%?$|^[-+]?\.\d+$/.test(c) ? Number(c.replace(/[$€£,%]/g, '')) : NaN;
  const grid = lines.map(cells), head = grid[0];
  if (head.length < 2) throw Error('Use two columns separated by a comma or a tab: a name and a number.');
  if (head.some(c => Number.isFinite(num(c)))) throw Error('Start with a heading row, for example: Outcome, Records');
  const body = grid.slice(1);
  if (body.length < 2 || body.length > 32) throw Error('Use 2 to 32 rows under the headings.');
  const bad = body.findIndex(r => r.length !== head.length);
  if (bad >= 0) throw Error('Row ' + (bad + 1) + ' has ' + body[bad].length + ' cells and the headings have ' + head.length + '. Put a number with commas in quotes.');
  const numeric = head.map((_, i) => i).filter(i => body.every(r => Number.isFinite(num(r[i])))), y = numeric.find(i => i) ?? numeric[0] ?? -1;   // years in front are names
  if (y < 0) throw Error('No column holds a number in every row.');
  const x = head.findIndex((_, i) => i !== y);
  const rows = body.map(r => ({ name: r[x], value: num(r[y]) }));
  const blank = rows.findIndex(r => !r.name);
  if (blank >= 0) throw Error('Row ' + (blank + 1) + ' has no name.');
  if (new Set(rows.map(r => r.name)).size !== rows.length) throw Error('Each row needs its own name.');
  return { x: head[x], y: head[y], rows, total: rows.reduce((n, r) => n + r.value, 0) };
}
// The chart kit takes short plain words: no angle brackets, braces, line breaks or anything that reads like a web address.
const plain = s => s.replace(/[\x00-\x1f]+/g, ' ').replace(/-+>/g, '→').replace(/<=/g, '≤').replace(/>=/g, '≥')
  .replace(/\s*([<>])\s*(?=[-+.\d$€£])/g, (_, sign, at) => { const w = sign === '<' ? 'under ' : 'over '; return at ? ' ' + w : w[0].toUpperCase() + w.slice(1); })
  .replace(/[<>{}]/g, c => ({ '<': '‹', '>': '›', '{': '(', '}': ')' })[c])
  .replace(/(https?|file):\/\//gi, '').replace(/(https?|file|data|javascript):/gi, '$1,').replace(/\/{2,}/g, '/').replace(/\s+/g, ' ').trim();
const LONGEST = 32, TITLE = 60;
// Names as the chart shows them: plain, at most 32 characters, and still different from each other.
function shortNames(names) {
  const used = new Set();
  return names.map(name => {
    const s = plain(name) || 'Unnamed', tries = [s, s.slice(0, LONGEST - 1).trim() + '…', s.slice(0, 15).trim() + '…' + s.slice(-16).trim()];
    let out = tries.find(t => t.length <= LONGEST && !used.has(t));
    for (let n = 2; !out; n++) { const t = s.slice(0, LONGEST - 5).trim() + '… ' + n; if (!used.has(t)) out = t; }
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
  const x = field(table.x, 'Name'); let y = field(table.y, 'Value', unit[1]); if (y === x) y = 'Value_2';
  const names = shortNames(table.rows.map(r => r.name)), notes = [];
  if (names.some((n, i) => n.length < table.rows[i].name.length && n.includes('…'))) notes.push('Names over ' + LONGEST + ' characters are shortened on the chart.');
  if (unit[1]) notes.push('The chart shows the values in ' + unit[1].slice(1) + '.');
  const mark = table.rows.every(r => DATED.test(r.name)) ? 'line' : 'bar';
  return { notes, chart: { title, mark, data: { values: names.map((n, i) => ({ [x]: n, [y]: table.rows[i].value / unit[0] })) },
    encoding: { x: { field: x, type: 'nominal' }, y: { field: y, type: 'quantitative' } } } };
}
