// The Studio's page: four steps drawn from one job the server holds. It never sees code or prompts; it asks, and shows.
import { parseTable, columnsOf } from './table.mjs';
import { viewsFrom } from './views.mjs';
import { unitWord, unitSuffix } from './numbers.mjs';
const boot = JSON.parse(document.body.dataset.boot), $ = id => document.getElementById(id), main = $('main');
const h = (tag, props = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) if (v !== undefined && v !== null && v !== false) { if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k in e && !k.includes('-') && typeof v !== 'string') e[k] = v; else e.setAttribute(k === 'cls' ? 'class' : k, v === true ? '' : v); }
  e.append(...kids.flat().filter(k => k !== null && k !== undefined && k !== false && k !== '')); return e;
};
const btn = (text, onclick, props = {}) => h('button', { type: 'button', onclick, ...props }, text);
const STARTS = [
  { name: 'CRM migration', line: 'Trace 2 million records', purpose: 'volume', audience: 'Architects', goal: 'Explain how 2 million provider records move into our new CRM. Show how we handle duplicates and rejected records, and account for every input.', table: 'Outcome\tRecords\nLoaded into CRM\t1,846,000\nDuplicates removed\t116,000\nSent for review\t38,000' },
  { name: 'Support queue', line: 'Track 1,200 requests', purpose: 'trend', audience: 'Operations', goal: 'Show how 1,200 support requests in a week end up: solved at first contact, escalated or still open, and which group needs attention.', table: 'Outcome\tRequests\nSolved at first contact\t780\nEscalated\t290\nStill open\t130' },
  { name: 'AI retrieval', line: 'Explain 1,000 searches', purpose: 'process', audience: 'General audience', goal: 'Explain how an AI assistant searches our documents before it answers, and what happens in the searches where nothing useful is found.', table: 'Result\tSearches\nAnswered from a document\t820\nAnswered without a source\t110\nNo useful match\t70' }
];
const store = { get(k) { try { return JSON.parse(sessionStorage.getItem('studio:' + k)); } catch { return null; } }, set(k, v) { try { sessionStorage.setItem('studio:' + k, JSON.stringify(v)); } catch {} } };
const form = store.get('form') || { ...STARTS[0], start: 0, mode: boot.claude.ready ? 'claude' : 'direct', place: boot.PLACES[0], style: boot.STYLES[0], offline: true, accessible: true, alternatives: 3 };
form.numbers ||= 'auto'; form.columns ||= {}; form.examples ||= false;
let job = null, step = 'describe', chosen = null, pins = [], timer = null, drawn = '';

async function api(path, data) {
  const r = await fetch('/api/jobs' + path, { method: data ? 'POST' : 'GET', headers: { 'x-studio-token': boot.token, ...(data ? { 'content-type': 'application/json' } : {}) }, body: data && JSON.stringify(data) });
  const out = await r.json(); if (!r.ok) throw Error(out.error); return out;
}
const say = text => { $('live').textContent = text; };
// What went wrong last time leaves the page as soon as something else is tried, so it is never read as the result of the new try.
let wrong; const attempt = async (work, box) => { wrong?.remove(); try { await work(); } catch (e) { const n = wrong = h('p', { cls: 'note bad', role: 'alert' }, e.message); (box || main).querySelector('[role=alert]')?.remove(); (box || main).prepend(n); n.scrollIntoView({ block: 'nearest' }); } };
const go = (to, version) => { location.hash = to + (job && to !== 'describe' ? '/' + job.id + (version || chosen ? '/' + (version || chosen) : '') : ''); };
const working = c => !['ready', 'failed'].includes(c.status);
const rev = c => c.revisions.find(r => r.n === c.current);
const cand = () => job?.candidates.find(c => c.id === chosen);
const passed = r => r.checks.filter(k => k.pass).length + ' of ' + r.checks.filter(k => k.pass !== null).length + ' checks';
const help = text => btn('?', () => show('Help', h('p', {}, text)), { 'aria-label': 'Help', style: 'min-height:28px;min-width:28px;padding:0;border-radius:50%' });
function show(title, ...body) { $('dialogTitle').textContent = title; $('dialogBody').replaceChildren(...body); $('dialog').showModal(); }
$('closeDialog').onclick = () => $('dialog').close();
$('dialog').addEventListener('close', () => $('dialogBody').replaceChildren());
$('guide').onclick = () => show('Quick guide', h('ol', {}, ...['Describe what you want to explain. Paste numbers if you have them.', 'Compare the versions. Each was built and opened in a browser that checks it.', 'Inspect one: use its controls, read the checks and, in Claude mode, the review.', 'Refine it, then save it as an interactive page or an image.'].map(t => h('li', {}, t))),
  h('p', {}, h('b', {}, 'Claude mode '), 'sends your brief, settings and numbers to Claude, using ' + (boot.claude.ready ? boot.claude.label : 'your own sign-in or key') + '.'), h('p', {}, h('b', {}, 'Direct mode '), 'uses no model. It draws your table in the forms its columns support: bars, a waterfall, shares, a Pareto chart, key numbers, a flow and more. Every number comes from your table. Without a table it shows verified examples, with their own numbers.'));

const fmt = n => n.toLocaleString('en-US', { maximumFractionDigits: 10 }), sum = n => fmt(+n.toPrecision(12));
const NUMBERS = [['auto', 'Detect automatically'], ['point', 'Decimal point: 1,234.5'], ['comma', 'Decimal comma: 1.234,5']];
const DRAWS = { flow: ['Flow', 'amounts'], sequence: ['Sequence', 'messages'], architecture: ['Architecture diagram', 'rows'], timeline: ['Timeline', 'tasks'] };
// The table as the server will read it, with what was chosen under Columns, or why it cannot be read and what would settle it.
const readTable = () => { try { return { t: parseTable(form.table, form.purpose, form.numbers, form.columns) }; } catch (e) { return { t: null, problem: e.message, choices: e.choose || [] }; } };
// The pictures Direct mode will build from it, in order, and why others are not offered.
const picturesOf = t => { const { views, left } = viewsFrom(t, 'Your data', form.purpose, form.goal); return { build: views.slice(0, form.alternatives), more: views.slice(form.alternatives), left }; };
// `choose` is told which choice was pressed when the table leaves something open: a number format, or what to do with rows that have the same name.
function dataPanel({ t, problem = '', choices = [] }, choose) {
  const box = h('section', { cls: 'dark', 'aria-label': 'Shared data' }, h('div', { cls: 'eyebrow' }, 'Shared data')), direct = form.mode === 'direct';
  if (!t) { box.append(h('h2', {}, problem ? 'Table not readable yet' : 'No table'), h('p', { cls: 'soft' }, problem || (direct ? 'Every version will be a verified example with its own numbers.' : 'Claude drafts sample numbers and marks them as illustrative.')), ...(choices.length ? [h('div', { cls: 'row', role: 'group', 'aria-label': choices[0].same ? 'Rows with the same name' : 'Number format' }, ...choices.map(c => btn(c.label, () => choose(c))))] : [])); return box; }
  const said = t.notes.map(n => h('p', { cls: 'soft' }, n)), unit = (y, u = t.unit) => (unitSuffix(u, y) ? ', ' + unitWord(u) : ''), head = list => h('thead', {}, h('tr', {}, ...list.map(x => h('th', { scope: 'col' }, x))));
  if (t.kind) box.append(h('h2', {}, DRAWS[t.kind][0] + ': ' + t.rows.length + ' ' + DRAWS[t.kind][1]), h('table', { cls: 'words' }, head(t.columns.map((x, i) => x + (t.kind === 'flow' && i === 2 ? unit(x) : ''))), h('tbody', {}, ...t.cells.map(row => h('tr', {}, ...row.map(cell => h('td', {}, typeof cell === 'number' ? fmt(cell) : cell)))))), ...said);
  else {
    // A share is only shown where the rows are parts of one total: percentages, averages and values below zero often are not.
    const more = t.more || [], share = t.adds && t.unit !== '%' && t.total > 0 && !t.whole && !more.length && t.rows.every(r => r.value >= 0), row = (cls, name, cells) => h('tr', { cls }, h('th', { scope: 'row' }, name), ...cells);
    box.append(h('h2', {}, t.adds && t.unit !== '%' ? sum(t.total) + ' ' + t.y.toLowerCase() + unit(t.y) : t.y + unit(t.y)), h('table', {}, head([t.x, ...(share ? ['Share'] : []), t.y, ...more.map(c => c.y + unit(c.y, c.unit))]),
      h('tbody', {}, ...t.rows.map(({ name, value, more: others = [] }) => row(undefined, name, [share && h('td', { cls: 'soft' }, (value / t.total * 100).toFixed(1) + '%'), h('td', {}, fmt(value)), ...others.map(v => h('td', {}, fmt(v)))].filter(Boolean))),
        t.whole && row('soft', t.whole.name + ' (in your table)', [h('td', {}, fmt(t.whole.value)), ...(t.whole.more || []).map(v => h('td', {}, fmt(v)))]))), ...said);
  }
  if (direct) {
    const { build, more, left } = picturesOf(t), short = form.alternatives - build.length;
    box.append(h('h3', { style: 'font-size:14px;margin:14px 0 4px' }, 'Pictures from this table'), h('ol', { id: 'pictures', style: 'margin:0;padding-left:20px;font-size:13px' }, ...build.map(v => h('li', { cls: 'cap' }, v.form))),
      ...[more.length && 'It can also be drawn as: ' + more.map(v => v.form).join(', ') + '. Raise Alternatives to get more.', short > 0 && ['This table gives ' + build.length + ' of the ' + form.alternatives + ' you asked for.', ...left, form.examples && 'Verified examples fill the rest.'].filter(Boolean).join(' ')].filter(Boolean).map(x => h('p', { cls: 'soft' }, x)));
  }
  return box;
}

// The choices under Columns. They follow the table: one that names a column the table no longer has is not used.
function picker(box, t, pick) {
  const cols = columnsOf(form.table, form.purpose, form.columns), c = form.columns, had = box.contains(document.activeElement) && document.activeElement.id; if (!cols) return box.replaceChildren();
  const chart = cols.kind === 'chart', used = t?.used?.more || (c.more || []).filter(k => cols.numbers.includes(k) && k !== cols.measure), others = cols.numbers.filter(k => k !== cols.measure);
  const set = change => pick(Object.fromEntries(Object.entries({ ...c, ...change }).filter(([, v]) => v !== undefined)));
  const list = (id, label, options, value, change) => h('div', { cls: 'field' }, h('label', { for: id }, label), h('select', { id, onchange: e => change(e.target.value) }, ...options.map(([v, text]) => h('option', { value: v, selected: v === value }, text))));
  const tick = (id, label, checked, change, disabled) => h('label', { cls: 'check' }, h('input', { type: 'checkbox', id, checked, disabled, onchange: e => change(e.target.checked) }), label), same = k => [k, k];
  box.replaceChildren(h('div', { cls: 'row' }, h('span', { cls: 'label', id: 'columnsLabel' }, 'Columns'), help('Which columns the pictures use. Names is what each row is called, Numbers is what is drawn. More columns are drawn side by side, or stacked when they are parts of one total. A choice stays until you paste or open another table.')),
    h('div', { cls: 'grid', role: 'group', 'aria-labelledby': 'columnsLabel' }, chart && list('names', 'Names', cols.names.map(same), cols.name, v => set({ name: v, same: undefined })),
      list('measure', 'Numbers', cols.numbers.map(same), cols.measure, v => set({ measure: v, more: used.filter(k => k !== v), same: undefined, adds: undefined, parts: undefined })),
      chart && cols.repeats && list('same', 'Rows with the same name', [['', 'Choose'], ['sum', 'Add them up'], ['average', 'Average them']], c.same || '', v => set({ same: v || undefined, adds: undefined })),
      chart && others.length > 0 && h('div', { cls: 'field' }, h('span', { cls: 'label', id: 'moreLabel' }, 'Also draw'), h('div', { cls: 'row', role: 'group', 'aria-labelledby': 'moreLabel' }, ...others.map((k, i) => tick('more-' + i, k, used.includes(k), on => set({ more: others.filter(x => (x === k ? on : used.includes(x))), parts: undefined }), !used.includes(k) && used.length >= 3))))),
    chart && t && !t.kind && h('div', { cls: 'row' }, tick('adds', 'The rows add up to one total', t.adds, on => set({ adds: on }), t.averaged), t.canStack && tick('parts', 'The columns are parts of one total', !!t.parts, on => set({ parts: on }))) || '');
  if (had) $(had)?.focus();
}

function describe() {
  const claude = form.mode === 'claude', keep = (k, v) => { form[k] = v; store.set('form', form); };
  const select = (id, label, list, tip) => h('div', { cls: 'field' }, h('div', { cls: 'row' }, h('label', { for: id }, label), tip && help(tip)), h('select', { id, onchange: e => { keep(id, e.target.value); refresh(); } }, ...list.map(([v, t]) => h('option', { value: v, selected: form[id] === v }, t))));
  const side = h('div', { cls: 'side' }), columns = h('div', { cls: 'field', id: 'columns' }), format = v => { keep('numbers', v); if ($('numbers')) $('numbers').value = v; }, fresh = () => { format('auto'); keep('columns', {}); };
  const refresh = () => { const read = readTable(); picker(columns, read.t, next => { keep('columns', next); refresh(); }); start.textContent = label(read.t); side.replaceChildren(dataPanel(read, c => {
    if (c.same) { keep('columns', { ...form.columns, same: c.same }); refresh(); $('same')?.focus(); say('Rows with the same name: ' + c.label + '.'); } else { format(c.numbers); refresh(); $('numbers').focus(); say('Number format changed.'); }
  }), h('section', { cls: 'card' }, h('div', { cls: 'row' }, h('span', { cls: 'pill' + (claude ? '' : ' green') }, claude ? 'Sent to Claude' : 'On this computer'), h('h2', { style: 'font-size:14px' }, 'What leaves this computer')),
    h('p', { cls: 'soft' }, claude ? 'Your brief, the settings and these numbers, when you press Generate. For the review, pictures of the finished versions.' : 'Nothing. The planner, the builder and the checks all run here.'))); };
  const count = h('output', { for: 'alternatives', cls: 'score' }, String(form.alternatives)), label = t => { const n = !claude && t && !form.examples ? picturesOf(t).build.length : form.alternatives; return (claude ? 'Generate ' : 'Build ') + n + (n === 1 ? ' visual' : ' visuals'); };
  const start = btn('', () => attempt(async () => { start.disabled = true; try { job = await api('', form); chosen = null; pins = []; go('compare'); } finally { start.disabled = false; } }), { cls: 'go big', id: 'go' });
  const mode = (m, t) => btn(t, () => { if (form.mode !== m) { keep('mode', m); draw(); $('mode-' + m)?.focus(); } }, { id: 'mode-' + m, 'aria-pressed': String(form.mode === m), disabled: m === 'claude' && !boot.claude.ready });
  main.replaceChildren(h('div', { cls: 'top' }, h('div', {}, h('h1', {}, 'What do you want to explain?'), h('p', {}, 'Choose a starting point, then change the brief and the numbers.')),
    h('div', { cls: 'field' }, h('span', { cls: 'label', id: 'modeLabel' }, 'Mode'), h('div', { cls: 'modes', role: 'group', 'aria-labelledby': 'modeLabel' }, mode('claude', 'Claude'), mode('direct', 'Direct')),
      h('span', { cls: 'soft small', style: 'max-width:330px' }, !boot.claude.ready ? boot.claude.label : claude ? 'Claude plans, builds and reviews, using ' + boot.claude.label + '.' : 'The Lab’s own tools, with no model.'))),
  h('div', { cls: 'starts', role: 'group', 'aria-label': 'Starting points' }, ...STARTS.map((s, i) => btn([$('art-' + i).content.cloneNode(true), h('span', {}, s.name, h('small', {}, s.line))], () => { Object.assign(form, s, { start: i, numbers: 'auto', columns: {} }); store.set('form', form); draw(); main.querySelectorAll('.starts button')[i].focus(); }, { 'aria-pressed': String(form.start === i) }))),
  h('div', { cls: 'split' }, h('section', { cls: 'card main', 'aria-label': 'Brief' },
    h('div', { cls: 'field' }, h('label', { for: 'goal' }, 'Your brief'), h('textarea', { id: 'goal', rows: '4', maxlength: '600', oninput: e => { keep('goal', e.target.value); refresh(); } }, form.goal),
      h('span', { cls: 'soft small' }, claude ? 'Claude reads this and drafts the model every version shares.' : 'Matched by keywords. If it names no kind of visual, Goal decides.')),
    h('div', { cls: 'grid' }, select('audience', 'Audience', boot.AUDIENCES.map(x => [x, x])), select('purpose', 'Goal', Object.entries(boot.PURPOSES), 'What the visual has to do. In Direct mode this picks the kind of visual when the brief does not.'), select('place', 'Where will you use it?', boot.PLACES.map(x => [x, x])), select('style', 'Visual style', boot.STYLES.map(x => [x, x])),
      h('div', { cls: 'field' }, h('div', { cls: 'row' }, h('span', { cls: 'label' }, 'Constraints')), h('div', { cls: 'row' }, ...[['offline', 'Works offline'], ['accessible', 'Accessible']].map(([k, t]) => h('label', { cls: 'check' }, h('input', { type: 'checkbox', checked: form[k], onchange: e => keep(k, e.target.checked) }), t))))),
    h('div', { cls: 'field' }, h('div', { cls: 'row between' }, h('div', { cls: 'row' }, h('label', { for: 'table' }, 'Your numbers'), help('A heading row, then 2 to 32 rows, separated by tabs or commas. Copying cells from a spreadsheet works. The headings decide the picture. Names and numbers: charts. From, To, Amount: a flow. From, To, Message: a sequence. From, To, and a Label or Layer if you have them: an architecture diagram. Task, Start, End: a timeline.')), h('label', { cls: 'btn' }, 'Open a CSV', h('input', { type: 'file', accept: '.csv,.tsv,.txt', cls: 'sr', onchange: e => attempt(async () => {
      const f = e.target.files[0]; if (!f) return; e.target.value = '';
      if (f.size >= 100000) throw Error(f.name + ' is too large to open here. A table has 2 to 32 rows: save only those rows as a CSV, or copy and paste them.');
      keep('table', await f.text()); fresh(); draw(); }) }))),
      h('textarea', { id: 'table', rows: '5', spellcheck: 'false', onpaste: e => { const t = e.target; if (t.selectionEnd - t.selectionStart >= t.value.length) fresh(); }, oninput: e => { keep('table', e.target.value); refresh(); } }, form.table), select('numbers', 'Number format', NUMBERS, 'How the table writes a decimal. The Studio works it out from the table, and asks when a number such as 1,5 or 1.234 could be read in two ways.'), columns, h('span', { cls: 'soft small' }, claude ? 'Optional. Leave it empty and Claude drafts sample numbers.' : 'Optional. Names and numbers, From and To, or tasks with dates. Without a table, every version is a verified example.')),
    h('div', { cls: 'row' }, h('div', { cls: 'field', style: 'flex:1 1 240px' }, h('div', { cls: 'row between' }, h('label', { for: 'alternatives' }, 'Alternatives'), count), h('input', { id: 'alternatives', type: 'range', min: '1', max: '5', step: '1', value: String(form.alternatives), oninput: e => { keep('alternatives', Number(e.target.value)); count.textContent = e.target.value; refresh(); } })), start),
    !claude && h('label', { cls: 'check' }, h('input', { type: 'checkbox', id: 'examples', checked: form.examples, onchange: e => { keep('examples', e.target.checked); refresh(); } }), 'Add verified examples, with their own numbers, when my table gives fewer') || '',
    h('p', { cls: 'note' }, h('b', {}, 'What happens next. '), claude ? 'Claude drafts one shared model and writes each version. A browser checks them. If two or more pass, a second Claude call scores them.' : 'Your table is drawn in the forms it supports, and a browser checks every version. Without a table, the planner picks verified examples. There are no scores: you pick.')), side));
  refresh();
}

function heading(title, sub, ...actions) { return h('div', { cls: 'top' }, h('div', {}, h('h1', {}, title), h('p', {}, sub)), h('div', { cls: 'row' }, ...actions)); }
const banner = () => [job.error && h('p', { cls: 'note bad', role: 'alert' }, job.error), job.notice && h('p', { cls: 'note' }, job.notice)].filter(Boolean);
const frame = (c, r) => h('iframe', { src: '/preview/' + job.id + '/' + c.id + '/' + r.n, sandbox: 'allow-scripts', title: c.id + ' · ' + c.form });
const STAGES = { queued: 'Waiting', writing: 'Claude is writing it', building: 'Building', checking: 'Checking in a browser' };

const stopButton = () => btn('Stop', () => attempt(async () => { job = await api('/' + job.id + '/stop', {}); draw(); poll(); }), { id: 'stop' });

function compareStep() {
  const { request: q } = job, direct = q.mode === 'direct', built = job.candidates.filter(c => c.source === 'table').length;
  const pin = c => btn(pins.includes(c.id) ? 'Pinned' : 'Pin', () => { pins = pins.includes(c.id) ? pins.filter(x => x !== c.id) : [...pins, c.id].slice(-2); draw(); $('pin-' + c.id)?.focus(); }, { id: 'pin-' + c.id, 'aria-pressed': String(pins.includes(c.id)), 'aria-label': (pins.includes(c.id) ? 'Unpin ' : 'Pin ') + c.id });
  const both = pins.map(id => job.candidates.find(c => c.id === id)).filter(c => c && rev(c));
  main.replaceChildren(heading('Compare your options', [job.title, q.audience, q.place].filter(Boolean).join(' · '), h('a', { cls: 'btn', href: '#describe' }, 'Edit brief'),
    !direct && job.status !== 'working' && !job.candidates.some(working) && job.candidates.filter(c => rev(c)?.pass).length > 1 && btn('Ask people to score', askPeople, { id: 'askPeople' }),
    job.status === 'working' || job.candidates.some(working) ? stopButton() : btn('Compare pinned (' + both.length + '/2)', () => show('Side by side', h('div', { cls: 'pair' }, ...both.map(c => h('section', {}, h('h3', { style: 'margin-bottom:8px' }, c.id + ' · ' + c.form), frame(c, rev(c)))))), { cls: 'go', disabled: both.length < 2 })), ...banner(),
  h('p', { cls: 'soft', style: 'margin-bottom:14px' }, job.status === 'working' ? job.stage + '…' : direct ? 'No model, so no scores. The checks are automatic and the choice is yours.' : job.scoring ? 'Scores are a second Claude call’s first opinion. ' + (job.bestFit ? '' : 'The top versions tied.') : job.candidates.length ? 'Not scored: scoring needs two versions that pass.' : ''),
  direct && job.candidates.some(c => c.source === 'example') && h('p', { cls: 'note', style: 'margin-bottom:14px' }, h('b', {}, built ? (built === 1 ? 'One version uses' : built + ' versions use') + ' your table. ' : 'None of these use your numbers. '), (built ? 'The others are' : 'These are') + ' the nearest verified examples, with their own sample numbers.' + (job.rankedBy === 'goal' ? ' Your brief named no kind of visual, so Goal decided the ranking.' : '')) || '',
  h('div', { cls: 'cards', id: 'cards' }, ...job.candidates.map(c => { const r = rev(c); return h('article', { cls: 'card option' + (pins.includes(c.id) ? ' pinned' : ''), 'aria-label': 'Version ' + c.id, 'data-version': c.id, 'data-status': c.status },
    h('div', { cls: 'row between' }, h('b', { cls: 'small' }, c.id + ' / ' + c.libName), r && pin(c)),
    h('div', { cls: 'shot' }, r && !working(c) ? h('img', { src: '/shot/' + job.id + '/' + c.id + '/' + r.n, alt: c.form + (r.status ? ': ' + r.status : '') }) : working(c) ? h('div', {}, h('div', { cls: 'spin' }), STAGES[c.status]) : 'Nothing was built'),
    h('div', { cls: 'text' }, h('div', { cls: 'row between' }, h('h2', { cls: 'cap', style: 'font-size:17px' }, c.form || 'Visual'), job.winner === c.id ? h('span', { cls: 'pill green' }, 'Your pick') : job.bestFit === c.id ? h('span', { cls: 'pill' }, 'Best fit') : c.status === 'failed' ? h('span', { cls: 'pill warn' }, 'Needs repair') : ''),
      h('p', { cls: 'soft' }, c.why), direct && h('b', { cls: 'small ' + (c.source === 'table' ? 'ok' : 'soft') }, c.source === 'table' ? 'Built from your table' : 'Verified example: ' + c.example), c.status === 'failed' && h('p', { cls: 'fail small' }, c.error),
      !working(c) && h('div', { cls: 'row between' }, h('div', { cls: 'row' }, c.score && h('span', { cls: 'score' }, String(c.score.total), h('small', {}, ' / 100' + (c.score.revision !== c.current ? ' for revision ' + c.score.revision : ''))), r && h('span', { cls: 'small ' + (r.pass ? 'ok' : 'fail') }, passed(r))),
        h('div', { cls: 'row' }, c.status === 'failed' && !direct && boot.claude.ready && btn('Fix and retry', () => attempt(async () => { job = await api('/' + job.id + '/change/' + c.id, { repair: true }); draw(); poll(); })), r && h('a', { cls: 'btn' + ((job.bestFit || job.candidates[0].id) === c.id ? ' go' : ''), href: '#inspect/' + job.id + '/' + c.id, 'aria-label': 'Inspect ' + c.id }, 'Inspect'))) || '')); })));
}
// One file for people to score the same versions on, without the scores, the forms or the libraries in it.
const askPeople = () => attempt(async () => {
  const { pack, dir, report } = await api('/' + job.id + '/review', {}), f = await fetch('/api/jobs/' + job.id + '/review/' + pack, { headers: { 'x-studio-token': boot.token } }); if (!f.ok) throw Error((await f.json()).error);
  const a = h('a', { href: URL.createObjectURL(await f.blob()), download: 'review-' + pack + '.html' }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  show('A page for your reviewers', h('ol', {}, h('li', {}, 'Send ', h('b', {}, 'review-' + pack + '.html'), ', which was just saved, to each reviewer. It shows the versions in a mixed order with no names, no libraries and no scores.'), h('li', {}, 'Each reviewer saves a small scores file at the end and sends it back to you.'), h('li', {}, 'Put those files in ', h('code', { style: 'overflow-wrap:anywhere' }, dir)), h('li', {}, 'Run ', h('code', { style: 'overflow-wrap:anywhere' }, report))),
    h('p', { cls: 'soft' }, 'The report counts where the reviewers agree with ' + (job.scoring ? 'Claude and with each other.' : 'each other.') + ' Keep key.json in that folder to yourself: it says which picture is which.'));
});
const checkList = r => h('section', { cls: 'card', style: 'margin-top:18px' }, h('h2', { cls: r.pass ? 'ok' : 'fail', style: 'font-size:16px' }, passed(r) + ' passed'), h('ul', { cls: 'checks' }, ...r.checks.map(k => h('li', {}, k.label, h('b', { cls: k.pass ? 'ok' : k.pass === false ? 'fail' : 'soft' }, k.pass ? 'Pass' : k.pass === false ? 'Fail' : 'Not run')))),
  r.problems.length ? h('details', {}, h('summary', {}, 'What went wrong'), h('ul', {}, ...r.problems.map(p => h('li', {}, p)))) : '', h('p', { cls: 'soft small' }, 'Run in a browser on this computer. ' + r.kb + ' KB with its libraries, loaded in ' + r.loadMs + ' ms.'));

function inspect() {
  const c = cand(), r = c && rev(c); if (!r) return go('compare');
  const s = c.score;
  main.replaceChildren(heading(c.id + ' · ' + c.form, c.libName + (c.source === 'table' ? ' · built from your table' : c.source === 'example' ? ' · verified example' : ''), h('a', { cls: 'btn', href: '#compare/' + job.id }, 'All options'),
    btn('Use this version', () => attempt(async () => { job = await api('/' + job.id + '/choose/' + c.id, {}); go('refine'); }), { cls: 'go', disabled: !r.pass })), ...banner(),
  h('div', { cls: 'split' }, h('section', { cls: 'card main', 'aria-label': 'Visual' }, frame(c, r)), h('div', { cls: 'side' },
    h('section', { cls: 'card' }, h('div', { cls: 'eyebrow' }, c.source === 'claude' ? 'Why this form' : 'Why it is here'), h('p', {}, c.why), r.explanation && h('p', { cls: 'soft' }, r.explanation), job.assumptions.length ? h('details', {}, h('summary', {}, 'Assumptions'), h('ul', {}, ...job.assumptions.map(a => h('li', {}, a)))) : ''),
    s ? h('section', { cls: 'card' }, h('div', { cls: 'row between' }, h('h2', { style: 'font-size:16px' }, 'Claude’s review'), h('span', { cls: 'score' }, String(s.total), h('small', {}, ' / 100'))), h('p', { cls: 'soft small' }, job.scoring?.by + '. It saw the pictures and the check results.' + (s.revision !== c.current ? ' It scored revision ' + s.revision + ', not this one.' : '')), ...s.rows.map(x => h('div', { cls: 'meter' }, h('span', {}, x.label), h('i', { 'aria-hidden': 'true' }, h('b', { style: 'width:' + x.points / x.of * 100 + '%' })), h('span', {}, x.points + ' / ' + x.of))), h('p', {}, s.why))
      : h('section', { cls: 'card' }, h('h2', { style: 'font-size:16px' }, 'Your call'), h('p', { cls: 'soft' }, job.request.mode === 'direct' ? 'Direct mode has no reviewer, so there is no score. The checks below are the evidence.' : 'This revision has not been scored. The checks below are the evidence.')))), checkList(r));
}

function refine() {
  const c = cand(), r = c && rev(c); if (!r) return go('compare');
  const claude = job.request.mode === 'claude' && boot.claude.ready, busy = working(c), change = data => attempt(async () => { job = await api('/' + job.id + '/change/' + c.id, data); draw(); poll(); });
  const ask = h('textarea', { id: 'ask', rows: '3', maxlength: '1000', placeholder: 'For example: make the review path stand out' }), title = h('input', { id: 'title', type: 'text', maxlength: '100', value: r.title }), theme = h('select', { id: 'theme' }, ...boot.THEMES.map(t => h('option', { value: t, selected: t === r.theme }, t[0].toUpperCase() + t.slice(1)))), notes = h('textarea', { id: 'notes', rows: '4', maxlength: '1000' }, r.notes);
  const values = r.params.map(p => h('input', { id: 'v-' + p.id, type: 'number', min: String(p.min), max: String(p.max), step: String(p.step), value: String(p.value) }));
  const row = (text, sub) => h('span', { style: 'flex:1;text-align:left' }, text, h('small', { style: 'display:block;font-weight:400;color:var(--soft);overflow-wrap:anywhere' }, sub));
  const file = (format, text, address = '') => async e => {
    const b = e.currentTarget; b.disabled = true; say('Preparing ' + text);
    try { const f = await fetch('/api/jobs/' + job.id + '/save/' + c.id + '?format=' + format + (address && '&address=' + encodeURIComponent(address)), { headers: { 'x-studio-token': boot.token } }); if (!f.ok) throw Error((await f.json()).error);
      const a = h('a', { href: URL.createObjectURL(await f.blob()), download: f.headers.get('x-file-name') }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000); say(text + ' saved'); } finally { b.disabled = false; }
  };
  const out = (format, text, sub, act) => btn([row(text, sub)], act, { 'data-format': format, disabled: busy || !r.pass, style: 'min-height:54px' });
  const save = (format, text, sub) => out(format, text, sub, e => attempt(() => file(format, text)(e)));
  // The slide links to the page, so it asks where the page is. The answer can wait: without one, both files come together.
  const slides = () => {
    const address = h('input', { id: 'address', type: 'url', maxlength: '500', placeholder: 'https://' }), problem = h('p', { cls: 'note bad', role: 'alert', hidden: true });
    show('Save as a slide', h('div', { cls: 'field' }, h('label', { for: 'address' }, 'Web address of the interactive page (optional)'), address,
      h('span', { cls: 'soft small' }, 'With an address you get one slide file that links to it. Google Slides needs this. Without one you get a zip with the slide and the page: keep them in the same folder and the link works in PowerPoint.')), problem,
    h('div', { cls: 'row' }, btn('Save the slide', async e => { problem.hidden = true; try { await file('slides', 'Slide', address.value.trim())(e); $('dialog').close(); } catch (x) { problem.textContent = x.message; problem.hidden = false; } }, { cls: 'go', id: 'saveSlide' })));
  };
  const share = e => attempt(async () => {
    const b = e.currentTarget; b.disabled = true; say('Adding to the gallery');
    try { const g = await api('/' + job.id + '/gallery/' + c.id, {}); say(g.updated ? 'Updated in the gallery' : 'Added to the gallery');
      show(g.updated ? 'Updated in the gallery' : 'Added to the gallery', h('p', {}, 'Open this address in your browser to see all ' + g.count + ':'), h('p', { cls: 'small', style: 'overflow-wrap:anywhere;user-select:all' }, g.address),
        h('p', { cls: 'soft small' }, 'Your brief and speaker notes are not in it. To take it out again, delete its folder: ' + g.folder)); } finally { b.disabled = false; }
  });
  main.replaceChildren(heading('Refine and save', c.id + ' · ' + c.form + ' · revision ' + r.n, h('a', { cls: 'btn', href: '#compare/' + job.id }, 'Compare options')), ...banner(), c.error && !busy ? h('p', { cls: 'note bad', role: 'alert', style: 'margin-bottom:14px' }, c.error) : '',
  h('div', { cls: 'split' }, h('section', { cls: 'card', style: 'flex:1 1 270px', 'aria-label': 'Edit' }, h('h2', {}, 'Edit'),
    claude ? h('div', { cls: 'field' }, h('label', { for: 'ask' }, 'Ask Claude for a change'), ask, h('div', { cls: 'row' }, ...['Simplify it', 'Larger labels'].map(t => btn(t, () => { ask.value = t; ask.focus(); }))), btn('Apply as a new revision', () => ask.value.trim() ? change({ ask: ask.value }) : ask.focus(), { disabled: busy, id: 'apply' })) : h('p', { cls: 'note' }, 'Direct edits use the fields below. A change in your own words needs Claude mode.'),
    h('div', { cls: 'field' }, h('label', { for: 'title' }, 'Title'), title), h('div', { cls: 'field' }, h('label', { for: 'theme' }, 'Page look'), theme),
    ...r.params.map((p, i) => h('div', { cls: 'field' }, h('label', { for: 'v-' + p.id }, 'Starts at: ' + p.label + (p.unit ? ' (' + p.unit + ')' : '')), values[i])),
    h('div', { cls: 'field' }, h('label', { for: 'notes' }, 'Speaker notes'), notes, h('span', { cls: 'soft small' }, 'Saved pages carry them in a closed section at the bottom.')), btn('Save revision', () => change({ title: title.value, theme: theme.value, notes: notes.value, values: Object.fromEntries(r.params.map((p, i) => [p.id, values[i].valueAsNumber])) }), { cls: 'go', disabled: busy, id: 'saveRevision' })),
  h('section', { cls: 'card', style: 'flex:2 1 420px', 'aria-label': 'Visual' }, busy ? h('div', { cls: 'soft', style: 'text-align:center;padding:120px 0' }, h('div', { cls: 'spin' }), STAGES[c.status], h('div', { style: 'margin-top:14px' }, stopButton())) : frame(c, r), h('p', { cls: 'small ' + (r.pass ? 'ok' : 'fail') }, passed(r) + ' passed'),
    h('div', { cls: 'field' }, h('span', { cls: 'label' }, 'History'), h('div', { cls: 'row' }, ...c.revisions.map(x => btn(x.n + ' · ' + x.label, () => attempt(async () => { job = await api('/' + job.id + '/restore/' + c.id, { revision: x.n }); draw(); }), { 'aria-pressed': String(x.n === c.current), disabled: busy }))))),
  h('section', { cls: 'card', style: 'flex:1 1 240px', 'aria-label': 'Save' }, h('h2', {}, 'Take it with you'), save('html', 'Interactive page', job.request.offline ? 'One HTML file, works offline' : 'One HTML file, needs internet'), save('course', 'Lesson page', 'With the objective and questions'), save('png', 'PNG image', '1600 × 900'), out('slides', 'Slide', 'PowerPoint or Google Slides, with a link', slides), save('bundle', 'Course bundle', 'For the masterclass skill'), save('lesson', 'Lab lesson file', 'Opens in Visualization Lab'), out('gallery', 'Add to the shared gallery', 'A folder: ' + boot.gallery, share), h('p', { cls: 'soft small' }, 'Saves the revision shown. Nothing is uploaded, but a gallery folder that syncs is seen by everyone who shares it.'))));
}

function draw() {
  const has = !!job, order = [['describe', 'Describe'], ['compare', 'Compare'], ['inspect', 'Inspect'], ['refine', 'Refine and save']];
  $('steps').replaceChildren(...order.map(([k, t], i) => { const open = k === 'describe' || (has && (k === 'compare' || (cand() && rev(cand())))); return h(open && k !== step ? 'a' : 'span', { cls: 'step', href: open && k !== step ? '#' + k + (k === 'describe' ? '' : '/' + job.id + (chosen ? '/' + chosen : '')) : undefined, 'aria-current': k === step ? 'step' : undefined }, h('b', {}, String(i + 1)), t); }));
  $('tag').replaceChildren(...(has && step !== 'describe' ? [h('span', { cls: 'pill' + (job.request.mode === 'direct' ? ' green' : '') }, job.request.mode === 'direct' ? 'Direct · no model' : 'Claude mode')] : []));
  ({ describe, compare: compareStep, inspect, refine })[step](); drawn = JSON.stringify(job);
}
function poll() {
  clearTimeout(timer); if (!job) return;
  const active = () => job.status === 'working' || job.candidates.some(working);
  if (!active()) return;
  timer = setTimeout(async () => {
    try { job = await api('/' + job.id); } catch { return poll(); }
    // Redraw only when something changed, and never under someone who is using a preview or typing.
    if (JSON.stringify(job) !== drawn && (step === 'compare' || (step === 'refine' && cand() && !working(cand())))) { const id = document.activeElement?.id; draw(); if (id) $(id)?.focus({ preventScroll: true }); }
    if (!active()) say(job.status === 'done' ? 'Finished. ' + job.candidates.filter(c => rev(c)?.pass).length + ' versions passed.' : job.error || 'Stopped.');
    poll();
  }, 1000);
}
async function route() {
  const [to, id, version] = location.hash.slice(1).split('/'); step = ['compare', 'inspect', 'refine'].includes(to) ? to : 'describe';
  if ($('dialog').open) $('dialog').close();
  if (step !== 'describe' && job?.id !== id) { try { job = await api('/' + id); } catch { job = null; step = 'describe'; history.replaceState(null, '', '#describe'); } }
  if (version) chosen = version;
  draw(); poll(); window.scrollTo(0, 0); main.focus({ preventScroll: true });
}
addEventListener('hashchange', route); route();
