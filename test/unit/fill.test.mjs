// Claude mode without drawing code: the reply is data, the builder refuses what is not, and the fill check compares both ways.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { root, json, read } from '../helpers.mjs';
import { KINDS } from '../../kit/builders.mjs';
import { fill, fillPrompt, FILL_NOTE } from '../../studio/fill.mjs';
import { createEngine, jsonFrom } from '../../studio/engine.mjs';
import { connect } from '../../studio/claude.mjs';
import { record, summarize, markdown, run } from '../../scripts/fill_check.mjs';

const amounts = json('examples/flows/amounts.chart.json'), signin = json('examples/flows/signin.chart.json');
const shared = { title: 'Orders', objective: 'See where orders go.', modelCode: 'function model(p) { return { n: 1 }; }' }, request = { goal: 'Show where the orders go', audience: 'Architects' };

test('fill: each form has a shape, and the kit\'s own example of it is accepted as a reply', async () => {
  for (const [kind, name] of Object.entries({ flow: 'amounts', sequence: 'signin', architecture: 'systems', timeline: 'plan' })) {
    const input = json('examples/flows/' + name + '.chart.json'), prompt = fillPrompt(kind, shared, request), seen = [];
    assert.match(prompt, new RegExp('"kind": "' + kind + '"')); assert.ok(prompt.includes(shared.modelCode) && FILL_NOTE.includes('"' + kind + '"'));
    for (const key of Object.keys(input)) assert.ok(prompt.includes('"' + key + '"'), kind + ' says nothing of ' + key);
    const made = await fill(async p => { seen.push(p); return 'Here:\n' + JSON.stringify(input); }, kind, prompt, jsonFrom);
    assert.equal(made.lesson.versions[0].form, KINDS[kind]); assert.equal(seen.length, 1);
  }
});
test('fill: a refused answer goes back once with the reason; code, addresses and another form are refused', async () => {
  const replies = [{ ...amounts, links: [{ from: 'A', to: 'A', amount: 1 }, ...amounts.links] }, amounts], seen = [];
  const made = await fill(async p => { seen.push(p); return JSON.stringify(replies.shift()); }, 'flow', 'P', jsonFrom);
  assert.equal(made.input.links.length, amounts.links.length); assert.match(seen[1], /It was refused: Row 1 goes from A to itself/);
  for (const bad of [{ ...amounts, code: 'window.lab = {}' }, { ...amounts, title: 'see https://example.com' }, { ...amounts, title: '<img src=x>' }, signin, {}])
    await assert.rejects(fill(async () => JSON.stringify(bad), 'flow', 'P', jsonFrom), /does not fit a Sankey/);
  assert.equal(await fill(async () => '{"draw": true}', 'flow', 'P', jsonFrom), null);
});

// The engine up to the browser: what is asked, in which step, and what is written for the checks. The checks themselves need Chromium.
const spec = { ...json('examples/rocket/lesson.json').spec, modelCode: read('examples/rocket/model.js'), checkCode: read('examples/rocket/check.js') };
const code = 'window.lab = { mount() {}, update() {}, destroy() {} };';
const standIn = (forms, data) => { const seen = []; return { seen, ask: async (prompt, images, signal, used) => {
  used?.({ input: prompt.length, output: 100, usd: 0.01 }); seen.push(prompt);
  if (prompt.startsWith('You did not build')) return '{}';
  if (prompt.startsWith('Give the data')) return JSON.stringify(data);
  return JSON.stringify(/\nRequest: \{"goal"/.test(prompt) ? { ...spec, forms } : { code, form: 'x', explanation: '' });
} }; };
const fresh = name => { const dir = path.join(root, '.work', name); fs.rmSync(dir, { recursive: true, force: true }); return dir; };
const steps = job => job.calls.filter(c => c.step !== 'score').map(c => c.step + ' ' + c.version).sort();
const built = (engine, job, id) => fs.readFileSync(path.join(engine.folder(job.id), id + '.1.js'), 'utf8');

test('Claude mode: a form marked fill is asked for as data and drawn by the kit; the others are written', { timeout: 600000 }, async () => {
  const { ask, seen } = standIn([{ library: 'svg', form: 'x', why: 'w', fill: 'flow' }, { library: 'd3', form: 'line chart', why: 'w' }, { library: 'svg', fill: 'constructor' }], amounts), engine = createEngine({ dir: fresh('fill-mode'), ask });
  const job = engine.create({ goal: 'Show where records go', alternatives: 2 }); await job.finished;
  assert.deepEqual(job.candidates.map(c => [c.id, c.lib, c.fill, c.form]).slice(0, 1), [['A', 'svg', 'flow', 'Sankey']]); assert.equal(job.candidates[1].fill, undefined);
  assert.deepEqual(steps(job), ['draft null', 'fill A', 'write B']); assert.ok(job.calls.every(c => c.usd === 0.01 && c.input > 0 && c.seconds >= 0));
  assert.ok(seen[0].includes(FILL_NOTE)); assert.match(built(engine, job, 'A'), /drawFlow/); assert.equal(built(engine, job, 'B'), code);
});
test('Claude mode: data that does not fit twice falls back to written code; a table is drawn with no call', { timeout: 600000 }, async () => {
  const bad = standIn([{ library: 'svg', fill: 'flow' }], signin), one = createEngine({ dir: fresh('fill-refused'), ask: bad.ask }), a = one.create({ goal: 'g', alternatives: 1 }); await a.finished;
  assert.deepEqual(steps(a), ['draft null', 'fill A', 'fill A', 'write A']); assert.equal(built(one, a, 'A'), code);
  const own = standIn([{ library: 'd3', form: 'f', why: 'w' }], null), two = createEngine({ dir: fresh('fill-table'), ask: own.ask });
  const b = two.create({ goal: 'Show the calls', alternatives: 2, table: 'From,To,Message\nApp,Server,Ask\nServer,App,Answer' }); await b.finished;
  assert.deepEqual(b.candidates.map(c => [c.source, c.fill]), [['table', 'sequence'], ['claude', undefined]]); assert.deepEqual(steps(b), ['draft null', 'write B']);
  assert.ok(!own.seen[0].includes(FILL_NOTE)); assert.match(JSON.parse(fs.readFileSync(path.join(two.folder(b.id), 'A.1.spec.json'), 'utf8')).modelCode, /"Ask"/);
  // a table the builder refuses is Claude's to draw, and the page says so
  const c = two.create({ goal: 'Show the flow', alternatives: 1, table: 'From,To,Records\nA,B,1\nB,A,1' }); await c.finished;
  assert.deepEqual([c.candidates[0].source, c.candidates[0].lib], ['claude', 'd3']); assert.match(c.notice, /could not be drawn as it is, so Claude draws it\. The flow goes in a circle/);
});
test('a filled version changes by its data, by its title, and by code only when the change is about looks', { timeout: 600000 }, async () => {
  const dir = fresh('fill-change'), id = '00000000-0000-4000-8000-000000000001'; fs.mkdirSync(path.join(dir, id), { recursive: true });
  const { ask, seen } = standIn([], null), made = await fill(async () => JSON.stringify(amounts), 'flow', 'P', jsonFrom);
  const rev = { n: 1, label: 'Original', theme: 'studio', notes: '', spec: made.lesson.spec, input: amounts, code: made.lesson.versions[0].code, pass: true, checks: [], problems: '', shot: 't00.png' };
  fs.writeFileSync(path.join(dir, id, 'job.json'), JSON.stringify({ id, request: { mode: 'claude', goal: 'g', audience: 'Architects', place: 'Dashboard' }, status: 'done', title: 'Orders', spec, candidates: [{ id: 'A', lib: 'svg', fill: 'flow', form: 'Sankey', why: 'w', source: 'claude', status: 'ready', current: 1, revisions: [rev], error: '' }] }));
  const next = { ...amounts, title: 'Records' }; let reply = next;
  const engine = createEngine({ dir, ask: async (p, ...rest) => { const r = await ask(p, ...rest); return p.startsWith('Give the data') ? JSON.stringify(reply) : r; } }), file = ext => fs.readFileSync(path.join(dir, id, 'A.2.' + ext), 'utf8');
  const change = async c => { const job = engine.change(id, 'A', c); await job.finished; const a = job.candidates[0]; a.revisions.length = 1; a.current = 1; a.status = 'ready'; return job; };   // back to the start, with or without a browser
  await change({ ask: 'Call it Records' }); assert.ok(seen.at(-1).includes(JSON.stringify(amounts)) && seen.at(-1).includes('Call it Records')); assert.equal(JSON.parse(file('spec.json')).title, 'Records'); assert.match(file('js'), /drawFlow/);
  await change({ title: 'By hand' }); assert.match(JSON.parse(file('spec.json')).modelCode, /"title":"By hand"/);
  reply = { draw: true }; const job = await change({ ask: 'Make it green' });
  assert.deepEqual(job.calls.slice(-2).map(c => c.step), ['fill', 'refine']); assert.equal(file('js'), code);
});
test('claude: what an answer took is reported with it', async () => {
  const dir = path.join(root, '.work/fill-usage'); fs.mkdirSync(dir, { recursive: true }); const cmd = path.join(dir, 'claude');
  fs.writeFileSync(cmd, `#!${process.execPath}\nif (!process.argv.includes('--version')) process.stdin.resume().on('end', () => console.log(JSON.stringify({ type: 'result', result: 'ok', total_cost_usd: 0.02, usage: { input_tokens: 5, cache_read_input_tokens: 90, cache_creation_input_tokens: 5, output_tokens: 7 } })));`, { mode: 0o755 });
  const got = []; assert.equal(await connect({ PATH: process.env.PATH, VISLAB_STUDIO_COMMAND: cmd }).ask('x', [], undefined, u => got.push(u)), 'ok');
  assert.deepEqual(got, [{ input: 100, output: 7, usd: 0.02 }]);
});

test('fill check: the same form is made both ways from one draft, and the briefs are usable', { timeout: 600000 }, async () => {
  const briefs = json('bench/fill.json');
  for (const b of briefs) { assert.ok(KINDS[b.kind] && b.goal.length <= 600 && b.facts.every(f => b.goal.toLowerCase().includes(f.toLowerCase())), b.goal); }
  assert.deepEqual(Object.keys(KINDS).map(k => briefs.filter(b => b.kind === k).length), [2, 2, 2, 2]);
  const { ask } = standIn([], amounts), dir = fresh('fill-check');
  for (const i of [0, 1]) {
    const r = await run(createEngine, { dir, ask }, briefs[0], i);
    assert.ok(r.drafted); assert.deepEqual([r.filled.calls, r.written.calls, r.filled.usd, r.written.output], [1, 1, 0.01, 100]);
  }
});
test('fill check: the summary counts drafts apart, a fallback as a failed fill, and prices only when all are known', () => {
  const brief = { kind: 'flow', goal: 'A goal', facts: ['1500', 'CRM'] }, calls = (a, b, usd) => [{ step: 'draft', version: null, input: 9 }, { step: 'fill', version: 'A', input: a, output: 10, seconds: 2, usd }, { step: 'write', version: 'B', input: b, output: 90, seconds: 8, usd }];
  const job = (A, B, usd = 0.01) => ({ spec: {}, calls: calls(100, 300, usd), candidates: [{ id: 'A', fill: 'flow', error: 'bad', revisions: [A], score: { total: 80 } }, { id: 'B', error: 'boom', revisions: [B], score: { total: 90 } }] });
  const good = { pass: true, input: { links: ['CRM', 1500] }, spec: {}, code: '' }, plain = { pass: true, spec: { modelCode: 'crm 1500' }, code: '' };
  const runs = [record(brief, job(good, plain)), record(brief, job({ ...good, input: undefined }, { ...plain, pass: false }, null)), record(brief, { spec: null, error: 'no luck', candidates: [] })], r = summarize(runs);
  assert.deepEqual([r.briefs, r.drafted, r.filled.passed, r.filled.of, r.written.passed, r.filled.input, r.written.input, r.filled.usd, r.written.score], [3, 2, 1, 2, 1, 100, 300, null, 90]);
  assert.match(r.failures.join('\n'), /no draft: no luck[^]*filled: the data did not fit the form[^]*written: boom[^]*filled: not found word for word: 1500, CRM/);
  assert.equal(summarize(runs.slice(0, 1)).filled.usd, 0.01); assert.match(markdown(r), /\| First answers that pass \| 1 of 2 \| 1 of 2 \|/); assert.match(markdown(r), /not given/);
  assert.equal(r.status, 'filled 1 of 2, written 1 of 2 first answers pass');
});
