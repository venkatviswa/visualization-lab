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
  const y = head.findIndex((_, i) => body.every(r => Number.isFinite(num(r[i]))));
  if (y < 0) throw Error('No column holds a number in every row.');
  const x = head.findIndex((_, i) => i !== y);
  const rows = body.map(r => ({ name: r[x], value: num(r[y]) }));
  if (new Set(rows.map(r => r.name)).size !== rows.length) throw Error('Each row needs its own name.');
  return { x: head[x], y: head[y], rows, total: rows.reduce((n, r) => n + r.value, 0) };
}
const field = (s, fallback) => { const f = s.replace(/[^A-Za-z0-9]+/g, '_').replace(/^[^A-Za-z]+|_+$/g, '').slice(0, 32); return f || fallback; };
export function chartFrom(table, title) {
  const x = field(table.x, 'Name'); let y = field(table.y, 'Value'); if (y === x) y = 'Value_2';
  const dated = table.rows.every(r => /^(\d{4}|q[1-4]|(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*|mon|tue|wed|thu|fri|sat|sun|week|day)\b/i.test(r.name));
  return { title, mark: dated ? 'line' : 'bar', data: { values: table.rows.map(r => ({ [x]: r.name, [y]: r.value })) },
    encoding: { x: { field: x, type: 'nominal' }, y: { field: y, type: 'quantitative' } } };
}
