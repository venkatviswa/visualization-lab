import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { keyword, search, read } from '../../src/lab.mjs';

test('the gallery resolves both built-in examples and standalone lessons', () => {
  for (const slug of read('gallery/gallery.json').order) {
    const match = search({ query: slug }).lessons.find(l => l.slug === slug);
    assert.ok(match?.title && match.goal && match.libraries.length, slug);
  }
});

test('stdio negotiation, discovery, all ten tools and recovery from invalid calls', { timeout: 20000 }, async t => {
  const client = new Client({ name: 'lab-test', version: '1' });
  t.after(() => client.close());
  await client.connect(new StdioClientTransport({ command: process.execPath, cwd: tmpdir(),
    args: [fileURLToPath(new URL('../../mcp/server.mjs', import.meta.url))], env: { VISLAB_MODE: 'keyword', VISLAB_STUDIO_CLAUDE: 'off' } }));
  const { tools } = await client.listTools();
  assert.equal(tools.length, 10);
  assert.deepEqual(tools.filter(tool => !tool.annotations.readOnlyHint).map(tool => tool.name), ['open_studio']);
  assert.ok(tools.every(tool => !tool.annotations.destructiveHint));
  async function call(name, args = {}, fail = false) {
    const r = await client.callTool({ name, arguments: args });
    assert.equal(Boolean(r.isError), fail, r.content[0].text);
    if (!fail) assert.deepEqual(JSON.parse(r.content[0].text), r.structuredContent);
    return r.structuredContent;
  }
  assert.equal((await call('list_libraries')).libraries.length, 15);
  await call('get_library', { id: 'bogus' }, true);
  assert.equal((await call('get_library', { id: 'svg' })).id, 'svg');
  await call('compare_libraries', { a: 'svg', b: 'svg' }, true);
  assert.ok((await call('compare_libraries', { a: 'story', b: 'mermaid' })).comparison);
  assert.equal((await call('compare_libraries', { a: 'svg', b: 'three' })).comparison, null);
  const result = await call('search_gallery', { query: 'OAuth', libraryId: 'mermaid', limit: 1 });
  assert.equal(result.lessons[0].slug, 'oauth-sign-in');
  await call('recommend_visualization', { goal: ' ', topK: 7 }, true);
  const args = { goal: 'Explain API calls', dimension: '2D' };
  assert.deepEqual(await call('recommend_visualization', args), keyword(args));
  for (const intent of Object.keys(read('src/concepts.json'))) {
    const req = { goal: 'example', intent };
    assert.deepEqual(await call('recommend_visualization', req), keyword(req));
    const r = await call('recommend_composition', req);
    assert.equal(r.intent, intent);
    assert.equal(r.recommendations.length, 3);
    for (const candidate of r.recommendations) {
      const check = await call('validate_composition', { composition: candidate.composition });
      assert.ok(check.valid);
      assert.deepEqual(check.scripts, candidate.scripts);
    }
  }
  const invalid = await call('validate_composition', { composition: { primary: 'svg', layout: 'not-installed' } });
  assert.deepEqual(invalid.missing, ['not-installed']);
  assert.ok(invalid.fixes.length && !invalid.valid);
  assert.equal((await call('validate_composition', { composition: { primary: 'p5', layout: 'd3-cloud' } })).valid, false);
  await call('validate_composition', { composition: { primary: 'svg', url: 'external' } }, true);
  const spec = { objective: 'Explain service boundaries', controls: ['service'] };
  const plan = await call('plan_bakeoff', { spec, mode: 'hybrid', constraints: { offline: true } });
  assert.deepEqual(plan.contenders.map(c => c.buildMode), ['preset','composite','preset']);
  assert.equal(plan.contenders[1].composition.layout, 'elkjs');
  assert.ok(plan.contenders[1].extraScripts.some(s => s.startsWith('elkjs@')));
  const refs = await call('get_composition_examples', { components: ['reactflow','elkjs'] });
  assert.equal(refs.examples[0].slug, 'provider-delivery');
  assert.equal((await call('validate_composition', { composition: { primary: 'svg', layout: 'elkjs' } })).valid, false);
  assert.equal(plan.judging.rubric.length, 8);
  assert.ok(plan.checks.includes('network disabled'));
  assert.deepEqual((await call('plan_bakeoff', { spec, constraints: { dimension: '3D' } })).contenders, []);
  assert.equal((await call('plan_bakeoff', { spec })).mode, 'solo');
  await call('plan_bakeoff', { spec: { ...spec, modelCode: 'unsafe' } }, true);
  await call('get_composition_examples', {}, true);
  const gallery = await call('get_composition_examples', { components: ['d3'], limit: 2 });
  assert.equal(gallery.examples.length, 2);
  assert.ok(gallery.examples.every(e => e.source.endsWith('.js') && typeof e.verified === 'boolean'));
  // Two calls at once start one Studio; it answers on this computer and the protocol goes on working beside it.
  const [first, second] = await Promise.all([call('open_studio'), call('open_studio')]);
  assert.match(first.url, /^http:\/\/localhost:\d+\/$/);
  assert.deepEqual([first.alreadyRunning, second.alreadyRunning, second.url], [false, true, first.url]);
  assert.deepEqual([first.browserOpened, first.modes], [false, { direct: true, claude: false }]);
  assert.match(await (await fetch(first.url)).text(), /<title>Visualization Studio<\/title>/);
  await call('open_studio', { port: 1 }, true);
  assert.equal((await call('list_libraries')).libraries.length, 15);
  await client.close();
  await assert.rejects(fetch(first.url), 'the Studio stops with the server');
});
