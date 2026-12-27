// Four more lessons from your own data, with no model: a flow, a sequence, an architecture diagram and a timeline.
// Like declarative.mjs: the input is bounded and copied into plain data, the model, check and renderer are fixed code from this
// file, and the data reaches them only as JSON. Each lesson has one version in plain SVG, so its page needs no library file.
import { record, label, chartLesson, SHARED } from './declarative.mjs';
import { PICTURES } from './pictures.mjs';

export const KINDS = { flow: 'Sankey', sequence: 'sequence diagram', architecture: 'architecture diagram', timeline: 'Gantt timeline' };
const ROWS = [2, 32], DAY = 86400000;
const list = (value, path) => {
  if (!Array.isArray(value) || value.length < ROWS[0] || value.length > ROWS[1]) throw Error('Supply ' + ROWS.join(' to ') + ' ' + path);
  return value;
};
const names = (rows, most, what) => {
  const all = [...new Set(rows)];
  if (all.length > most) throw Error('Use at most ' + most + ' ' + what + '. This has ' + all.length + '.');
  return all;
};
// Longest path from the start, over links that go forward. `back` marks the links that close a circle, in input order.
function columnsOf(all, links) {
  const out = new Map(all.map(n => [n, []])), state = new Map(), back = new Set();
  links.forEach(l => { if (l.from !== l.to) out.get(l.from).push(l); });
  const visit = n => { state.set(n, 1); for (const l of out.get(n)) if (state.get(l.to) === 1) back.add(l); else if (!state.has(l.to)) visit(l.to); state.set(n, 2); };
  const fed = new Set(links.map(l => l.to));
  for (const n of [...all.filter(n => !fed.has(n)), ...all]) if (!state.has(n)) visit(n);
  const column = new Map(all.map(n => [n, 0]));
  for (let moved = true; moved;) {
    moved = false;
    for (const l of links) if (l.from !== l.to && !back.has(l) && column.get(l.to) <= column.get(l.from)) { column.set(l.to, column.get(l.from) + 1); moved = true; }
  }
  return { column, back };
}

export function validateFlow(input) {
  record(input, ['kind', 'title', 'measure', 'links'], 'flow');
  const title = label(input.title, 100, 'title'), measure = label(input.measure ?? 'Amount', 32, 'measure'), seen = new Set();
  const links = list(input.links, 'links').map((l, i) => {
    record(l, ['from', 'to', 'amount'], 'link ' + (i + 1));
    const from = label(l.from, 32, 'Source ' + (i + 1)), to = label(l.to, 32, 'Target ' + (i + 1));
    if (from === to) throw Error('Row ' + (i + 1) + ' goes from ' + from + ' to itself. A flow moves forward.');
    if (seen.has(from + '\n' + to)) throw Error(from + ' → ' + to + ' is there twice. Add the two amounts together.');
    seen.add(from + '\n' + to);
    if (!Number.isFinite(l.amount) || l.amount <= 0 || l.amount > 1e9) throw Error('Row ' + (i + 1) + ' needs an amount above zero, up to 1 billion.');
    return { from, to, amount: l.amount };
  });
  const stages = names(links.flatMap(l => [l.from, l.to]), 24, 'stages'), { column, back } = columnsOf(stages, links);
  if (back.size) { const l = [...back][0]; throw Error('The flow goes in a circle at ' + l.from + ' → ' + l.to + '. A flow moves forward: give the second visit its own name.'); }
  const last = Math.max(...column.values()), leaves = new Set(links.map(l => l.from));
  return { kind: 'flow', title, measure, links, stages: stages.map(name => ({ name, column: leaves.has(name) ? column.get(name) : last })) };
}
export function validateSequence(input) {
  record(input, ['kind', 'title', 'messages'], 'sequence');
  const messages = list(input.messages, 'messages').map((m, i) => {
    record(m, ['from', 'to', 'text'], 'message ' + (i + 1));
    return { from: label(m.from, 32, 'Sender ' + (i + 1)), to: label(m.to, 32, 'Receiver ' + (i + 1)), text: label(m.text, 80, 'Message ' + (i + 1)) };
  });
  return { kind: 'sequence', title: label(input.title, 100, 'title'), messages, actors: names(messages.flatMap(m => [m.from, m.to]), 8, 'participants') };
}
export function validateArchitecture(input) {
  record(input, ['kind', 'title', 'systems', 'connections'], 'architecture');
  const title = label(input.title, 100, 'title'), layers = new Map(), seen = new Set();
  if (input.systems !== undefined && (!Array.isArray(input.systems) || input.systems.length > 24)) throw Error('Supply up to 24 systems');
  for (const [i, s] of (input.systems || []).entries()) {
    record(s, ['name', 'layer'], 'system ' + (i + 1));
    const name = label(s.name, 32, 'System ' + (i + 1)), layer = s.layer === undefined ? '' : label(s.layer, 32, 'Layer ' + (i + 1));
    if (layers.has(name)) throw Error(name + ' is listed twice.');
    layers.set(name, layer);
  }
  const links = list(input.connections, 'connections').map((c, i) => {
    record(c, ['from', 'to', 'label'], 'connection ' + (i + 1));
    const from = label(c.from, 32, 'Source ' + (i + 1)), to = label(c.to, 32, 'Target ' + (i + 1)), text = c.label === undefined ? '' : label(c.label, 40, 'Label ' + (i + 1));
    if (from === to) throw Error('Row ' + (i + 1) + ' connects ' + from + ' to itself.');
    if (seen.has(from + '\n' + to)) throw Error(from + ' → ' + to + ' is there twice. Put both labels on one row.');
    seen.add(from + '\n' + to);
    return { from, to, label: text };
  });
  const all = names([...layers.keys(), ...links.flatMap(l => [l.from, l.to])], 24, 'systems'), named = [...new Set([...layers.values()].filter(Boolean))];
  if (named.length && all.some(n => !layers.get(n))) named.push('Other');
  const { column } = columnsOf(all, links);
  return { kind: 'architecture', title, layers: named, links, systems: all.map(name => ({ name, column: named.length ? named.indexOf(layers.get(name) || 'Other') : column.get(name) })) };
}
export function validateTimeline(input) {
  record(input, ['kind', 'title', 'tasks'], 'timeline');
  const seen = new Set(), day = (v, path) => {
    const at = typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) ? Date.parse(v + 'T00:00:00Z') : NaN;
    if (!Number.isFinite(at) || new Date(at).toISOString().slice(0, 10) !== v || v < '1900' || v > '2200') throw Error(path + ' must be a date such as 2026-03-09');
    return at / DAY;
  };
  const tasks = list(input.tasks, 'tasks').map((t, i) => {
    record(t, ['name', 'start', 'end'], 'task ' + (i + 1));
    const name = label(t.name, 48, 'Task ' + (i + 1)), start = day(t.start, 'The start of ' + name), end = t.end === undefined ? start : day(t.end, 'The end of ' + name);
    if (seen.has(name)) throw Error('Duplicate task ' + name);
    seen.add(name);
    if (end < start) throw Error(name + ' ends before it starts.');
    return { name, start, end, point: t.end === undefined };
  });
  return { kind: 'timeline', title: label(input.title, 100, 'title'), tasks };
}

// ---- What runs in the lesson. Every function below is serialized as it stands, so it uses only specData, model and the helpers it is given.
function flowModel(p) {
  const { links, measure } = specData, sum = a => sumOf(a.map(l => l.amount));
  const stages = specData.stages.map(s => {
    const into = links.filter(l => l.to === s.name), out = links.filter(l => l.from === s.name), received = sum(into), sent = sum(out);
    return { name: s.name, column: s.column, received, sent, amount: Math.max(received, sent), role: !into.length ? 'start' : !out.length ? 'end' : 'middle' };
  });
  const started = sumOf(stages.filter(s => s.role === 'start').map(s => s.sent)), focus = p.focus ? stages[p.focus - 1] : null;
  const ended = sumOf(stages.filter(s => s.role === 'end').map(s => s.received));
  const share = v => { const s = v / Math.max(started, ended) * 100; return (s && s < 1 ? 'under 1' : s < 100 && s > 99 ? 'over 99' : Math.round(s)) + '%'; };
  const flows = links.map(l => ({ from: l.from, to: l.to, amount: l.amount, on: !focus || l.from === focus.name || l.to === focus.name }));
  const some = (a, say) => a.slice(0, 4).map(say).join(', ') + (a.length > 4 ? ' and ' + (a.length - 4) + ' more' : '');
  // the largest first, and what the table does not account for always among those that are named
  const biggest = a => { const list = a.slice().sort((x, y) => y.amount - x.amount), lost = list.findIndex(x => (x.name ?? x.to) === 'Not accounted for'); if (lost > 3) list.splice(3, 0, ...list.splice(lost, 1)); return list; };
  const gap = s => gapOf([s.received], [s.sent]), uneven = stages.filter(s => s.role === 'middle' && gap(s));
  let summary;
  if (focus) {
    const parts = [focus.name + ':'];
    if (focus.received) parts.push(num(focus.received) + ' in from ' + some(biggest(links.filter(l => l.to === focus.name)), l => l.from + ' (' + num(l.amount) + ')') + '.');
    if (focus.sent) parts.push(num(focus.sent) + ' out to ' + some(biggest(links.filter(l => l.from === focus.name)), l => l.to + ' (' + num(l.amount) + ')') + '.');
    if (uneven.includes(focus)) parts.push(gap(focus) > 0 ? num(gap(focus)) + ' do not leave it.' : num(-gap(focus)) + ' more leave it than arrive.');
    summary = parts.join(' ');
  } else summary = measure + ': ' + num(started) + ' at the start. It ends at ' + some(biggest(stages.filter(s => s.role === 'end')), s => s.name + ' (' + num(s.received) + ', ' + share(s.received) + ')') + '.'
    + (uneven.length ? ' In and out differ at ' + some(uneven, s => s.name + ' (' + num(s.received) + ' in, ' + num(s.sent) + ' out)') + '.' : '');
  return { summary, measure, started, stages, flows, columns: Math.max(...stages.map(s => s.column)) + 1 };
}
function flowCheck(p) {
  const m = model(p), near = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b)), at = {};
  for (const l of specData.links) { (at['> ' + l.to] ??= []).push(l.amount); (at['< ' + l.from] ??= []).push(l.amount); }
  const sum = a => (a || []).reduce((x, y) => x + y, 0), adds = (v, a) => near(v, sum(a)) && !gapOf([v], a || []), col = Object.fromEntries(m.stages.map(s => ['=' + s.name, s.column]));
  const role = (r, k) => m.stages.filter(s => s.role === r).map(s => s[k]), held = gapOf(role('middle', 'received'), role('middle', 'sent')), ended = sumOf(role('end', 'received'));
  const pass = m.stages.every(s => adds(s.received, at['> ' + s.name]) && adds(s.sent, at['< ' + s.name])) && !gapOf([m.started], [ended, held]) && m.flows.length === specData.links.length && m.flows.every((l, i) => l.amount === specData.links[i].amount && col['=' + l.from] < col['=' + l.to]);
  return { pass, detail: num(m.started) + ' start, ' + num(ended) + ' reach an end' + (!held ? ', and nothing is lost on the way.' : ' and ' + num(Math.abs(held)) + (held > 0 ? ' stay on the way.' : ' join on the way.')) };
}
function sequenceModel(p) {
  const { messages, actors } = specData, STEP = 1.6, focus = p.focus ? actors[p.focus - 1] : null;
  const steps = messages.map((m, i) => ({ t: +(i * STEP).toFixed(1), title: m.from + ' → ' + m.to, note: m.text, from: actors.indexOf(m.from), to: actors.indexOf(m.to), on: !focus || m.from === focus || m.to === focus }));
  const people = actors.map(name => ({ name, sends: messages.filter(m => m.from === name).length, receives: messages.filter(m => m.to === name).length }));
  const one = focus && people[p.focus - 1], n = (v, w) => v + ' ' + w + (v === 1 ? '' : 's'), first = steps[0], last = steps[steps.length - 1];
  const summary = one ? one.name + ' sends ' + n(one.sends, 'message') + ' and receives ' + one.receives + ', out of ' + messages.length + '.'
    : n(messages.length, 'message') + ' between ' + n(actors.length, 'participant') + '. It starts with ' + first.title + ': ' + first.note + '. It ends with ' + last.title + ': ' + last.note + '.';
  return { summary, highlight: focus ? p.focus - 1 : null, participants: people, steps, stepSeconds: STEP, duration: +(messages.length * STEP).toFixed(1), markers: steps.map(s => s.t) };
}
function sequenceCheck(p) {
  const m = model(p), names = m.participants.map(a => a.name), n = specData.messages.length;
  const pass = m.steps.length === n && m.steps.every((s, i) => names[s.from] === specData.messages[i].from && names[s.to] === specData.messages[i].to && s.note === specData.messages[i].text && (!i || s.t > m.steps[i - 1].t))
    && ['sends', 'receives'].every(k => m.participants.reduce((sum, a) => sum + a[k], 0) === n);
  return { pass, detail: 'All ' + n + ' messages play in the order given, each between the two participants it names.' };
}
function architectureModel(p) {
  const { links, layers } = specData, n = (v, w) => v + ' ' + w + (v === 1 ? '' : 's');
  const reach = (name, a, b) => { const seen = new Set(), next = [name]; while (next.length) { const at = next.pop(); for (const l of links) if (l[a] === at && l[b] !== name && !seen.has(l[b])) { seen.add(l[b]); next.push(l[b]); } } return seen.size; };
  const systems = specData.systems.map(s => ({ name: s.name, ...(layers.length ? { layer: layers[s.column] } : {}), column: s.column, connectsTo: links.filter(l => l.from === s.name).length, usedBy: links.filter(l => l.to === s.name).length, reaches: reach(s.name, 'from', 'to'), reachedBy: reach(s.name, 'to', 'from') }));
  const focus = p.focus ? systems[p.focus - 1] : null, connections = links.map(l => ({ from: l.from, to: l.to, label: l.label, on: !focus || l.from === focus.name || l.to === focus.name }));
  const top = systems.slice().sort((a, b) => b.connectsTo + b.usedBy - a.connectsTo - a.usedBy)[0];
  const summary = focus ? focus.name + ' connects to ' + n(focus.connectsTo, 'system') + ' and is used by ' + focus.usedBy + '. Counting every step, it reaches ' + focus.reaches + ' and ' + focus.reachedBy + (focus.reachedBy === 1 ? ' depends' : ' depend') + ' on it.'
    : n(systems.length, 'system') + ' and ' + n(links.length, 'connection') + (layers.length ? ' in ' + n(layers.length, 'layer') : '') + '. ' + top.name + ' has the most connections: ' + (top.connectsTo + top.usedBy) + '.';
  return { summary, systems, connections, columns: Math.max(...systems.map(s => s.column)) + 1, ...(layers.length ? { layers } : {}) };
}
function architectureCheck(p) {
  // the same reach another way: a table of who reaches whom, closed one system at a time
  const m = model(p), at = m.systems.map(s => s.name), n = at.length, to = at.map(() => Array(n).fill(false));
  for (const l of specData.links) to[at.indexOf(l.from)][at.indexOf(l.to)] = true;
  for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (to[i][k] && to[k][j]) to[i][j] = true;
  const pass = new Set(at).size === n && m.connections.length === specData.links.length && m.systems.every((s, i) => s.reaches === to[i].filter((v, j) => v && j !== i).length && s.reachedBy === to.filter((r, j) => r[i] && j !== i).length)
    && m.systems.reduce((v, s) => v + s.connectsTo, 0) === specData.links.length;
  return { pass, detail: 'All ' + specData.links.length + ' connections join two listed systems, and what each one reaches agrees with a second count.' };
}
function timelineModel(p) {
  const { tasks } = specData, MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' '), at = d => new Date(d * 86400000), n = (v, w) => v.toLocaleString('en-US') + ' ' + w + (v === 1 ? '' : 's');
  const first = Math.min(...tasks.map(t => t.start)), last = Math.max(...tasks.map(t => t.end)), span = last - first + 1, years = at(first).getUTCFullYear() !== at(last).getUTCFullYear();
  const say = (d, year) => MONTHS[at(d).getUTCMonth()] + ' ' + at(d).getUTCDate() + (year ? ', ' + at(d).getUTCFullYear() : '');
  const rows = tasks.map(t => ({ name: t.name, starts: say(t.start, true), ends: say(t.end, true), days: t.end - t.start + 1, offset: t.start - first, point: t.point, when: t.end === t.start ? say(t.start, years) : say(t.start, years) + ' to ' + say(t.end, years) }));
  let most = 0, busy = first;
  for (const t of tasks) { const now = tasks.filter(o => o.start <= t.start && o.end >= t.start).length; if (now > most || (now === most && t.start < busy)) { most = now; busy = t.start; } }
  // axis marks at whole days, Mondays, months or years, about eight at most
  const ticks = [], unit = span <= 10 ? 'day' : span <= 70 ? 'week' : span <= 3200 ? 'month' : 'year', every = Math.max(1, Math.ceil(span / ({ day: 1, week: 7, month: 30.44, year: 365.25 })[unit] / 8));
  for (let d = first, k = 0; d <= last; d++) {
    const a = at(d), hit = unit === 'day' ? true : unit === 'week' ? a.getUTCDay() === 1 : a.getUTCDate() === 1 && (unit === 'month' ? a.getUTCMonth() % every === 0 || every > 12 : a.getUTCMonth() === 0);
    if (!hit || ((unit !== 'month' || every > 12) && k++ % every)) continue;
    ticks.push({ offset: d - first, text: unit === 'year' ? String(a.getUTCFullYear()) : unit === 'month' ? MONTHS[a.getUTCMonth()] + (years ? ' ' + a.getUTCFullYear() : '') : say(d) });
  }
  if (!ticks.length) ticks.push({ offset: 0, text: say(first) });
  const focus = p.focus ? tasks[p.focus - 1] : null, beside = focus ? tasks.filter(t => t !== focus && t.start <= focus.end && t.end >= focus.start) : [];
  rows.forEach((r, i) => { r.on = !focus || tasks[i] === focus || beside.includes(tasks[i]); r.picked = tasks[i] === focus; });
  const summary = focus ? focus.name + ': ' + rows[p.focus - 1].when + (focus.point ? '' : ', ' + n(rows[p.focus - 1].days, 'day')) + '. ' + (beside.length ? 'At the same time: ' + beside.slice(0, 4).map(t => t.name).join(', ') + (beside.length > 4 ? ' and ' + (beside.length - 4) + ' more' : '') + '.' : 'Nothing else runs at the same time.')
    : n(tasks.length, 'task') + ' from ' + say(first, true) + ' to ' + say(last, true) + ', ' + n(span, 'day') + '. ' + (most > 1 ? 'Up to ' + most + ' run at once, first on ' + say(busy, years) + '.' : 'No two run at once.');
  return { summary, tasks: rows, days: span, mostAtOnce: most, ticks };
}
function timelineCheck(p) {
  // the busiest moment another way: starts and ends in time order, a start before an end on the same day
  const m = model(p), first = Math.min(...specData.tasks.map(t => t.start)); let now = 0, most = 0;
  for (const [, step] of specData.tasks.flatMap(t => [[t.start, 1], [t.end + 1, -1]]).sort((a, b) => a[0] - b[0] || a[1] - b[1])) { now += step; most = Math.max(most, now); }
  const pass = most === m.mostAtOnce && m.tasks.length === specData.tasks.length && m.tasks.every((t, i) => t.offset + first === specData.tasks[i].start && t.offset + t.days - 1 + first === specData.tasks[i].end && t.offset + t.days <= m.days)
    && Math.max(...m.tasks.map(t => t.offset + t.days)) === m.days;
  return { pass, detail: 'All ' + m.tasks.length + ' bars start and end on the dates given, inside ' + m.days.toLocaleString('en-US') + (m.days === 1 ? ' day.' : ' days.') };
}

// The frame every one of these lessons draws in: a title, the picture (which scrolls inside itself when the data is long) and one line of text.
function frame(draw) {
  let host, plot, caption, observer, pending, params, hint, now = 0;
  const INK = '#1d2433', SOFT = '#5b6475', LINE = '#c3c9d4', BLUE = '#2b59c3', HOT = '#c2410c';
  const add = (parent, tag, attrs, text) => { const n = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in attrs) n.setAttribute(k, attrs[k]); if (text != null) n.textContent = text; parent.append(n); return n; };
  // Text width without asking the browser, a little wide on purpose, so the same data always gives the same layout.
  const width = (s, size) => { let w = 0; for (const c of s) w += c > '\u2e7f' ? 1 : /[MW@%…→]/.test(c) ? 0.92 : /[A-Z0-9]/.test(c) ? 0.68 : /[ iljtfr.,:;|!'()[\]-]/.test(c) ? 0.38 : 0.58; return w * size; };
  const lines = (s, size, room, most = 2) => {
    const out = []; let at = '';
    for (const word of s.split(/\s+/)) {
      if (at && width(at + ' ' + word, size) > room) { out.push(at); at = ''; }
      at = at ? at + ' ' + word : word;
      while (width(at, size) > room && at.length > 1) { let n = at.length - 1; while (n > 1 && width(at.slice(0, n), size) > room) n--; out.push(at.slice(0, n)); at = at.slice(n); }
    }
    if (at) out.push(at);
    if (out.length <= most) return out;
    let end = out[most - 1]; while (end.length > 1 && width(end + '…', size) > room) end = end.slice(0, -1);
    return [...out.slice(0, most - 1), end.trim() + '…'];
  };
  // Lines of text whose block is centred on y. The white edge keeps them readable where they cross a line.
  const text = (parent, rows, x, y, { size = 12, anchor = 'start', fill = INK, weight = 400, edge = true, plate = false } = {}) => {
    if (plate) { const wide = Math.max(...rows.map(r => width(r, size))) * 0.94 + 4; add(parent, 'rect', { x: +(x - wide / 2).toFixed(1), y: +(y - rows.length * size * 0.625 - 1).toFixed(1), width: +wide.toFixed(1), height: rows.length * size * 1.25 + 2, fill: '#ffffff' }); }
    const t = add(parent, 'text', { 'font-size': size, 'text-anchor': anchor, fill, 'font-weight': weight, ...(edge ? { stroke: '#ffffff', 'stroke-width': 4, 'paint-order': 'stroke', 'stroke-linejoin': 'round' } : {}) }), step = size * 1.25;
    rows.forEach((r, i) => add(t, 'tspan', { x, y: +(y + (i - (rows.length - 1) / 2) * step + size * 0.35).toFixed(1) }, r)); return t;
  };
  const head = (parent, x, y, dx, dy, fill) => { const n = Math.hypot(dx, dy) || 1, a = dx / n * 8, b = dy / n * 8; add(parent, 'path', { d: 'M' + x + ' ' + y + 'L' + (x - a - b * 0.5) + ' ' + (y - b + a * 0.5) + 'L' + (x - a + b * 0.5) + ' ' + (y - b - a * 0.5) + 'Z', fill }); };
  const svg = (w, h, sticky) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('width', w); s.setAttribute('height', h); s.setAttribute('viewBox', '0 0 ' + w + ' ' + h); s.setAttribute('font-family', 'system-ui, sans-serif'); s.style.cssText = 'display:block;' + (sticky ? 'position:sticky;top:0;background:#ffffff' : ''); plot.append(s); return s; };
  // Columns of boxes joined by links. A link that skips a column gets a slot in it, so it goes between the boxes and not behind them.
  // Every node has { column, size }, every link { a, b, size } as indexes with a's column first. Adds node.at (centre) and link.path ([{ column, at }]).
  const settle = (nodes, links, length, gap) => {
    const cols = [], near = new Map(), join = (a, b) => { (near.get(a) || near.set(a, []).get(a)).push(b); (near.get(b) || near.set(b, []).get(b)).push(a); };
    nodes.forEach(n => (cols[n.column] ??= []).push(n));
    for (const l of links) {
      let from = nodes[l.a]; l.path = [from];
      for (let c = from.column + 1; c < nodes[l.b].column; c++) { const slot = { column: c, size: l.size }; (cols[c] ??= []).push(slot); join(from, slot); l.path.push(slot); from = slot; }
      join(from, nodes[l.b]); l.path.push(nodes[l.b]);
    }
    const mean = (n, key) => { const a = near.get(n); return a ? a.reduce((v, o) => v + o[key], 0) / a.length : n[key]; };
    cols.forEach(c => c.forEach((n, i) => { n.order = i - (c.length - 1) / 2; }));
    for (let i = 0; i < 12; i++) for (const c of i % 2 ? cols.slice().reverse() : cols) { c.forEach(n => { n.wish = mean(n, 'order'); }); c.sort((x, y) => x.wish - y.wish || x.order - y.order); c.forEach((n, k) => { n.order = k - (c.length - 1) / 2; }); }
    const total = c => c.reduce((v, n) => v + n.size + gap, -gap), all = Math.max(length, ...cols.map(total));
    for (const c of cols) { let y = (all - total(c)) / 2; for (const n of c) { n.at = y + n.size / 2; y += n.size + gap; } }
    for (let i = 0; i < 16; i++) for (const c of i % 2 ? cols.slice().reverse() : cols) {
      c.forEach(n => { n.at += (mean(n, 'at') - n.at) * 0.7; });
      let edge = 0; for (const n of c) { n.at = Math.max(n.at, edge + n.size / 2); edge = n.at + n.size / 2 + gap; }
      edge = all; for (const n of c.slice().reverse()) { n.at = Math.min(n.at, edge - n.size / 2); edge = n.at - n.size / 2 - gap; }
    }
    const ends = cols.flat().flatMap(n => [n.at - n.size / 2, n.at + n.size / 2]), shift = (all - Math.min(...ends) - Math.max(...ends)) / 2; // back to the middle
    cols.flat().forEach(n => { n.at += shift; });
    return all;
  };
  // The narrow counterpart: the same rows as a list, grouped, with a bar where there is an amount.
  const listing = (groups, w) => {
    const rows = []; let y = 6;
    for (const g of groups) {
      if (g.title) { const t = lines(g.title, 13, w - 28, 2); rows.push(s => text(s, t, 14, g.y + t.length * 8, { size: 13, weight: 600, fill: g.on === false ? SOFT : INK, edge: false })); g.y = y; y += t.length * 16 + 4; }
      for (const r of g.rows) {
        const value = r.value ? width(r.value, 13) + 12 : 0, a = lines(r.title, r.note || r.hot ? 13 : 12, w - 42 - value, 3), b = r.note ? lines(r.note, 12, w - 42, 3) : [], hue = r.hot ? HOT : r.on === false ? LINE : BLUE, top = y;
        rows.push(s => {
          add(s, 'rect', { x: 14, y: top + 2, width: 3, height: (a.length + b.length) * 15 + (r.bar ? 8 : 0), rx: 1.5, fill: hue });
          text(s, a, 26, top + 2 + a.length * 7.5, { fill: r.hot ? HOT : r.on === false ? SOFT : INK, weight: r.hot || r.note ? 600 : 400, edge: false });
          if (r.value) text(s, [r.value], w - 14, top + 9.5, { anchor: 'end', weight: 600, fill: r.on === false ? SOFT : INK, edge: false });
          if (b.length) text(s, b, 26, top + 2 + a.length * 15 + b.length * 7.5, { fill: r.on === false ? SOFT : INK, edge: false });
          if (r.bar) add(s, 'rect', { x: 26, y: top + (a.length + b.length) * 15 + 4, width: Math.max(2, r.bar * (w - 40)), height: 6, rx: 2, fill: hue });
        });
        r.y = y; y += (a.length + b.length) * 15 + (r.bar ? 8 : 0) + 9;
      }
      y += 4;
    }
    const s = svg(w, y); rows.forEach(paint => paint(s)); return s;
  };
  const ui = { add, width, lines, text, head, svg, settle, listing, INK, SOFT, LINE, BLUE, HOT, note: t => { hint = ' ' + t; } };
  const timed = model({ focus: 0 });
  function redraw() {
    if (!plot || !plot.clientWidth || !plot.clientHeight) return;
    const m = model(params), top = plot.scrollTop, step = m.steps ? Math.min(m.steps.length - 1, Math.floor(now / m.stepSeconds + 1e-6)) : -1, done = !m.steps || now >= m.duration - 1e-6;
    plot.replaceChildren();
    hint = ''; const shown = draw(ui, m, plot.clientWidth, plot.clientHeight, step, done);
    caption.textContent = done ? m.summary + hint : 'Step ' + (step + 1) + ' of ' + m.steps.length + '. ' + m.steps[step].title + ': ' + m.steps[step].note;
    // Keep the step that plays in view. The same time always scrolls to the same place.
    plot.scrollTop = shown ? Math.max(0, (shown[0] + shown[1]) / 2 - plot.clientHeight / 2) : top;
  }
  const lab = window.lab = {
    mount(root, p) {
      host = root; params = p; now = 0;
      const heading = document.createElement('div'); heading.textContent = specData.title;
      heading.style.cssText = 'box-sizing:border-box;height:46px;overflow:auto;padding:8px 14px;color:' + INK + ';font:600 14px/1.3 system-ui, sans-serif';
      plot = document.createElement('div'); plot.tabIndex = 0; plot.setAttribute('role', 'group'); plot.setAttribute('aria-label', 'Picture');
      plot.style.cssText = 'position:relative;height:calc(100% - 106px);width:100%;min-width:0;overflow:auto;scrollbar-gutter:stable';
      caption = document.createElement('div'); caption.tabIndex = 0;
      caption.style.cssText = 'box-sizing:border-box;height:60px;overflow:auto;padding:7px 14px;color:' + INK + ';font:14px/1.45 system-ui, sans-serif';
      host.replaceChildren(heading, plot, caption); redraw();
      observer = new ResizeObserver(() => { cancelAnimationFrame(pending); pending = requestAnimationFrame(redraw); }); observer.observe(plot);
    },
    update(p) { params = p; redraw(); },
    destroy() { cancelAnimationFrame(pending); observer?.disconnect(); host?.replaceChildren(); plot = host = null; }
  };
  if (timed.steps) Object.defineProperties(lab, { seek: { value: t => { now = t; redraw(); } }, duration: { get: () => timed.duration }, markers: { get: () => timed.markers }, markerLabels: { get: () => timed.markers.map((_, i) => 'Step ' + (i + 1)) } });
}

function drawFlow(ui, m, w, h) {
  const { add, text, lines, BLUE, HOT, LINE, INK, SOFT } = ui, bar = 14, side = Math.max(Math.min(170, w * 0.24), ...m.stages.filter(s => s.column === m.columns - 1).map(s => ui.width(num(s.amount), 12) + 8)), pitch = (w - 24 - side - bar) / (m.columns - 1);
  if (pitch < 120) {
    const most = Math.max(...m.flows.map(l => l.amount));
    ui.listing(m.stages.filter(s => s.sent).sort((a, b) => a.column - b.column).map(s => { const rows = m.flows.filter(l => l.from === s.name); return { title: s.name + ' · ' + num(s.amount), on: rows.some(r => r.on), rows: rows.map(l => ({ title: '→ ' + l.to, value: num(l.amount), bar: l.amount / most, on: l.on })) }; }), w); return;
  }
  const tags = m.stages.map(s => lines(s.name, 12, (s.column === m.columns - 1 ? side : pitch - bar) - 12, 2));
  // room between two stages for a name and its amount, so a name on two lines never reaches the next one
  const index = new Map(m.stages.map((s, i) => [s.name, i])), gap = Math.max(...tags.map(t => t.length)) * 15 + 19, busiest = Math.max(...Array.from({ length: m.columns }, (_, c) => m.stages.filter(s => s.column === c).length + m.flows.filter(l => m.stages[index.get(l.from)].column < c && m.stages[index.get(l.to)].column > c).length));
  const height = Math.max(h, busiest * (gap + 6) + 40) - 36, load = c => m.stages.filter(s => s.column === c).reduce((v, s) => v + s.amount, 0) + m.flows.filter(l => m.stages[index.get(l.from)].column < c && m.stages[index.get(l.to)].column > c).reduce((v, l) => v + l.amount, 0);
  const scale = (height - (busiest - 1) * gap) * 0.92 / Math.max(...Array.from({ length: m.columns }, (_, c) => load(c)));
  const nodes = m.stages.map(s => ({ column: s.column, size: Math.max(2, s.amount * scale) })), links = m.flows.map(l => ({ a: index.get(l.from), b: index.get(l.to), size: Math.max(1, l.amount * scale), on: l.on }));
  const all = ui.settle(nodes, links, height, gap), s = ui.svg(w, all + 36), x = c => 12 + c * pitch;
  // each ribbon leaves and arrives in the order of what is at its other end, so ribbons cross as little as they can
  nodes.forEach((n, i) => {
    let y = n.at - n.size / 2; for (const l of links.filter(l => l.a === i).sort((p, q) => p.path[1].at - q.path[1].at)) { l.y0 = y + l.size / 2; y += l.size; }
    y = n.at - n.size / 2; for (const l of links.filter(l => l.b === i).sort((p, q) => p.path[p.path.length - 2].at - q.path[q.path.length - 2].at)) { l.y1 = y + l.size / 2; y += l.size; }
  });
  const focus = links.some(l => !l.on);
  for (const l of links.slice().sort((a, b) => a.on - b.on)) {
    let d = 'M' + (x(l.path[0].column) + bar) + ' ' + (l.y0 + 16), y = l.y0 + 16;
    l.path.slice(1).forEach((n, k) => { const to = (k === l.path.length - 2 ? l.y1 : n.at) + 16, a = x(n.column - 1) + bar, b = x(n.column), mid = (a + b) / 2; d += 'C' + mid + ' ' + y + ' ' + mid + ' ' + to + ' ' + b + ' ' + to; if (k < l.path.length - 2) d += 'H' + (b + bar); y = to; });
    add(s, 'path', { d, fill: 'none', stroke: focus ? l.on ? HOT : LINE : BLUE, 'stroke-opacity': focus && !l.on ? 0.35 : 0.3, 'stroke-width': +l.size.toFixed(2) });
  }
  m.stages.forEach((g, i) => {
    const n = nodes[i], near = !focus || links.some(l => l.on && (l.a === i || l.b === i)), top = tags[i], at = x(g.column) + bar + 6, y = n.at + 16;
    add(s, 'rect', { x: x(g.column), y: n.at - n.size / 2 + 16, width: bar, height: n.size, rx: Math.min(2, n.size / 2), fill: near ? BLUE : LINE });
    text(s, top, at, y - 7.5, { weight: 600, fill: near ? INK : SOFT }); text(s, [num(g.amount)], at, y + top.length * 7.5, { fill: near ? INK : SOFT });
  });
}
function drawSequence(ui, m, w, h, step, done) {
  const { add, text, lines, head, BLUE, HOT, LINE, INK, SOFT } = ui, n = m.participants.length, gap = (w - 12) / n;
  // Steps still to come are pale, except the highlighted participant's, so the choice shows before anything has played.
  const tone = i => !done && i === step ? { hot: true } : { on: m.steps[i].on && (done || i < step || m.highlight !== null) };
  if (gap < 92) { const rows = m.steps.map((s, i) => ({ title: (i + 1) + '. ' + s.title, note: s.note, ...tone(i) })); ui.listing([{ rows }], w); return done ? null : [rows[step].y, rows[step].y + 40]; }
  const x = i => 6 + gap * (i + 0.5), tags = m.participants.map(a => lines(a.name, 12, gap - 20, 3)), top = Math.max(...tags.map(t => t.length)) * 15 + 14;
  const bar = ui.svg(w, top + 6, true);
  tags.forEach((t, i) => { const lit = !done && (m.steps[step].from === i || m.steps[step].to === i), picked = m.highlight === i; add(bar, 'rect', { x: x(i) - gap / 2 + 4, y: 2, width: gap - 8, height: top, rx: 6, fill: lit ? '#fff4e5' : '#e8eefb', stroke: lit ? HOT : BLUE, 'stroke-width': picked ? 3 : 1 }); text(bar, t, x(i), 2 + top / 2, { anchor: 'middle', weight: 600, edge: false }); });
  const rows = m.steps.map(s => { const own = s.from === s.to, room = own ? Math.min(230, w - 80) : Math.min(w - 16, Math.max(Math.abs(s.to - s.from) * gap - 14, 200)); return lines(s.note, 12, room - 20, 3); });
  const need = rows.reduce((v, r) => v + r.length * 15 + 16, 0), extra = Math.min(20, Math.max(0, (h - top - 20 - need) / rows.length)), s = ui.svg(w, Math.max(need + extra * rows.length + 14, h - top - 8));
  tags.forEach((_, i) => add(s, 'line', { x1: x(i), x2: x(i), y1: 0, y2: need + extra * rows.length + 8, stroke: LINE, 'stroke-dasharray': '3 4' }));
  let y = 0, shown = null;
  m.steps.forEach((g, i) => {
    const t = tone(i), hue = t.hot ? HOT : t.on ? BLUE : LINE, fill = t.hot ? HOT : t.on ? INK : SOFT, tall = rows[i].length * 15 + 16 + extra, line = y + tall - 5, a = x(g.from), b = x(g.to), own = g.from === g.to, wide = Math.max(...rows[i].map((r, k) => ui.width((k ? '' : (i + 1) + '. ') + r, 12)));
    const flip = own && a + 34 + wide > w - 6, said = rows[i].map((r, k) => (k ? '' : (i + 1) + '. ') + r), mid = Math.min(w - 8 - wide / 2, Math.max(8 + wide / 2, (a + b) / 2));
    if (own) { const o = flip ? -1 : 1; add(s, 'path', { d: 'M' + a + ' ' + (line - 14) + 'h' + 24 * o + 'v14H' + (a + 6 * o), fill: 'none', stroke: hue, 'stroke-width': t.hot ? 2.5 : 1.5 }); head(s, a + 1 * o, line, -o, 0, hue); }
    else { const o = Math.sign(b - a); add(s, 'line', { x1: a, x2: b - 7 * o, y1: line, y2: line, stroke: hue, 'stroke-width': t.hot ? 2.5 : 1.5 }); head(s, b, line, o, 0, hue); }
    text(s, said, own ? a + (flip ? -30 : 30) : mid, line - 6 - rows[i].length * 7.5, { anchor: own ? flip ? 'end' : 'start' : 'middle', fill, weight: t.hot ? 600 : 400 });
    if (!done && i === step) shown = [y + top, y + tall + top]; y += tall;
  });
  return shown;
}
function drawArchitecture(ui, m, w, h) {
  const { add, text, lines, head, BLUE, HOT, LINE, INK, SOFT } = ui, index = new Map(m.systems.map((s, i) => [s.name, i])), focus = m.connections.some(l => !l.on), titled = m.layers ? 24 : 0;
  const links = m.connections.map(l => { const f = index.get(l.from), t = index.get(l.to), turn = m.systems[f].column > m.systems[t].column; return { ...l, f, t, a: turn ? t : f, b: turn ? f : t, turn, size: 12, flat: m.systems[f].column === m.systems[t].column }; });
  const across = links.filter(l => !l.flat), flat = links.filter(l => l.flat), gaps = Array.from({ length: m.columns }, () => []);
  // boxes side by side when the columns fit, one under the other when the rows fit, and a list when neither does
  const place = level => {
    const pitch = level ? (w - 16) / m.columns : 0, box = level ? Math.min(150, pitch * 0.56) : 104, room = level ? pitch - box - 8 : 118;
    links.forEach(l => { l.tag = l.label ? lines(l.label, 11, room - 6, 3) : []; l.hold = m.systems[l.a].column; });
    return { pitch, box, room };
  };
  const nodes = m.systems.map(s => ({ column: s.column, size: 0 })), rowsFit = () => {
    const { box } = place(false), used = Array(m.columns).fill(0), said = Array(m.columns).fill(0);
    m.systems.forEach(s => { used[s.column] += box + 12; }); across.forEach(l => { for (let c = m.systems[l.a].column + 1; c < m.systems[l.b].column; c++) used[c] += 24; if (l.tag.length) said[l.hold] += Math.max(...l.tag.map(t => ui.width(t, 11))) + 8; });
    return !flat.length && Math.max(...used, ...said) <= w - 12;
  };
  const level = m.columns * 158 <= w; // columns across the page
  if (!level && !rowsFit()) {
    const by = m.systems.slice().sort((a, b) => a.column - b.column), name = s => (s.layer ? s.name + ' · ' + s.layer : s.name);
    ui.listing(by.map(s => { const out = links.filter(l => l.from === s.name); return { title: name(s), on: !focus || links.some(l => l.on && (l.from === s.name || l.to === s.name)), rows: out.map(l => ({ title: '→ ' + l.to + (l.label ? ': ' + l.label : ''), on: l.on })) }; }), w); return;
  }
  const { pitch, box, room } = place(level), tall = level ? 0 : Math.max(...across.map(l => l.tag.length), 0) * 14 + 44;
  const tags = m.systems.map(s => lines(s.name, 12, box - 12, 3)), high = Math.max(...tags.map(t => t.length)) * 15 + 16, step = level ? pitch : Math.max(high + tall, Math.min(high + 120, (h - 16 - high) / Math.max(1, m.columns - 1)));
  nodes.forEach(n => { n.size = level ? high : box; });
  links.forEach(l => { if (l.tag.length) gaps[l.hold].push(l); });
  const need = level ? Math.max(0, ...gaps.map(g => g.reduce((v, l) => v + l.tag.length * 14 + 6, 0))) : 0, inner = level ? Math.max(h - titled - 16, need) : w - 12, most = Math.max(...m.systems.map(s => m.systems.filter(t => t.column === s.column).length)), size = ui.settle(nodes, across, inner, level ? Math.max(30, Math.min(64, need / most)) : 12), quiet = need > size * (gaps.some(g => g.length > 8) ? 0.45 : 0.75); // too many labels for the picture: only the highlighted ones
  const s = level ? ui.svg(w, size + titled + 14) : ui.svg(w, (m.columns - 1) * step + high + 16), start = level ? 8 + (flat.some(l => m.systems[l.f].column === m.columns - 1) ? 0 : (pitch - box) / 2) : 8, off = level ? titled + 6 : 6;
  const main = c => start + c * step, depth = level ? box : high, P = (a, b) => level ? a + ' ' + b : b + ' ' + a; // main axis, then cross axis
  if (m.layers) m.layers.forEach((t, c) => level && text(s, lines(t, 12, pitch - 10, 1), main(c) + box / 2, 12, { anchor: 'middle', weight: 600, fill: SOFT, edge: false }));
  // every line gets its own place on the side of a box, in the order of what is at its other end
  nodes.forEach((n, i) => { for (const [end, key, other] of [['a', 'from0', l => l.path[1].at], ['b', 'to0', l => l.path[l.path.length - 2].at]]) { const g = across.filter(l => l[end] === i).sort((p, q) => other(p) - other(q)); g.forEach((l, k) => { l[key] = n.at + off + ((k + 1) / (g.length + 1) - 0.5) * n.size * 0.84; }); } });
  const hue = l => focus ? l.on ? HOT : LINE : BLUE;
  for (const l of across.slice().sort((a, b) => a.on - b.on)) {
    let at = l.from0, d = 'M' + P(main(l.path[0].column) + depth, at); l.bend = [];
    l.path.slice(1).forEach((n, k) => { const last = k === l.path.length - 2, to = last ? l.to0 : n.at + off, a = main(n.column - 1) + depth, b = main(n.column), mid = (a + b) / 2; d += 'C' + P(mid, at) + ' ' + P(mid, to) + ' ' + P(b, to); if (!k) l.mid = (at + to) / 2; if (!last) d += 'L' + P(b + depth, to); at = to; });
    add(s, 'path', { d, fill: 'none', stroke: hue(l), 'stroke-width': l.on && focus ? 2.25 : 1.5 });
    const end = l.turn ? [main(l.path[0].column) + depth, l.from0, -1] : [main(l.path[l.path.length - 1].column), l.to0, 1];
    head(s, level ? end[0] : end[1], level ? end[1] : end[0], level ? end[2] : 0, level ? 0 : end[2], hue(l));
  }
  for (const l of flat) {
    const a = nodes[l.f].at + off, b = nodes[l.t].at + off, x = main(m.systems[l.f].column) + box, out = (pitch - box) / 2; l.mid = (a + b) / 2; // inside one layer: round the side of the boxes
    add(s, 'path', { d: 'M' + x + ' ' + a + 'C' + (x + out) + ' ' + a + ' ' + (x + out) + ' ' + b + ' ' + x + ' ' + b, fill: 'none', stroke: hue(l), 'stroke-width': l.on && focus ? 2.25 : 1.5 }); head(s, x, b, -1, 0, hue(l));
  }
  m.systems.forEach((g, i) => {
    const lit = !focus || links.some(l => l.on && (l.f === i || l.t === i)), cx = level ? main(g.column) + box / 2 : nodes[i].at + off, cy = level ? nodes[i].at + off : main(g.column) + high / 2;
    add(s, 'rect', { x: cx - box / 2, y: cy - high / 2, width: box, height: high, rx: 7, fill: lit ? '#e8eefb' : '#ffffff', stroke: lit ? BLUE : LINE, 'stroke-width': 1.5 }); text(s, tags[i], cx, cy, { anchor: 'middle', weight: 600, fill: lit ? INK : SOFT, edge: false });
  });
  // labels sit on their lines, then move apart along the gap until none overlap
  gaps.forEach((g, c) => {
    const tallOf = l => level ? l.tag.length * 14 + 4 : Math.max(...l.tag.map(t => ui.width(t, 11))) + 8, end = level ? size + titled + 10 : w - 4; let edge = level ? titled : 4;
    if (quiet) g = g.filter(l => focus && l.on);
    g.sort((a, b) => a.mid - b.mid); for (const l of g) { l.at = Math.max(l.mid, edge + tallOf(l) / 2); edge = l.at + tallOf(l) / 2; }
    edge = end; for (const l of g.slice().reverse()) { l.at = Math.min(l.at, edge - tallOf(l) / 2); edge = l.at - tallOf(l) / 2; }
    for (const l of g) { const mid = main(c) + depth + (l.flat ? 0.375 : 0.5) * (step - depth); text(s, l.tag, level ? mid : l.at, level ? l.at : mid, { size: 11, anchor: 'middle', fill: l.on ? focus ? HOT : INK : SOFT, edge: false, plate: true }); }
  });
  if (quiet && !focus) ui.note('Highlight a system to read what its connections say.');
}
function drawTimeline(ui, m, w, h) {
  const { add, text, lines, BLUE, HOT, LINE, INK, SOFT } = ui, wide = w >= 560, left = wide ? Math.min(220, w * 0.3) : 12, right = wide ? 14 : 12, room = w - left - right, x = d => left + d / m.days * room;
  const tags = m.tasks.map(t => lines(t.name, 12, wide ? left - 20 : w - 24, 2)), low = tags.map(t => wide ? Math.max(26, t.length * 15 + 8) : t.length * 15 + 38), need = low.reduce((a, b) => a + b, 0), extra = Math.min(18, Math.max(0, (h - 34 - need) / low.length)), end = need + extra * low.length;
  const bar = ui.svg(w, 26, true), s = ui.svg(w, Math.max(end + 6, h - 28)); let free = -1;
  m.ticks.forEach(t => {
    const at = x(t.offset), half = ui.width(t.text, 11) / 2; add(s, 'line', { x1: at, x2: at, y1: 0, y2: end, stroke: '#dbe0e8' });
    const mid = Math.min(w - 4 - half, Math.max(4 + half, at)); if (mid - half < free) return; free = mid + half + 8; text(bar, [t.text], mid, 13, { size: 11, anchor: 'middle', fill: SOFT, edge: false });
  });
  let y = 0;
  m.tasks.forEach((t, i) => {
    const tall = low[i] + extra, a = x(t.offset), len = Math.max(3, x(t.offset + t.days) - a), hue = t.picked ? HOT : t.on ? BLUE : LINE, ink = t.on ? INK : SOFT, mid = wide ? y + tall / 2 : y + tags[i].length * 15 + 12;
    if (i) add(s, 'line', { x1: 0, x2: w, y1: y, y2: y, stroke: '#eef1f5' });
    text(s, tags[i], wide ? 12 : 12, wide ? mid : y + 4 + tags[i].length * 7.5, { weight: 600, fill: t.picked ? HOT : ink });
    if (t.point) add(s, 'path', { d: 'M' + (a + 7) + ' ' + (mid - 7) + 'l7 7l-7 7l-7 -7Z', fill: hue }); else add(s, 'rect', { x: a, y: mid - 7, width: len, height: 14, rx: Math.min(3, len / 2), fill: hue });
    // the dates go beside the bar where there is room, and otherwise on it or under it
    const said = t.when, size = ui.width(said, 11), stop = a + (t.point ? 14 : len);
    if (!wide) text(s, [said], Math.min(Math.max(a, 12), w - 12 - size), mid + 16, { size: 11, fill: ink });
    else if (stop + 8 + size < w - 4) text(s, [said], stop + 6, mid, { size: 11, fill: ink });
    else if (a - 8 - size > left) text(s, [said], a - 6, mid, { size: 11, anchor: 'end', fill: ink });
    else text(s, [said], a + len / 2, mid, { size: 11, anchor: 'middle', fill: t.on ? '#ffffff' : INK, edge: false });
    y += tall;
  });
}

// The four diagrams, and the pictures of a table of names and numbers (pictures.mjs). KINDS stays the list Claude may fill.
const BUILDERS = {
  ...PICTURES,
  flow: { validate: validateFlow, model: flowModel, check: flowCheck, draw: drawFlow, focus: ['Highlight stage', d => d.stages], units: d => [d.measure],
    objective: d => 'See how ' + d.measure + ' moves from stage to stage, and where it ends.', assumptions: ['The width of a band is its amount.', 'Amounts are drawn as given. Where a stage receives and sends different amounts, the text says so.'],
    prompts: ['Which end receives the most?', 'Where does the largest amount leave the main path?'], expect: d => 'm.flows.length === ' + d.links.length + ' && m.started > 0', explanation: 'A band per row of your table, as wide as its amount.' },
  sequence: { validate: validateSequence, model: sequenceModel, check: sequenceCheck, draw: drawSequence, focus: ['Highlight', d => d.actors.map(name => ({ name }))], units: () => ['steps'],
    objective: d => 'Follow ' + d.messages.length + ' messages between ' + d.actors.length + ' participants, in order.', assumptions: ['Messages play in table order, one at a time. The time between them is not real time.'],
    prompts: ['Who sends the last message?', 'Which participant could you not remove, and why?'], expect: d => 'm.steps.length === ' + d.messages.length, explanation: 'A lane per participant and a numbered arrow per row of your table.' },
  architecture: { validate: validateArchitecture, model: architectureModel, check: architectureCheck, draw: drawArchitecture, focus: ['Highlight system', d => d.systems], units: () => ['connections'],
    objective: () => 'See which systems connect, and what depends on each one.', assumptions: ['An arrow points from the first system in a row to the second.', 'Without layers in the table, a system stands one column after the furthest system that connects to it.'],
    prompts: ['Which system would affect the most others if it stopped?', 'Which connection would you review first, and why?'], expect: d => 'm.connections.length === ' + d.links.length, explanation: 'A box per system and an arrow per row of your table.' },
  timeline: { validate: validateTimeline, model: timelineModel, check: timelineCheck, draw: drawTimeline, focus: ['Highlight task', d => d.tasks], units: () => ['days'],
    objective: d => 'See when ' + d.tasks.length + ' tasks run and which ones overlap.', assumptions: ['Both the first and the last day count.', 'Tasks are in table order.'],
    prompts: ['When are the most tasks running at once?', 'Which task would move the end date if it slipped?'], expect: d => 'm.tasks.length === ' + d.tasks.length, explanation: 'A bar per row of your table, on one time axis. A task with one date is a diamond.' }
};

// One input with a `kind` becomes a lesson. An input without one is a chart (declarative.mjs).
export function dataLesson(input) {
  if (!input || typeof input !== 'object' || input.kind === undefined) return chartLesson(input);
  const b = Object.hasOwn(BUILDERS, input.kind) && BUILDERS[input.kind];
  if (!b) throw Error('Use one of these kinds: ' + Object.keys(BUILDERS).join(', '));
  const data = b.validate(input), objective = b.objective(data), [what, of] = b.focus, choices = ['None', ...of(data).map(x => x.name)];
  const spec = { title: data.title, objective, view: '2D',
    recommended: { library: 'svg', why: 'Plain shapes and text, with no library to load.' }, alternative: { library: 'd3', why: 'The same form with a drawing library.' },
    params: [{ id: 'focus', label: what, min: 0, max: choices.length - 1, step: 1, value: 0, unit: '', labels: choices }],
    assumptions: b.assumptions, units: b.units(data), learnerPrompts: { predict: b.prompts[0], explain: b.prompts[1] },
    ...(input.kind === 'sequence' ? { ui: { stepChips: data.messages.length <= 12 } } : {}),
    modelCode: 'const specData = ' + JSON.stringify(data) + ';\n' + SHARED + '\n' + b.model.toString().replace(/^function \w+/, 'function model'),
    checkCode: b.check.toString().replace(/^function \w+/, 'function check'), expectAtDefaults: b.expect(data) };
  const versions = [{ id: 'A', lib: 'svg', composition: { primary: 'svg', id: 'svg' }, form: b.form || KINDS[input.kind], explanation: b.explanation, caveats: ['One version: these forms are drawn in plain SVG only.'],
    code: '(' + frame.toString() + ')(' + b.draw.toString() + ');' }];
  return { visualizationLab: 1, lesson: { goal: objective, theme: 'studio', view: '2D', libChoice: 'svg', chat: [], spec, versions } };
}
