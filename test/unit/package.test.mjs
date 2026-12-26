// The installable package, used the way someone without a checkout uses it: packed, unpacked in an empty folder and driven through
// its own command. Only node_modules is borrowed from here, and the import test holds the declared dependencies to what is used.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { builtinModules } from 'node:module';
import { spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { chromium } from 'playwright';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { root, read, json } from '../helpers.mjs';
import { places, command } from '../../src/home.mjs';
import { fetchLibraries } from '../../scripts/libfiles.mjs';

let tmp, pkg, files, env;
before(() => {
  tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'vislab-pack-')));
  // npm test has just built dist/, so the prepack build is skipped: other test files read dist/ at the same time
  const r = spawnSync('npm', ['pack', '--json', '--ignore-scripts', '--pack-destination', tmp], { cwd: root, encoding: 'utf8', shell: process.platform === 'win32' });
  assert.equal(r.status, 0, r.stderr);
  const [out] = JSON.parse(r.stdout); files = out.files.map(f => f.path);
  assert.equal(spawnSync('tar', ['xzf', out.filename], { cwd: tmp }).status, 0);
  pkg = path.join(tmp, 'package'); fs.symlinkSync(path.join(root, 'node_modules'), path.join(tmp, 'node_modules'), 'junction');
  const bin = path.join(tmp, 'bin'); fs.mkdirSync(bin); fs.mkdirSync(path.join(tmp, 'elsewhere'));
  fs.symlinkSync(path.join(pkg, json('package.json').bin['visualization-lab']), path.join(bin, 'visualization-lab'));   // as npm install -g does
  env = { PATH: bin + path.delimiter + process.env.PATH, HOME: path.join(tmp, 'home'), VISLAB_STUDIO_CLAUDE: 'off',
    // the browser that is already installed, which Playwright would otherwise look for in the new home folder
    PLAYWRIGHT_BROWSERS_PATH: chromium.executablePath().split(path.sep + 'chromium')[0], ...(process.env.CHROMIUM_PATH && { CHROMIUM_PATH: process.env.CHROMIUM_PATH }) };
  if (fs.existsSync(path.join(root, '.cdn'))) { fs.mkdirSync(path.join(tmp, 'home/.visualization-lab'), { recursive: true }); fs.symlinkSync(path.join(root, '.cdn'), path.join(tmp, 'home/.visualization-lab/lib')); }
});
after(() => fs.rmSync(tmp, { recursive: true, force: true }));

async function connect(t, { command, args, env: extra = {} }) {
  const client = new Client({ name: 'package-test', version: '1' }); t.after(() => client.close());
  await client.connect(new StdioClientTransport({ command, args, cwd: path.join(tmp, 'elsewhere'), env: { ...env, ...extra } }));
  return { client, call: async (name, args = {}) => { const r = await client.callTool({ name, arguments: args }); assert.ok(!r.isError, r.content[0].text); return r.structuredContent; } };
}
const MCP = { command: 'visualization-lab', args: ['mcp'] };

test('package: carries what it runs on and passes on no library file, test or page source', () => {
  for (const f of ['bin/vislab.mjs', 'mcp/server.mjs', 'mcp/compare.html', 'studio/index.html', 'studio/app.js', 'studio/studio.css', 'dist/generator.mjs', 'kit/template.html', 'kit/libraries.json', 'gallery/gallery.json', 'src/concepts.json', 'README.md', 'LICENSE', 'THIRD-PARTY-NOTICES.md', 'docs/v0.30.md'])
    assert.ok(files.includes(f), f + ' is missing');
  assert.deepEqual(files.filter(f => /(^|\/)(lib|vendor|test|node_modules|\.cdn|\.work)\/|\.min\.js$|vislab\.html$/.test(f)), []);
  assert.deepEqual(files.filter(f => f.startsWith('dist/')), ['dist/generator.mjs']);
  for (const slug of json('gallery/gallery.json').order) if (!json('gallery/gallery.json').refs[slug]) assert.ok(files.includes('gallery/items/' + slug + '/meta.json'), slug);
});

test('package: every import is a file in it, a declared dependency or part of Node', () => {
  const deps = Object.keys(json('package.json').dependencies);
  for (const f of files.filter(f => f.endsWith('.mjs'))) for (const [, a, b, c] of read(f).matchAll(/^import (?:[^'"`]*? from )?'([^']+)'|import\('([^']+)'\)|import\("([^"]+)"\)/gm)) {
    const id = a || b || c;
    if (id.startsWith('.')) assert.ok(files.includes(path.posix.join(path.posix.dirname(f), id)), f + ' imports ' + id);
    else assert.ok(id.startsWith('node:') || builtinModules.includes(id) || deps.some(d => id === d || id.startsWith(d + '/')), f + ' imports ' + id);
  }
});

test('package: the client configurations in the guide start it, with every tool, the catalog and the gallery', { timeout: 60000 }, async t => {
  const guide = read('docs/v0.30.md'), block = lang => guide.match(new RegExp('```' + lang + '\\n([\\s\\S]*?)```'))[1];
  const [server] = Object.values(JSON.parse(block('json')).mcpServers), toml = block('toml');
  const codex = { command: JSON.parse(toml.match(/^command = (.*)$/m)[1]), args: JSON.parse(toml.match(/^args = (.*)$/m)[1]) };
  const [cmd, ...args] = guide.match(/claude mcp add .* -- (.*)/)[1].split(' ');
  for (const config of [server, codex, { command: cmd, args }, { command: process.execPath, args: [path.join(pkg, 'bin/vislab.mjs'), 'mcp'] }]) {
    const { client, call } = await connect(t, config);
    assert.equal(client.getServerVersion().version, json('package.json').version);
    assert.equal((await client.listTools()).tools.length, 11);
    assert.equal((await call('list_libraries')).libraries.length, 15);
    const { lessons } = await call('search_gallery', { query: 'OAuth' });
    assert.ok(fs.existsSync(path.join(pkg, lessons[0].path)), 'the path it names is in the package');
  }
  const { call } = await connect(t, MCP);
  assert.equal((await call('recommend_composition', { goal: 'Trace OAuth API calls' })).recommendations.length, 3);
  assert.ok((await call('validate_composition', { composition: { primary: 'reactflow', layout: 'elkjs' } })).valid);
  assert.equal((await call('plan_bakeoff', { spec: { objective: 'Explain service boundaries' } , intent: 'architecture' })).contenders.length, 3);
  const { examples } = await call('get_composition_examples', { components: ['reactflow', 'elkjs'] });
  assert.ok(fs.existsSync(path.join(pkg, examples[0].source)));
});

test('package: with a local model set but not running, ranking falls back to keywords and says so', { timeout: 30000 }, async t => {
  const { call } = await connect(t, { ...MCP, env: { VISLAB_MODE: 'hybrid', VISLAB_MODEL: 'granite-embedding:30m', VISLAB_PORT: '9' } });
  const r = await call('recommend_visualization', { goal: 'Trace OAuth API calls' });
  assert.deepEqual([r.retrieval.used, r.retrieval.warning, r.recommendations.length], ['keyword', 'embeddings_unavailable', 3]);
});

test('package: open_studio starts the Studio, which builds and checks a visual, keeps it in the home folder and ends with the client', { timeout: 180000 }, async t => {
  const { client, call } = await connect(t, MCP), studio = await call('open_studio');
  assert.equal(studio.projects, path.join(tmp, 'home/.visualization-lab/studio'));
  const page = await (await fetch(studio.url)).text(), token = page.match(/token&#34;:&#34;([0-9a-f]{48})/)[1];
  const api = async (p, data) => { const r = await fetch(studio.url + 'api/jobs' + p, { method: data ? 'POST' : 'GET', headers: { 'x-studio-token': token }, body: data && JSON.stringify(data) }); assert.equal(r.status, 200, await r.clone().text()); return r; };
  let job = await (await api('', { mode: 'direct', goal: 'Compare outcomes', purpose: 'trend', alternatives: 1, offline: true, table: 'Outcome,Records\nLoaded,1846\nDuplicates,116' })).json();
  while (job.status === 'working') { await new Promise(r => setTimeout(r, 500)); job = await (await api('/' + job.id)).json(); }
  assert.deepEqual([job.status, job.candidates[0].status, job.candidates[0].error], ['done', 'ready', '']);
  assert.match(await (await api('/' + job.id + '/save/A?format=html')).text(), /1846/);
  assert.ok(fs.existsSync(path.join(studio.projects, job.id, 'job.json')));
  await client.close();
  await assert.rejects(fetch(studio.url), 'the Studio stops with the server');
  assert.ok(!fs.existsSync(path.join(pkg, '.work')), 'nothing is written into the package');
});

test('places: a checkout keeps things in itself, an installed package in the home folder, and VISLAB_HOME wins', () => {
  assert.deepEqual(places({}, true), { gallery: path.join(root, '.work/gallery'), projects: path.join(root, '.work/studio'), libraries: path.join(root, '.cdn') });
  assert.equal(places({}, false).projects, path.join(os.homedir(), '.visualization-lab/studio'));
  assert.equal(places({ VISLAB_HOME: tmp }, true).libraries, path.join(tmp, 'lib'));
  assert.deepEqual([places({ VISLAB_HOME: tmp }, true).gallery, places({ VISLAB_HOME: tmp, VISLAB_GALLERY: '/team/visuals' }, false).gallery], [path.join(tmp, 'gallery'), path.resolve('/team/visuals')]);
  assert.deepEqual([command('studio', true), command('studio', false)], ['npm run studio', 'visualization-lab studio']);
});

test('setup: library files are downloaded once, and a failed one is counted and leaves nothing behind', async () => {
  const out = path.join(tmp, 'libs'), web = createServer((q, r) => q.url === '/a@1/a.js' ? r.end('A') : r.writeHead(404).end());
  await new Promise(done => web.listen(0, '127.0.0.1', done));
  const get = () => fetchLibraries(['a@1/a.js', 'b@1/b.js'], out, { base: `http://127.0.0.1:${web.address().port}/` });
  try { assert.deepEqual([await get(), await get()], [{ fetched: 1, present: 0, failed: 1 }, { fetched: 0, present: 1, failed: 1 }]); } finally { web.close(); }
  assert.equal(fs.readFileSync(path.join(out, 'a@1/a.js'), 'utf8'), 'A');
  assert.deepEqual(fs.readdirSync(path.join(out, 'b@1')), []);
});
