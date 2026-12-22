// The Studio without a browser: the table reader, how it reaches Claude, what it accepts, and who it answers.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { root, read } from '../helpers.mjs';
import { parseTable, chartFrom } from '../../studio/table.mjs';
import { cleanRequest, checksFrom, jsonFrom, noBrowser, LOCK } from '../../studio/engine.mjs';
import { connect } from '../../studio/claude.mjs';
import { serve, start, PORT } from '../../studio/server.mjs';
import { validateChart } from '../../kit/declarative.mjs';

test('table: tabs, quoted CSV and thousands separators are read, and a chart specification follows', () => {
  const t = parseTable('Outcome\tRecords\nLoaded into CRM\t1,846,000\nDuplicates\t116,000\nReview\t38,000');
  assert.deepEqual([t.x, t.y, t.total, t.rows[0]], ['Outcome', 'Records', 2000000, { name: 'Loaded into CRM', value: 1846000 }]);
  assert.equal(parseTable('Region,Amount due\n"North, East","1,200"\nSouth,300').rows[0].name, 'North, East');
  assert.equal(parseTable('  \n'), null);
  const c = validateChart(chartFrom(parseTable('Region,Amount due ($)\nNorth,1\nSouth,2'), 'T'));
  assert.deepEqual([c.x, c.y, c.mark], ['Region', 'Amount_due', 'bar']);
  assert.equal(chartFrom(parseTable('Month,Total\nJan,1\nFeb,2'), 'T').mark, 'line');
});
test('table: what cannot be charted is refused with the reason', () => {
  for (const [text, reason] of [['A\n1\n2', /two columns/], ['North,1\nSouth,2', /heading row/], ['A,B\nx,1', /2 to 32 rows/], ['A,B\nx,1\ny,1,200', /Row 2 has 3 cells/], ['A,B\nx,one\ny,two', /No column holds a number/], ['A,B\nx,1\nx,2', /own name/]])
    assert.throws(() => parseTable(text), reason, text);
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
test('server: other hosts and calls without the token are refused, and previews are sandboxed with no network', async () => {
  const s = await serve({ claude: { ask: null, via: null, label: 'x' }, dir: path.join(root, '.work/studio-server') });
  const call = (p, headers = {}, method = 'GET', body) => new Promise((ok, no) => { const r = http.request({ port: s.port, host: '127.0.0.1', path: p, method, headers }, res => { let t = ''; res.on('data', d => { t += d; }).on('end', () => ok({ status: res.statusCode, headers: res.headers, text: t })); }); r.on('error', no); r.end(body); });
  try {
    assert.equal((await call('/', { host: 'evil.example' })).status, 403);
    assert.equal((await call('/api/jobs', {}, 'POST', '{}')).status, 403);
    const refused = await call('/api/jobs', { 'x-studio-token': s.token }, 'POST', JSON.stringify({ goal: 'g', mode: 'claude' }));
    assert.equal(refused.status, 400); assert.match(refused.text, /Claude is not connected/);
    assert.equal((await call('/preview/../../package.json/A/1')).status, 404);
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
