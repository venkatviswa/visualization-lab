// The remote planner over the real protocol: a client on Streamable HTTP gets the plans the local server gives over stdio.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { serve } from '../../mcp/remote.mjs';
import { PLANNING } from '../../mcp/names.mjs';
import { planFrom } from '../../studio/planned.mjs';
import { read } from '../../src/lab.mjs';

test('Streamable HTTP: the nine planning tools and no other, the same plans as stdio, and nothing without a token', { timeout: 120000 }, async t => {
  const lines = [], planner = await serve({ env: {}, log: l => lines.push(l), perMinute: 10000 }); t.after(() => planner.close());
  const remote = new Client({ name: 'far', version: '1' }), local = new Client({ name: 'near', version: '1' }); t.after(() => Promise.all([remote.close(), local.close()]));
  await assert.rejects(new Client({ name: 'no', version: '1' }).connect(new StreamableHTTPClientTransport(new URL(planner.url))), /401|token/i);
  await remote.connect(new StreamableHTTPClientTransport(new URL(planner.url), { requestInit: { headers: { Authorization: 'Bearer ' + planner.token } } }));
  await local.connect(new StdioClientTransport({ command: process.execPath, args: [fileURLToPath(new URL('../../mcp/server.mjs', import.meta.url))], env: { VISLAB_MODE: 'keyword' } }));
  const [far, near] = [(await remote.listTools()).tools, (await local.listTools()).tools];
  assert.deepEqual(far.map(x => x.name), PLANNING); assert.ok(far.every(x => x.annotations.readOnlyHint));
  assert.deepEqual(far, near.filter(x => PLANNING.includes(x.name)), 'one contract for both');
  const both = async (name, args) => { const [a, b] = await Promise.all([remote, local].map(c => c.callTool({ name, arguments: args }))); assert.deepEqual(a, b, name + ' ' + JSON.stringify(args)); return a; };
  for (const intent of Object.keys(read('src/concepts.json'))) for (const mode of ['quick', 'solo', 'composite', 'hybrid'])
    await both('plan_bakeoff', { intent, mode, audience: 'Architects', spec: { objective: 'Explain it' }, constraints: { offline: true } });
  await both('recommend_visualization', { goal: 'Explain API calls' }); await both('recommend_composition', { goal: 'Explain service boundaries' }); await both('validate_composition', { composition: { primary: 'svg', layout: 'nope' } });
  await both('list_libraries', {}); await both('get_library', { id: 'svg' }); await both('compare_libraries', { a: 'story', b: 'mermaid' }); await both('search_gallery', { query: 'OAuth' }); await both('get_composition_examples', { components: ['d3'], limit: 2 });
  // What only a computer of your own may do is not there to call, and code is not a field.
  for (const name of ['open_studio', 'show_comparison']) { const r = await remote.callTool({ name, arguments: {} }).catch(e => ({ isError: true, content: [{ text: e.message }] })); assert.ok(r.isError, name); }
  assert.ok((await both('plan_bakeoff', { spec: { objective: 'x', modelCode: 'unsafe' } })).isError); assert.ok((await both('compare_libraries', { a: 'svg', b: 'svg' })).isError);
  assert.ok(lines.some(l => l.caller === 'local' && l.call === 'plan_bakeoff' && l.status === 200)); assert.doesNotMatch(JSON.stringify(lines), /Explain/);
  const plan = await planFrom(planner.url, planner.token, { goal: 'Explain how a request is handled step by step', audience: 'Architects', purpose: 'process' });
  assert.deepEqual([plan.sameAsHere, plan.rubric, plan.refused, plan.forms.length], [true, true, [], 3]);
  await assert.rejects(planFrom(planner.url, 'x'.repeat(32), { goal: 'Explain it' }), /did not give a plan/);
});
test('Streamable HTTP: a planner told to use a local model never does', async t => {
  const planner = await serve({ env: { VISLAB_MODE: 'semantic', VISLAB_MODEL: 'any', VISLAB_PORT: '1' } }); t.after(() => planner.close());
  const c = new Client({ name: 'far', version: '1' }); t.after(() => c.close()); await c.connect(new StreamableHTTPClientTransport(new URL(planner.url), { requestInit: { headers: { Authorization: 'Bearer ' + planner.token } } }));
  const r = await c.callTool({ name: 'recommend_visualization', arguments: { goal: 'Explain API calls' } }); assert.ok(!r.isError); assert.equal(r.structuredContent.retrieval, undefined);
});
