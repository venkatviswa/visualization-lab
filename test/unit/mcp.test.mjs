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

test('stdio negotiation, discovery, all five tools and recovery from invalid calls', { timeout: 20000 }, async t => {
  const client = new Client({ name: 'lab-test', version: '1' });
  t.after(() => client.close());
  await client.connect(new StdioClientTransport({ command: process.execPath, cwd: tmpdir(),
    args: [fileURLToPath(new URL('../../mcp/server.mjs', import.meta.url))], env: { VISLAB_MODE: 'keyword' } }));
  const { tools } = await client.listTools();
  assert.equal(tools.length, 5);
  assert.ok(tools.every(tool => tool.annotations.readOnlyHint));
  async function call(name, args = {}, fail = false) {
    const r = await client.callTool({ name, arguments: args });
    assert.equal(Boolean(r.isError), fail, r.content[0].text);
    if (!fail) assert.deepEqual(JSON.parse(r.content[0].text), r.structuredContent);
    return r.structuredContent;
  }
  assert.equal((await call('list_libraries')).libraries.length, 13);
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
});
