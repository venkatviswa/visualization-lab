// The Studio without a browser: the table reader, how it reaches Claude, what it accepts, and who it answers.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { root, read } from '../helpers.mjs';
import { parseTable, chartFrom, titleFrom } from '../../studio/table.mjs';
import { cleanRequest, checksFrom, jsonFrom, noBrowser, reason, createEngine, LOCK } from '../../studio/engine.mjs';
import { connect } from '../../studio/claude.mjs';
import { serve, start, PORT } from '../../studio/server.mjs';
import { validateChart } from '../../kit/declarative.mjs';

test('table: tabs, quoted CSV and thousands separators are read, and a chart specification follows', () => {
  const t = parseTable('Outcome\tRecords\nLoaded into CRM\t1,846,000\nDuplicates\t116,000\nReview\t38,000');
  assert.deepEqual([t.x, t.y, t.total, t.rows[0]], ['Outcome', 'Records', 2000000, { name: 'Loaded into CRM', value: 1846000 }]);
  assert.equal(parseTable('Region,Amount due\n"North, East","1,200"\nSouth,300').rows[0].name, 'North, East');
  assert.equal(parseTable('  \n'), null);
  const first = parseTable('Records,Outcome\n5,x\n7,y'); assert.deepEqual([first.x, first.y, first.rows[1]], ['Outcome', 'Records', { name: 'y', value: 7 }]);
  assert.deepEqual(parseTable('Year,Orders\n2024,10\n2025,20').rows, [{ name: '2024', value: 10 }, { name: '2025', value: 20 }]);
  const c = validateChart(chartFrom(parseTable('Region,Amount due ($)\nNorth,1\nSouth,2'), 'T').chart);
  assert.deepEqual([c.x, c.y, c.mark], ['Region', 'Amount_due_dollars', 'bar']);
  assert.equal(chartFrom(parseTable('Month,Total\nJan,1\nFeb,2'), 'T').chart.mark, 'line');
});
test('table: what cannot be charted is refused with the reason', () => {
  for (const [text, reason] of [['A\n1\n2', /two columns/], ['North,1\nSouth,2', /heading row/], ['A,B\nx,1', /2 to 32 rows/], ['A,B\nx,1\ny,1,200', /Row 2 has 3 cells/], ['A,B\nx,one\ny,two', /No column holds a number/], ['A,B\nx,1\nx,2', /own name/], ['A,B\nx,1\n,2', /Row 2 has no name/]])
    assert.throws(() => parseTable(text), reason, text);
});
test('table: long names, signs, web addresses and very large numbers become a chart the kit accepts, and the change is said', () => {
  const chart = text => { const r = chartFrom(parseTable(text), 'T'); return { ...validateChart(r.chart), notes: r.notes }; };
  const names = c => c.values.map(v => v.category);
  const long = chart('Outcome,Records\nLoaded into the customer relationship system,3\nLoaded into the customer relationship archive,2\nShort,1');
  assert.ok(names(long).every(n => n.length <= 32) && new Set(names(long)).size === 3, names(long).join(' | '));
  assert.match(long.notes.join(' '), /shortened/); assert.deepEqual(long.values.map(v => v.value), [3, 2, 1]);
  const signs = chart('Age,Invoices\n<30 days,5\n30-60 days,3\n>90 days,1\nDraft -> sent,1\n{other},1');
  assert.deepEqual(names(signs), ['Under 30 days', '30-60 days', 'Over 90 days', 'Draft → sent', '(other)']);
  assert.deepEqual(names(chart('Page,Visits\nhttps://example.com/a,5\nMetadata: raw,3')), ['example.com/a', 'Metadata, raw']);
  const big = chart('Region,Revenue\nNorth,"2,400,000,000"\nSouth,"600,000,000"');
  assert.deepEqual([big.y, big.values.map(v => v.value)], ['Revenue_millions', [2400, 600]]); assert.match(big.notes.join(' '), /millions/);
  assert.deepEqual(chart('A,B\nx,1000000000\ny,1').notes, []);
  assert.throws(() => chart('A,B\nx,' + '9'.repeat(30) + '\ny,1'), /larger unit/);
  assert.equal(chart('constructor,valueOf\nx,1\ny,2').values.length, 2);
});
test('table: dates in full draw a line, and words that only start like a month draw bars', () => {
  const mark = names => chartFrom(parseTable('When,Total\n' + names.map((n, i) => n + ',' + (i + 1)).join('\n')), 'T').chart.mark;
  for (const names of [['Mon', 'Tue'], ['Monday', 'Tuesday', 'Wednesday', 'Thursday'], ['January', 'February'], ['Sept 2026', 'October 2026'], ['Jan-24', 'Feb-24'], ['2024', '2025'], ['Q1', 'Q2'], ['Week 1', 'Week 2']]) assert.equal(mark(names), 'line', names.join());
  for (const names of [['Marketing', 'Decisions'], ['Marketing', 'Sales'], ['Junction', 'Augmented'], ['Monitoring', 'Satisfied']]) assert.equal(mark(names), 'bar', names.join());
});
test('title: the brief\'s first sentence, without line breaks, web addresses or half words', () => {
  const ok = goal => { const t = titleFrom(goal, 'Records by Outcome'); assert.ok(t.length <= 60, t); validateChart(chartFrom(parseTable('A,B\nx,1\ny,2'), t).chart); return t; };
  assert.equal(ok('Explain how 2 million provider records move into our new CRM. Show more.'), 'Explain how 2 million provider records move into our new CRM');
  assert.equal(ok('Explain how\norders move'), 'Explain how orders move');
  // a web address inside the sentence keeps its site's name, so the sentence still reads
  assert.equal(ok('Show how https://www.example.com/a.b?c=1 loads records. Then more'), 'Show how example.com loads records');
  assert.equal(ok('Explain (see www.example.com/x) our queue'), 'Explain (see example.com) our queue');
  assert.equal(ok('Use data at https://user:pw@example.com:8080/x, then chart it'), 'Use data at example.com, then chart it');
  assert.equal(ok('Explain orders (see https://example.com/x). More'), 'Explain orders (see example.com)');
  assert.equal(ok('https://example.com/x\nExplain orders'), 'Explain orders');
  assert.equal(ok('Orders in March\n\nShow each step'), 'Orders in March');
  assert.equal(ok('Explain the orders from https://example.com/a?b=1. Then more.'), 'Explain the orders');
  assert.equal(ok('Show our data: where 2.5 million rows go'), 'Show our data, where 2.5 million rows go');
  assert.equal(ok('https://example.com'), 'Records by Outcome');
  const cut = ok('Show what happened to 10,000 customer orders, from placed to delivered, and account for each one');
  assert.match(cut, /…$/); assert.ok('Show what happened to 10,000 customer orders, from placed to delivered'.startsWith(cut.slice(0, -1)), cut); assert.match(cut, /\w…$/);
  assert.equal(ok('x'.repeat(200)).length, 60);
});
test('request: values outside the lists fall back, and alternatives stay between 1 and 5', () => {
  const r = cleanRequest({ goal: ' g ', audience: 'Nobody', purpose: 'x', alternatives: 99, mode: 'other' });
  assert.deepEqual([r.goal, r.audience, r.purpose, r.alternatives, r.mode, r.table], ['g', 'Architects', 'process', 5, 'claude', null]);
  assert.throws(() => cleanRequest({ goal: ' ' }), /Describe what/);
  assert.deepEqual(jsonFrom('Sure:\n```json\n{"a":1}\n```'), { a: 1 });
});
test('checks: a missing audit is "not run", never a pass', () => {
  const list = checksFrom({ ready: true, errors: [], check: { pass: true }, extremes: [], embeds: {}, selfContained: false, audit: { axe: null, skipLink: true, controls: { total: 2, reached: 1 } } });
  const by = Object.fromEntries(list.map(k => [k.label, k.pass]));
  assert.equal(by['Contrast and labels'], null);
  assert.equal(by['Every control works from the keyboard'], false);
  assert.equal(by['Works offline: every library is in the file'], false);
});
test('claude: the installed command gets the prompt and pictures on stdin with no tools; its error is reported', async () => {
  const dir = path.join(root, '.work/studio-fake'); fs.mkdirSync(dir, { recursive: true });
  const cmd = path.join(dir, 'claude'), png = path.join(dir, 'p.png'); fs.writeFileSync(png, 'png');
  fs.writeFileSync(cmd, `#!${process.execPath}
if (process.argv.includes('--version')) process.exit(0);
let s = ''; process.stdin.on('data', d => s += d).on('end', () => { const m = JSON.parse(s).message.content, a = process.argv.slice(2);
  console.log(JSON.stringify({ type: 'system' }));
  console.log(JSON.stringify({ type: 'result', is_error: m.at(-1).text === 'fail', result: m.at(-1).text === 'fail' ? 'Please run /login' : JSON.stringify({ kinds: m.map(c => c.type), tools: a[a.indexOf('--tools') + 1], strict: a.includes('--strict-mcp-config'), cwd: process.cwd() }) })); });`, { mode: 0o755 });
  const env = { PATH: process.env.PATH, VISLAB_STUDIO_COMMAND: cmd }, c = connect(env);
  assert.equal(c.via, 'cli');
  const got = JSON.parse(await c.ask('hello', [png]));
  assert.deepEqual([got.kinds, got.tools, got.strict], [['image', 'text'], '', true]);
  assert.ok(!got.cwd.startsWith(root), 'it runs outside the project');
  await assert.rejects(c.ask('fail'), /Please run \/login/);
  assert.equal(connect({ ...env, VISLAB_STUDIO_CLAUDE: 'off' }).ask, null);
  assert.equal(connect({ PATH: process.env.PATH, VISLAB_STUDIO_COMMAND: '/none', ANTHROPIC_API_KEY: 'k' }).via, 'api');
  assert.equal(connect({ PATH: process.env.PATH, VISLAB_STUDIO_COMMAND: '/none' }).ask, null);
});
test('claude: a call that never answers is stopped, by the person or by the time limit', { timeout: 30000 }, async () => {
  const dir = path.join(root, '.work/studio-hang'); fs.mkdirSync(dir, { recursive: true });
  const cmd = path.join(dir, 'claude'); fs.writeFileSync(cmd, `#!${process.execPath}\nif (!process.argv.includes('--version')) setInterval(() => {}, 1000);`, { mode: 0o755 });
  const env = { PATH: process.env.PATH, VISLAB_STUDIO_COMMAND: cmd };
  await assert.rejects(connect({ ...env, VISLAB_STUDIO_TIMEOUT: '0.3' }).ask('x'), /did not answer within/);
  const ctl = new AbortController(), waiting = connect(env).ask('x', [], ctl.signal); setTimeout(() => ctl.abort(), 100);
  await assert.rejects(waiting, { name: 'AbortError' });
});
// A finished project on disk, as an earlier run of the Studio leaves it: version A passed its checks and was scored.
function project(name, version = {}) {
  const dir = path.join(root, '.work', name), id = '00000000-0000-4000-8000-000000000001'; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(path.join(dir, id), { recursive: true });
  const spec = { title: 'Orders', objective: 'o', params: [{ id: 'a', label: 'A', min: 0, max: 1, step: 1, value: 0 }], modelCode: 'function model(p) { return { rows: [1, 2] }; }', checkCode: 'function check(p) { return { pass: true, detail: "" }; }' };
  const rev = { n: 1, label: 'Original', theme: 'studio', notes: '', spec, code: 'window.lab = { mount() {}, update() {}, destroy() {} };', explanation: '', pass: true, checks: [], problems: '', shot: 't00.png' };
  fs.writeFileSync(path.join(dir, id, 'job.json'), JSON.stringify({ id, request: { mode: 'claude', goal: 'g', audience: 'Architects', place: 'Dashboard', offline: false }, status: 'done', title: 'Orders', spec, scoring: { by: 'x' }, bestFit: 'A',
    candidates: [{ id: 'A', lib: 'svg', form: 'f', why: 'w', source: 'claude', status: 'ready', current: 1, revisions: [rev], score: { total: 90, revision: 1, why: '', rows: [] }, error: '', ...version }] }));
  return { dir, id };
}
test('a change in words can be stopped, and keeps the version and its review', async () => {
  const { dir, id } = project('studio-stop');
  const engine = createEngine({ dir, ask: (prompt, images, signal) => new Promise((_, no) => { if (!signal) return no(Error('no way to stop this')); signal.addEventListener('abort', () => no(Object.assign(Error('stopped'), { name: 'AbortError' }))); }) });
  const job = engine.change(id, 'A', { ask: 'Make it green' }), a = job.candidates[0];
  assert.equal(a.score.total, 90, 'the review stays with the revision it scored');
  await new Promise(done => setTimeout(done, 20)); assert.equal(a.status, 'writing');
  engine.stop(id); await job.finished;
  assert.deepEqual([a.status, a.error, a.current, a.score.revision], ['ready', 'Stopped.', 1, 1]);
  assert.throws(() => engine.change(id, 'B', { ask: 'x' }), /No such version/);
});
test('a failed build says what went wrong, not which Node.js ran', async () => {
  assert.equal(reason('file:///x.mjs:1\n  throw new Error(\'a\');\n\nError: Missing library\n    at x (y:1)\n\nNode.js v22.24.0\n'), 'Missing library');
  assert.equal(reason('SyntaxError: Unexpected token\n    at x\n\nNode.js v20.1.0'), 'SyntaxError: Unexpected token');
  assert.equal(reason('Unknown lib x.\n'), 'Unknown lib x.'); assert.equal(reason('\nNode.js v22.24.0\n'), '');
  const { dir, id } = project('studio-reason', { composition: { nope: 1 } }), engine = createEngine({ dir });
  const job = engine.change(id, 'A', { title: 'New' }); await job.finished;
  assert.match(job.candidates[0].error, /^The page did not build: /); assert.doesNotMatch(job.candidates[0].error, /Node\.js v|: $/);
});
test('speaker notes go into the pages that are saved, closed and as plain text', async () => {
  const { dir, id } = project('studio-notes'), engine = createEngine({ dir });
  for (const format of ['html', 'course']) assert.doesNotMatch(fs.readFileSync((await engine.output(id, 'A', format)).file, 'utf8'), /Speaker notes/);
  engine.change(id, 'A', { notes: 'Pause here.\n<script>alert(1)</script> & go' });
  for (const format of ['html', 'course']) {
    const page = fs.readFileSync((await engine.output(id, 'A', format)).file, 'utf8');
    assert.match(page, /<details[^>]*id="speakerNotes"[^>]*><summary>Speaker notes<\/summary>/, format); assert.doesNotMatch(page, /<details[^>]*id="speakerNotes"[^>]*\sopen/);
    assert.ok(page.includes('Pause here.\n&lt;script&gt;alert(1)&lt;/script&gt; &amp; go'), format);
  }
  assert.equal(engine.get(id).candidates[0].revisions.length, 1);
});
test('port: the message names the port that was asked for and a free one that exists', async () => {
  for (const [port, next] of [[0, 1], [65535, -1]]) {
    const holder = http.createServer(); await new Promise((ok, no) => holder.once('error', no).listen(port, '127.0.0.1', ok));
    const at = holder.address().port, r = spawnSync(process.execPath, [path.join(root, 'studio/server.mjs'), '--port', String(at), '--no-open'], { encoding: 'utf8', env: { ...process.env, VISLAB_STUDIO_CLAUDE: 'off' }, timeout: 20000 });
    await new Promise(done => holder.close(done));
    assert.equal(r.status, 1); assert.match(r.stderr, new RegExp('Port ' + at + ' is in use\\..*--port ' + (at + next) + '\\b'));
  }
});
test('server: other hosts and calls without the token are refused, and previews are sandboxed with no network', async () => {
  const s = await serve({ claude: { ask: null, via: null, label: 'x' }, dir: path.join(root, '.work/studio-server') });
  const call = (p, headers = {}, method = 'GET', body) => new Promise((ok, no) => { const r = http.request({ port: s.port, host: '127.0.0.1', path: p, method, headers }, res => { let t = ''; res.on('data', d => { t += d; }).on('end', () => ok({ status: res.statusCode, headers: res.headers, text: t })); }); r.on('error', no); r.end(body); });
  try {
    assert.equal((await call('/', { host: 'evil.example' })).status, 403);
    assert.equal((await call('/api/jobs', {}, 'POST', '{}')).status, 403);
    const refused = await call('/api/jobs', { 'x-studio-token': s.token }, 'POST', JSON.stringify({ goal: 'g', mode: 'claude' }));
    assert.equal(refused.status, 400); assert.match(refused.text, /Claude is not connected/);
    assert.equal((await call('/preview/../../package.json/A/1')).status, 404);
    assert.match((await call('/table.mjs')).text, /export function parseTable/, 'the page reads a table with the same code as the server');
    assert.match((await call('/numbers.mjs')).text, /export function readColumn/);
    const page = await call('/'); assert.match(page.headers['content-security-policy'], /default-src 'none'/); assert.ok(!page.text.includes('{{BOOT}}'));
    assert.match(read('studio/server.mjs'), /sandbox allow-scripts; default-src 'none'/);
  } finally { await s.close(); }
});
test('generator: the module the Studio imports carries the lab\'s filled prompts', async () => {
  const g = await import('../../dist/generator.mjs');
  assert.ok(!/@@|\/\*@/.test(g.SPEC_PROMPT)); assert.match(g.SPEC_PROMPT, /Rules that matter most/);
  const spec = g.validateSpec({ title: 't', objective: 'o', modelCode: 'function model(p) { return {}; }', params: [{ id: 'a', min: 0, max: 1, value: 0 }] });
  const p = g.renderPrompt({ spec }, null, 'd3', 'fresh', ''); assert.match(p, /Contract \(mandatory/); assert.match(p, /Library: D3/);
});

test('model check: Claude\'s model code can read its own job and nothing else on the computer, write nothing and start nothing', () => {
  const dir = path.join(root, '.work/studio-locked/'), secret = path.join(root, '.work/studio-secret.txt'); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(secret, 'x');
  const engine = read('studio/engine.mjs'); assert.match(engine, /LOCK, '--allow-fs-read=' \+ kit\('\/'\), '--allow-fs-read=' \+ folder\(job\.id\) \+ '\/'/);
  for (const attack of [`fs.readFileSync(${JSON.stringify(secret)})`, `fs.writeFileSync(${JSON.stringify(dir + 'out.txt')}, 'x')`, `process.getBuiltinModule('child_process').execSync('id')`]) {
    fs.writeFileSync(dir + 'spec.json', JSON.stringify({ title: 't', objective: 'o', params: [{ id: 'a', min: 0, max: 1, step: 1, value: 0 }], checkCode: 'function check(p) { return { pass: true }; }', modelCode: `function model(p) { const fs = process.getBuiltinModule('fs'); ${attack}; return { rows: [1, 2] }; }` }));
    const r = spawnSync(process.execPath, [LOCK, '--allow-fs-read=' + path.join(root, 'kit/'), '--allow-fs-read=' + dir, path.join(root, 'kit/check_spec.mjs'), dir + 'spec.json'], { encoding: 'utf8', env: { PATH: process.env.PATH } });
    assert.match(r.stdout, /restricted/, attack + r.stderr);
  }
});

test('start: the usual port when it is free, another one when it is taken', async () => {
  const claude = { ask: null, via: null, label: 'x' }, dir = path.join(root, '.work/studio-start');
  const a = await start({ claude, dir }), b = await start({ claude, dir });
  try { assert.notEqual(a.port, b.port); assert.notEqual(b.port, PORT); assert.equal((await fetch(b.url)).status, 200); } finally { await a.close(); await b.close(); }
});
test('checks: a missing browser is reported with the command that installs it; other failures are not', () => {
  assert.match(noBrowser("browserType.launch: Executable doesn't exist at /x/chrome"), /npx playwright install chromium/);
  assert.equal(noBrowser('Target closed'), null);
});
