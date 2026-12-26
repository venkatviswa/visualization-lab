// The remote planner: the nine planning tools over Streamable HTTP, for a client on another computer. A pilot to run and try;
// nothing in this repository hosts it.
// Usage: npm run planner [-- --port 8791] [--host 127.0.0.1], or visualization-lab planner
//   VISLAB_PLANNER_TOKENS   who may call: "anna:<token>,ben:<token>", 24 characters or more each. Without it one token is made
//                           for this run and printed, which is allowed on this computer only.
//   VISLAB_PLANNER_HOSTS    the public host names it answers to, for a copy behind a proxy
//   VISLAB_PLANNER_ORIGINS  web pages that may call it from a browser. None by default.
//   VISLAB_PLANNER_MINUTE, VISLAB_PLANNER_DAY   calls a token may make: 60 a minute, 2,000 a day
// It only plans. Building, checking and scoring stay with the caller (studio/planned.mjs). It uses the keyword match and nothing
// else: no model, no embedding service, no setting that would send a caller's words to one. It keeps no session and no words: the log
// line of a call has the caller's name, the tool, the sizes and the time.
import http from 'node:http';
import path from 'node:path';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { keyword, read } from '../src/lab.mjs';
import { PLANNING } from './names.mjs';

export const PORT = 8791, MAX_BODY = 64 * 1024;
const LOCAL = ['127.0.0.1', '::1', 'localhost'], list = s => String(s || '').split(',').map(x => x.trim()).filter(Boolean);
const digest = s => createHash('sha256').update(s).digest(), positive = (v, or) => Number(v) > 0 ? Number(v) : or;

// Who may call, from the environment. A public address without tokens of its own is refused, not opened.
export function settings(env = process.env, host = '127.0.0.1') {
  const callers = list(env.VISLAB_PLANNER_TOKENS).map(pair => {
    const at = pair.indexOf(':'), name = pair.slice(0, at), token = pair.slice(at + 1);
    if (at < 1 || !/^[\w-]{1,40}$/.test(name)) throw Error('VISLAB_PLANNER_TOKENS needs name:token pairs, separated by commas.');
    if (!/^[\x21-\x7e]{24,200}$/.test(token)) throw Error('The token of ' + name + ' needs 24 to 200 characters and no spaces.');
    return { name, token };
  });
  if (new Set(callers.map(c => c.name)).size !== callers.length || new Set(callers.map(c => c.token)).size !== callers.length) throw Error('Each caller needs a name and a token of its own.');
  const hosts = list(env.VISLAB_PLANNER_HOSTS).map(h => h.toLowerCase());
  if (!LOCAL.includes(host) && !(callers.length && hosts.length)) throw Error('To listen beyond this computer, set VISLAB_PLANNER_TOKENS and VISLAB_PLANNER_HOSTS first.');
  const made = callers.length ? null : randomBytes(24).toString('base64url');
  return { callers: made ? [{ name: 'local', token: made }] : callers, made, hosts, origins: list(env.VISLAB_PLANNER_ORIGINS), perMinute: positive(env.VISLAB_PLANNER_MINUTE, 60), perDay: positive(env.VISLAB_PLANNER_DAY, 2000) };
}

// One protocol server per request, so no call can see another's.
async function answerWithSdk(req, res, body) {
  const [{ McpServer }, { StreamableHTTPServerTransport }, { planningTools }] = await Promise.all([import('@modelcontextprotocol/sdk/server/mcp.js'), import('@modelcontextprotocol/sdk/server/streamableHttp.js'), import('./tools.mjs')]);
  const server = new McpServer({ name: 'visualization-lab-planner', version: read('package.json').version }), transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  planningTools(server, async request => keyword(request));
  res.on('close', () => { transport.close(); server.close(); });
  await server.connect(transport); await transport.handleRequest(req, res, body);
}

// answer and now can be replaced in tests; everything before the protocol is decided here.
export function createPlanner({ callers, hosts = [], origins = [], perMinute = 60, perDay = 2000, busy = 8, log = () => {}, answer = answerWithSdk, now = Date.now }) {
  const known = callers.map(c => ({ name: c.name, digest: digest(c.token), calls: [], day: 0, today: 0 })); let open = 0;
  const caller = header => { const given = digest(/^Bearer ([\x21-\x7e]{1,200})$/.exec(header || '')?.[1] || ''); let found = null; for (const c of known) if (timingSafeEqual(c.digest, given)) found = c; return found; };
  // Counted before the work: a refused call costs next to nothing.
  const wait = c => {
    const t = now(), day = Math.floor(t / 86400000); if (c.day !== day) { c.day = day; c.today = 0; }
    c.calls = c.calls.filter(x => t - x < 60000);
    if (c.today >= perDay) return Math.ceil(((day + 1) * 86400000 - t) / 1000);
    if (c.calls.length >= perMinute) return Math.ceil((c.calls[0] + 60000 - t) / 1000);
    c.calls.push(t); c.today++; return 0;
  };
  const server = http.createServer({ requestTimeout: 15000, headersTimeout: 10000, connectionsCheckingInterval: 5000, maxHeaderSize: 8192 }, async (req, res) => {
    const say = (status, message, headers = {}) => { res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers }); res.end(JSON.stringify(status === 200 ? message : { jsonrpc: '2.0', id: null, error: { code: -32000, message } })); };
    const host = (req.headers.host || '').toLowerCase(), local = LOCAL.some(h => host === (h === '::1' ? '[::1]' : h) + ':' + server.address().port), url = req.url.split('?')[0];
    if (!local && !hosts.includes(host)) return say(403, 'This planner does not answer to that host name.');
    if (req.headers.origin && !origins.includes(req.headers.origin)) return say(403, 'This planner does not answer web pages.');
    if (url === '/health' && req.method === 'GET') return say(200, { ok: true, version: read('package.json').version });
    if (url !== '/mcp') return say(404, 'Not found. The planner is at /mcp.');
    const who = caller(req.headers.authorization);
    if (!who) return say(401, 'Send the token you were given as "Authorization: Bearer <token>".', { 'WWW-Authenticate': 'Bearer' });
    // No session, so there is no stream to open and nothing to end.
    if (req.method !== 'POST') return say(405, 'Only POST: this planner keeps no session.', { Allow: 'POST' });
    const seconds = wait(who); if (seconds) return say(429, 'Too many calls. Try again in ' + seconds + ' seconds.', { 'Retry-After': String(seconds) });
    if (open >= busy) return say(503, 'The planner is busy. Try again in a moment.', { 'Retry-After': '2' });
    open++; const t0 = now(); let size = 0, body, tool = '';
    res.on('close', () => { open--; log({ at: new Date(t0).toISOString(), caller: who.name, call: tool, status: res.statusCode, in: size, ms: now() - t0 }); });
    try {
      const text = await new Promise((resolve, reject) => {   // stops reading at the limit, whatever length the caller claimed
        const parts = []; req.on('data', d => { size += d.length; if (size > MAX_BODY) { req.pause(); resolve(null); } else parts.push(d); }); req.on('end', () => resolve(Buffer.concat(parts))); req.on('error', reject); req.on('aborted', () => reject(Error('gone')));
      });
      if (text === null) { res.on('finish', () => req.destroy()); return say(413, 'Too large. A plan needs 64 KB at most.', { Connection: 'close' }); }
      try { body = JSON.parse(text); } catch { return say(400, 'Expected JSON.'); }
      if (!body || typeof body !== 'object' || Array.isArray(body)) return say(400, 'Send one message at a time.');
      const name = body.method === 'tools/call' ? body.params?.name : body.method;
      tool = PLANNING.includes(name) || ['initialize', 'notifications/initialized', 'tools/list', 'ping'].includes(name) ? name : 'other';   // never a caller's own text in the log
      await answer(req, res, body);
    } catch { if (!res.headersSent) say(500, 'The planner failed on that call.'); else res.end(); }
  });
  return server;
}

export async function serve({ port = 0, host = '127.0.0.1', env = process.env, ...options } = {}) {
  const set = settings(env, host), server = createPlanner({ ...set, ...options });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, host, resolve); });
  return { url: `http://${host.includes(':') ? '[' + host + ']' : host}:${server.address().port}/mcp`, token: set.made, callers: set.callers.map(c => c.name), close: () => new Promise(done => { server.close(done); server.closeAllConnections(); }) };
}
export async function main(args) {
  const opt = (name, or) => { const i = args.indexOf(name); return i < 0 ? or : args[i + 1]; }, port = Number(opt('--port', PORT)), host = opt('--host', '127.0.0.1');
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw Error('--port needs a number up to 65535.');
  const p = await serve({ port, host, log: line => console.log(JSON.stringify(line)) }).catch(e => { throw e.code === 'EADDRINUSE' ? Error('Port ' + port + ' is in use. Choose another with --port.') : e; });
  console.log('Planner: ' + p.url + (p.token ? '\nToken for this run: ' + p.token : '\nCallers: ' + p.callers.join(', ')) + '\nNine planning tools, no model, nothing kept. Press Ctrl+C to stop.');
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) await main(process.argv.slice(2)).catch(e => { console.error(e.message); process.exitCode = 1; });
