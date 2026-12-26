#!/usr/bin/env node
// Visualization Studio: one command, one local page.
// Usage: npm run studio [-- --port 8790] [--no-open] in a checkout, visualization-lab studio [--port 8790] [--no-open] installed.
// The MCP server's open_studio tool starts the same page through start().
// Listens on this computer only. The page gets a random token and every API call must carry it, and the Host header must be
// ours, so another site open in the browser cannot drive it. Previews run generated code, so they are served sandboxed (their
// own origin, no network): they can draw, and cannot read the page around them, call the API or send anything out.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createEngine, THEMES, PURPOSES, AUDIENCES, PLACES, STYLES } from './engine.mjs';
import { connect } from './claude.mjs';
import { command, checkout } from '../src/home.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const PREVIEW = "sandbox allow-scripts; default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' data: blob:; style-src 'unsafe-inline' data:; font-src data:; img-src data: blob:; worker-src blob:; frame-ancestors 'self'";
const PAGE = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-src 'self'; form-action 'none'; base-uri 'none'";

export function serve({ port = 0, claude = connect(), ...options } = {}) {
  const engine = createEngine({ ask: claude.ask, ...options }), token = randomBytes(24).toString('hex');
  const body = req => new Promise((resolve, reject) => { let s = ''; req.on('data', d => { s += d; if (s.length > 200000) { reject(Error('Too large.')); req.destroy(); } }); req.on('end', () => { try { resolve(s ? JSON.parse(s) : {}); } catch { reject(Error('Expected JSON.')); } }); });
  // What the page needs to draw a job. Specs, code and prompts stay on this side.
  const view = j => ({ id: j.id, request: j.request, status: j.status, stage: j.stage, title: j.title, notice: j.notice, error: j.error, bestFit: j.bestFit, winner: j.winner, scoring: j.scoring, rankedBy: j.rankedBy,
    assumptions: j.spec?.assumptions || [], candidates: j.candidates.map(({ composition, revisions, ...c }) => ({ ...c, revisions: revisions.map(({ code, spec, problems, ...r }) => ({ ...r, title: spec.title, params: spec.params, problems: problems.split('\n').filter(Boolean) })) })) });
  const server = http.createServer(async (req, res) => {
    const send = (status, type, data, headers = {}) => { res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', ...headers }); res.end(data); };
    const json = (status, data) => send(status, 'application/json', JSON.stringify(data));
    const at = server.address().port;
    if (!['127.0.0.1:' + at, 'localhost:' + at].includes(req.headers.host)) return send(403, 'text/plain', 'This Studio only answers on this computer.');
    const url = new URL(req.url, 'http://localhost'), parts = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
    try {
      if (req.method === 'GET' && !parts.length) return send(200, 'text/html; charset=utf-8', fs.readFileSync(path.join(here, 'index.html'), 'utf8')
        .replace('{{BOOT}}', () => JSON.stringify({ token, claude: { ready: !!claude.ask, via: claude.via, label: claude.label }, gallery: engine.gallery, THEMES, PURPOSES, AUDIENCES, PLACES, STYLES }).replace(/[<&"]/g, c => '&#' + c.charCodeAt(0) + ';')), { 'Content-Security-Policy': PAGE });
      if (req.method === 'GET' && ['app.js', 'table.mjs', 'numbers.mjs', 'views.mjs', 'studio.css'].includes(parts[0]) && parts.length === 1) return send(200, parts[0] === 'studio.css' ? 'text/css' : 'text/javascript', fs.readFileSync(path.join(here, parts[0])));
      if (req.method === 'GET' && (parts[0] === 'preview' || parts[0] === 'shot')) {
        const job = engine.get(parts[1]), c = job?.candidates.find(x => x.id === parts[2]), rev = c?.revisions.find(r => r.n === Number(parts[3]));
        if (!rev) return send(404, 'text/plain', 'Not found');
        const base = c.id + '.' + rev.n, file = parts[0] === 'preview' ? path.join(engine.folder(job.id), base + '.html') : path.join(engine.folder(job.id), 'shots', base, parts[4] === 'phone' ? rev.phone : rev.shot);
        return send(200, parts[0] === 'preview' ? 'text/html; charset=utf-8' : 'image/png', fs.readFileSync(file), parts[0] === 'preview' ? { 'Content-Security-Policy': PREVIEW } : {});
      }
      if (parts[0] !== 'api') return send(404, 'text/plain', 'Not found');
      if (req.headers['x-studio-token'] !== token) return json(403, { error: 'Reload the Studio page.' });
      const [, , id, action, version] = parts;
      if (req.method === 'POST' && parts[1] === 'jobs' && !id) return json(200, view(engine.create(await body(req))));
      const job = parts[1] === 'jobs' && engine.get(id); if (!job) return json(404, { error: 'That project is not here any more.' });
      if (req.method === 'GET' && !action) return json(200, view(job));
      if (req.method === 'GET' && action === 'save') {
        const f = await engine.output(id, version, url.searchParams.get('format'), { address: url.searchParams.get('address') || '' });
        return send(200, f.type, fs.readFileSync(f.file), { 'Content-Disposition': 'attachment; filename="' + f.name + '"', 'X-File-Name': f.name });
      }
      if (req.method === 'GET' && action === 'review' && /^[0-9a-f]{10}$/.test(version || '')) return send(200, 'text/html', fs.readFileSync(path.join(path.dirname(engine.folder(id)), 'reviews', version, 'review.html')));
      if (req.method === 'POST') {
        const b = await body(req);
        if (action === 'stop') { engine.stop(id); return json(200, view(job)); }
        if (action === 'change') return json(200, view(engine.change(id, version, b)));
        if (action === 'restore') return json(200, view(engine.restore(id, version, b.revision)));
        if (action === 'review') { const { pack, dir } = engine.review(id); return json(200, { pack, dir, report: command('review') + (checkout ? ' --' : '') + ' report ' + dir }); }
        if (action === 'gallery') { const { folder, file, count, updated } = await engine.share(id, version); return json(200, { folder, index: file, address: pathToFileURL(file).href, count, updated }); }
        if (action === 'choose') return json(200, view(engine.choose(id, version)));
      }
      return json(404, { error: 'Unknown request.' });
    } catch (e) { return json(400, { error: e.message }); }
  });
  return new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, '127.0.0.1', () => resolve({ url: 'http://localhost:' + server.address().port + '/', port: server.address().port, token, claude, engine, close: () => new Promise(done => { engine.stopAll(); server.close(done); server.closeAllConnections(); }) })); });
}

export const PORT = 8790;
// The usual address when it is free, so a bookmark or an open tab works again after a restart; any free port when it is not.
export const start = options => serve({ port: PORT, ...options }).catch(e => { if (e.code !== 'EADDRINUSE') throw e; return serve(options); });
export const openBrowser = url => new Promise(resolve => {
  const [cmd, args] = process.platform === 'darwin' ? ['open', []] : process.platform === 'win32' ? ['cmd', ['/c', 'start', '']] : ['xdg-open', []];
  spawn(cmd, [...args, url], { stdio: 'ignore', detached: true }).on('error', () => resolve(false)).on('spawn', () => resolve(true)).unref();
});
export async function main(args) {
  const i = args.indexOf('--port'), port = i < 0 ? PORT : Number(args[i + 1]);
  if (!Number.isInteger(port) || port < 0 || port > 65535) { console.error('--port needs a number up to 65535.'); process.exit(1); }
  const claude = connect(), again = command('studio') + (checkout ? ' --' : '') + ' --port ' + (port < 65535 ? port + 1 : port - 1);
  const studio = await serve({ port, claude }).catch(e => { console.error(e.code === 'EADDRINUSE' ? 'Port ' + port + ' is in use. Try: ' + again : e.message); process.exit(1); });
  console.log('Visualization Studio: ' + studio.url + '\nClaude mode: ' + (claude.ask ? 'uses ' + claude.label : claude.label) + '\nDirect mode: ready, no model\nPress Ctrl+C to stop.');
  if (!args.includes('--no-open')) await openBrowser(studio.url);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main(process.argv.slice(2));
