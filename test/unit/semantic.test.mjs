import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { createAdvisor, configuredAdvisor } from '../../src/semantic.mjs';
import { ollama } from '../../src/ollama.mjs';
import { keyword } from '../../src/lab.mjs';

const request = { goal: 'Where did my paycheck disappear?' };
const fixture = texts => texts.map(t => t.includes('income') || t === request.goal ? [3, 0] : [0, 1]);
test('local HTTP contract, lazy batch cache, explicit override and no redirects', async t => {
  const calls = [];
  const server = createServer(async (req, res) => {
    let raw = '';
    for await (const chunk of req) raw += chunk;
    const { input, model } = JSON.parse(raw);
    calls.push([req.url, model, input.length]);
    if (input[0] === 'redirect') return res.writeHead(302, { location: '/other' }).end();
    res.end(JSON.stringify({ model, embeddings: fixture(input) }));
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => { server.closeAllConnections(); server.close(); });
  const advise = configuredAdvisor({ VISLAB_MODE: 'semantic', VISLAB_PORT: String(server.address().port) });
  assert.equal((await advise({ ...request, intent: 'math' })).intent, 'math');
  assert.equal(calls.length, 0);
  const results = await Promise.all([advise(request), advise(request)]);
  assert.ok(results.every(r => r.intent === 'volume' && r.retrieval.used === 'semantic'));
  assert.deepEqual(calls.map(c => c[2]), [24, 1, 1]);
  assert.deepEqual(calls[0].slice(0, 2), ['/api/embed', 'granite-embedding:30m']);
  assert.equal((await advise({goal:'redirect'})).retrieval.warning, 'embeddings_unavailable');
  assert.ok(calls.every(c => c[0] === '/api/embed'));
});

test('reject non-local port injection and malformed settings', () => {
  assert.throws(() => ollama({ port: '1@example.org' }));
  assert.throws(() => configuredAdvisor({ VISLAB_MODE: 'typo' }));
  assert.throws(() => configuredAdvisor({ VISLAB_THRESHOLD: 'NaN' }));
});
test('invalid vectors and outages fall back without caching failures', async () => {
  for (const bad of [[], [0, 0], [NaN], null]) {
    let first = true;
    const provider = { embed: async texts => {
      if (!first) return fixture(texts);
      first = false;
      if (!bad) throw new Error('network failure');
      return texts.map(() => bad);
    }};
    const advise = createAdvisor({ provider, mode: 'semantic' });
    const { retrieval, ...actual } = await advise(request);
    assert.equal(retrieval.used, 'keyword');
    assert.deepEqual(actual, keyword(request));
    assert.equal((await advise(request)).intent, 'volume');
  }
});
test('weak semantic evidence asks for clarification', async () => {
  const provider = { embed: async texts => texts.map(() => texts.length === 1 ? [0,1] : [1,0]) };
  assert.ok((await createAdvisor({ provider, mode: 'semantic' })(request)).question);
});
