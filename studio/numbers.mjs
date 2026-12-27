// How a table writes its numbers: separators, currencies and percent signs. The page uses this file too, so it uses nothing from Node.
// A number is never guessed: “1,5” and “1.234” are asked about unless the table itself settles them, and two units never share a scale.
const DOLLARS = { USD: 'US dollars', CAD: 'Canadian dollars', AUD: 'Australian dollars', NZD: 'New Zealand dollars', SGD: 'Singapore dollars', HKD: 'Hong Kong dollars', MXN: 'Mexican pesos' };
const NAMES = { $: 'dollars', '¥': 'yen or yuan', ...DOLLARS, EUR: 'euros', GBP: 'pounds', JPY: 'yen', CNY: 'yuan', INR: 'rupees', CHF: 'Swiss francs', SEK: 'Swedish kronor', NOK: 'Norwegian kroner', DKK: 'Danish kroner', PLN: 'zloty', BRL: 'reais', ZAR: 'rand', KRW: 'won', '%': 'percent' };
const SIGNS = { 'US$': 'USD', 'CA$': 'CAD', 'C$': 'CAD', 'AU$': 'AUD', 'A$': 'AUD', 'NZ$': 'NZD', 'S$': 'SGD', 'HK$': 'HKD', 'R$': 'BRL', $: '$', '€': 'EUR', '£': 'GBP', '¥': '¥', '₹': 'INR' };
const CURRENCY = [...Object.keys(SIGNS), ...Object.keys(NAMES).filter(k => k.length === 3)].map(s => s.replace('$', '\\$')).join('|');
const CELL = new RegExp('^([-+−]?)\\s*(' + CURRENCY + ')?\\s*([-+−]?)\\s*(\\d[\\d.,\\s\'’]*|[.,]\\d+)\\s*(%|' + CURRENCY + ')?$');
const HEAD = new RegExp('(?<![A-Za-z])(?:' + CURRENCY.replace(/\|([A-Z]{3})(?=\||$)/g, '|$1(?![A-Za-z])') + ')|%', 'g'), WORDS = [[/\bpercent(age)?\b|\bpct\b/i, '%'], [/\bdollars\b/i, '$'], [/\beuros\b/i, 'EUR']];
const code = s => (s ? SIGNS[s] || s : '');
// 1,234.5 with d = '.', or 1.234,5 with d = ','. Spaces and apostrophes group in both, and India groups with commas in twos.
function digits(text, d) {
  const at = text.lastIndexOf(d), whole = at < 0 ? text : text.slice(0, at), part = at < 0 ? '' : text.slice(at + 1), g = d === '.' ? ',' : '\\.';
  if (at >= 0 && !/^\d+$/.test(part)) return NaN;
  const ok = whole === '' ? at >= 0 : /^\d+$/.test(whole) || new RegExp('^[1-9]\\d{0,2}(?:' + g + '\\d{3})+$').test(whole) || /^[1-9]\d{0,2}(?:([ \u00a0\u202f'’])\d{3})(?:\1\d{3})*$/.test(whole) || d === '.' && /^[1-9]\d?(?:,\d{2})+,\d{3}$/.test(whole);
  return ok ? Number(whole.replace(/\D/g, '') + (part ? '.' + part : '')) : NaN;
}
// One cell: its value with a decimal point, its value with a decimal comma, and its unit. Null when it is not a number at all.
export function readCell(cell) {
  const m = CELL.exec(String(cell ?? '').trim()); if (!m || m[1] && m[3]) return null;
  let unit = code(m[2]); const after = code(m[5]);
  if (unit && after && unit !== after) { if (unit !== '$' || !DOLLARS[after]) return null; unit = after; }
  unit ||= after;
  const text = m[4].trim(), sign = /[-−]/.test(m[1] + m[3]) ? -1 : 1, point = sign * digits(text, '.'), comma = sign * digits(text, ',');
  return Number.isFinite(point) || Number.isFinite(comma) ? { text, point, comma, unit } : null;
}
export const isNumber = cell => !!readCell(cell);
// What one cell says about the format: 'point' or 'comma' for sure, 'maybe' for “1,5” and “1.234”, and '' when it says nothing.
function sure({ text, point, comma }) {
  if (Number.isFinite(point) && Number.isFinite(comma)) return point === comma ? '' : text.includes('.') ? 'maybe' : '';
  if (Number.isFinite(point)) return 'point';
  return /^[1-9]\d{0,2},\d+$/.test(text) ? 'maybe' : 'comma';
}
const quote = s => '“' + String(s).slice(0, 40) + '”', FORMATS = { point: 'a decimal point', comma: 'a decimal comma' };
export const shown = v => String(+Number(v).toPrecision(15));
// A sum or a difference in a sentence, with every digit it has.
export const said = v => (+v.toPrecision(15)).toLocaleString('en-US', { maximumFractionDigits: 20 });
// The format of one column. `others` are cells of the table's other number columns, asked only when this column leaves it open.
function formatOf(cells, read, name, choice, others) {
  const fits = f => read.every(r => Number.isFinite(r[f])), at = kind => read.findIndex(r => sure(r) === kind), where = i => quote(cells[i]) + ' (row ' + (i + 1) + ')';
  if (choice === 'point' || choice === 'comma') {
    const i = read.findIndex(r => !Number.isFinite(r[choice]));
    if (i >= 0) throw Error('Row ' + (i + 1) + ': ' + quote(cells[i]) + ' under ' + name + ' does not fit ' + FORMATS[choice] + '. Choose another number format or correct the table.');
    return choice;
  }
  const point = at('point'), comma = at('comma'), maybe = at('maybe');
  const odd = point >= 0 ? read.findIndex(r => !Number.isFinite(r.point)) : -1;
  if (odd >= 0) throw Error('The numbers under ' + name + ' are written in two ways: ' + where(point) + ' has a decimal point or commas between thousands, and ' + where(odd) + ' has a decimal comma. Write them the same way.');
  if (point >= 0) return 'point';
  if (comma >= 0) return 'comma';
  if (maybe < 0) return 'point';
  const said = new Set(others.map(c => readCell(c)).filter(Boolean).map(sure).filter(s => s === 'point' || s === 'comma'));
  if (said.size === 1 && fits([...said][0])) return [...said][0];
  const choose = ['point', 'comma'].filter(fits).map(f => ({ numbers: f, value: shown(read[maybe][f]), label: (f === 'point' ? 'Decimal point: ' : 'Decimal comma: ') + read[maybe].text + ' is ' + shown(read[maybe][f]) }));
  const e = Error(where(maybe).replace(')', ', ' + name + ')') + (choose.length > 1 ? ' could be ' + choose[0].value + ' or ' + choose[1].value + '. Choose a number format.'
    : ' is not clear: with a decimal comma it is ' + choose[0].value + '. Choose that number format or correct the table.'));
  e.choose = choose; throw e;
}
// A unit written in the heading: “Orders (%)”, “Amount due ($)”, “Revenue USD”.
export function headUnit(name) {
  const found = new Set([...(name.match(HEAD) || []).map(code), ...WORDS.filter(([re]) => re.test(name)).map(w => w[1])]);
  if (found.size === 2 && found.has('$')) for (const k of Object.keys(DOLLARS)) if (found.has(k)) return k;
  return found.size === 1 ? [...found][0] : '';
}
const same = (a, b) => a === b || a === '$' && b === 'USD' || a === 'USD' && b === '$';
function unitOf(cells, read, name) {
  const head = headUnit(name), first = read.findIndex(r => r.unit), where = i => quote(cells[i]) + ' in row ' + (i + 1);
  if (first < 0) return head;
  let unit = read[first].unit;
  const other = read.findIndex(r => r.unit && !same(r.unit, unit));
  if (other >= 0) throw Error('The numbers under ' + name + ' have different ' + (unit === '%' || read[other].unit === '%' ? 'units' : 'currencies') + ': ' + where(first) + ' and ' + where(other) + '. Use one for the whole column.');
  if (read.some(r => r.unit === 'USD')) unit = 'USD';
  if (head && !same(head, unit) && !(unit === '$' && DOLLARS[head])) throw Error('The heading ' + name + ' says ' + NAMES[head] + ', and row ' + (first + 1) + ' has ' + quote(cells[first]) + '. Use one for the whole column.');
  const bare = head ? -1 : read.findIndex(r => !r.unit && r.point !== 0);
  if (bare >= 0) throw Error('The numbers under ' + name + ' mix ' + NAMES[unit] + ' with plain numbers: ' + where(first) + ' and ' + where(bare) + '. Write the unit in every row or in the heading.');
  return head && DOLLARS[head] ? head : unit;
}
// A whole column as numbers: { values, unit, numbers, notes }. Throws with a reason, and with `choose` when a format has to be chosen.
export function readColumn(cells, name, choice, others = []) {
  const read = cells.map(readCell), bad = read.findIndex(r => !r);
  if (bad >= 0) throw Error('Row ' + (bad + 1) + ': ' + (cells[bad] ? quote(cells[bad]) + ' under ' + name + ' is not a number.' : 'there is no number under ' + name + '.'));
  const numbers = formatOf(cells, read, name, choice, others), unit = unitOf(cells, read, name), values = read.map(r => r[numbers] || 0);
  // a computer keeps about 15 digits of a number; the last ones of a longer one would be changed without a word
  const long = read.findIndex(r => { const [whole, part = ''] = r.text.split(numbers === 'comma' ? ',' : '.'), all = (whole + part).replace(/\D/g, ''); return all.replace(/^0+/, '').replace(part ? '' : /0+$/, '').length > 15 && part.length <= 6; });
  if (long >= 0) throw Error('Row ' + (long + 1) + ': ' + quote(cells[long]) + ' under ' + name + ' has more than 15 digits, more than can be added up exactly. Round it, or write the column in a larger unit.');
  const changed = read.findIndex(r => r.point !== r.comma);
  return { values, unit, numbers, notes: numbers === 'comma' && changed >= 0 ? ['The numbers under ' + name + ' are read with a decimal comma: ' + quote(cells[changed]) + ' is ' + shown(values[changed]) + '.'] : [] };
}
// A share in words: never 0% for a row that has something, and never 100% for one that has not everything.
export const percent = v => (v > 0 && v < 0.05 ? 'under 0.1%' : v < 100 && v >= 99.95 ? 'over 99.9%' : v.toFixed(1) + '%');
export const unitWord = unit => NAMES[unit] || '';
// The unit as the end of a field name, unless the heading already says it.
export function unitSuffix(unit, heading) {
  const word = unitWord(unit); if (!word) return '';
  const last = word.split(' ').pop(), has = w => new RegExp('(^|[^A-Za-z])' + w.replace(/\W/g, '\\$&') + '([^A-Za-z]|$)', 'i').test(heading);
  return has(last) || /^[A-Z]{3}$/.test(unit) && has(unit) || unit === '%' && /percent|pct/i.test(heading) ? '' : '_' + (/^[A-Z]{3}$/.test(unit) && !['EUR', 'GBP', 'JPY', 'INR'].includes(unit) ? unit : word.replace(/ /g, '_'));
}
// The kit has the same two functions (kit/declarative.mjs), because the page cannot load the kit.
// Exact arithmetic on the numbers as they are written: 0.1 + 0.2 is 0.3, and one missing record in two billion is still missing.
// gapOf(a, b) is the sum of a less the sum of b, and 0 only when nothing is left. A number with more than 15 digits is already rounded
// by the time a computer has read it, so only then the last digits do not count.
export function sumOf(list) {
  const parts = list.map(v => { const [m, e = 0] = String(v).split('e'), [w, f = ''] = m.split('.'); return [BigInt(w + f), f.length - e]; }), most = Math.max(0, ...parts.map(p => p[1]));
  return Number(parts.reduce((n, [v, d]) => n + v * 10n ** BigInt(most - d), 0n) + 'e-' + most);
}
export function gapOf(a, b) {
  const all = [...a, ...b.map(v => -v)], gap = sumOf(all), long = all.some(v => String(v).replace(/e.*|\D/g, '').replace(/^0+|0+$/g, '').length > 15);
  return long && Math.abs(gap) <= all.length * 2.3e-16 * Math.max(...all.map(Math.abs)) ? 0 : gap;
}
