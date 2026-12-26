// How the Studio reaches Claude. Claude is the only model. Two ways in, each with the user's own credentials:
//   cli  the `claude` command already signed in on this computer (subscription, Console, Bedrock, Vertex: whatever it uses)
//   api  ANTHROPIC_API_KEY, straight to the Messages API
// VISLAB_STUDIO_CLAUDE=cli|api|off chooses; without it the command is used when it is installed, then the key.
// VISLAB_STUDIO_MODEL names a model; without it the command uses its own default.
// VISLAB_STUDIO_TIMEOUT is how many seconds one answer may take (600).
// ask(prompt, images, signal, used) returns the reply's text. No tools are given: the prompt goes out, text comes back.
// used, when given, is called with what the answer took: { input, output } tokens, and { usd } when Claude Code names a price.
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const SYSTEM = 'You answer one request from Visualization Studio. Reply with exactly the JSON object it asks for and nothing else.';
const API_MODEL = 'claude-sonnet-5-6';
const content = (prompt, images) => [...images.map(f => ({ type: 'image', source: { type: 'base64', media_type: 'image/png', data: fs.readFileSync(f).toString('base64') } })), { type: 'text', text: prompt }];

// One answer ends when it arrives, when the person stops it, or when the time is up.
const limited = (ask, seconds) => async (prompt, images, signal, used) => {
  const ctl = new AbortController(), stop = () => ctl.abort(); let late = false;
  const timer = setTimeout(() => { late = true; stop(); }, seconds * 1000);
  if (signal?.aborted) stop(); signal?.addEventListener('abort', stop);
  try { return await ask(prompt, images, ctl.signal, used); }
  catch (e) { throw late ? Error('Claude did not answer within ' + (seconds < 60 ? seconds + ' seconds' : Math.round(seconds / 60) + ' minutes') + ', so this was stopped. Try again.') : e; }
  finally { clearTimeout(timer); signal?.removeEventListener('abort', stop); }
};

export function connect(env = process.env, command = env.VISLAB_STUDIO_COMMAND || 'claude') {
  const want = env.VISLAB_STUDIO_CLAUDE, model = env.VISLAB_STUDIO_MODEL, seconds = Number(env.VISLAB_STUDIO_TIMEOUT) > 0 ? Number(env.VISLAB_STUDIO_TIMEOUT) : 600;
  const hasCli = () => spawnSync(command, ['--version'], { env, stdio: 'ignore', timeout: 20000 }).status === 0;
  if (want !== 'off' && want !== 'api' && hasCli()) return { via: 'cli', label: 'your Claude Code sign-in', ask: limited(cli(command, env, model), seconds) };
  if (want !== 'off' && want !== 'cli' && env.ANTHROPIC_API_KEY) return { via: 'api', label: 'your API key', ask: limited(api(env, model || API_MODEL), seconds) };
  return { via: null, label: 'Claude is not connected. Install Claude Code and sign in, or start the Studio with ANTHROPIC_API_KEY set.', ask: null };
}

// Tokens read from or written to the prompt cache are input too.
const count = (u = {}) => ({ input: (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0), output: u.output_tokens || 0 });
const cli = (command, env, model) => (prompt, images = [], signal, used) => new Promise((resolve, reject) => {
  // An empty folder, so no project instructions are picked up; user settings stay, since they can hold the sign-in (Bedrock, for one).
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-claude-'));
  const args = ['-p', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose', '--tools', '', '--strict-mcp-config',
    '--setting-sources', 'user', '--no-session-persistence', '--system-prompt', SYSTEM, ...(model ? ['--model', model] : [])];
  const p = spawn(command, args, { cwd, env, signal, stdio: ['pipe', 'pipe', 'pipe'] });
  let out = '', err = '';
  p.stdout.on('data', d => { out += d; }); p.stderr.on('data', d => { err += d; });
  const done = f => { fs.rmSync(cwd, { recursive: true, force: true }); f(); };
  p.on('error', e => done(() => reject(e)));
  p.on('close', () => done(() => {
    const result = out.split('\n').filter(l => l.startsWith('{')).map(l => { try { return JSON.parse(l); } catch { return {}; } }).findLast(m => m.type === 'result');
    if (result?.usage) used?.({ ...count(result.usage), ...(Number.isFinite(result.total_cost_usd) && { usd: result.total_cost_usd }) });
    if (result && !result.is_error && typeof result.result === 'string') resolve(result.result);
    else reject(Error('Claude Code did not answer: ' + String(result?.result || err.trim() || 'no result').slice(0, 300)));
  }));
  p.stdin.on('error', () => {});
  p.stdin.end(JSON.stringify({ type: 'user', message: { role: 'user', content: content(prompt, images) } }) + '\n');
});

const api = (env, model) => async (prompt, images = [], signal, used) => {
  for (let attempt = 0; ; attempt++) {
    const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', signal,
      headers: { 'content-type': 'application/json', 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model, max_tokens: 16000, system: SYSTEM, messages: [{ role: 'user', content: content(prompt, images) }] }) });
    if (r.ok) { const m = await r.json(); used?.(count(m.usage)); return m.content.filter(c => c.type === 'text').map(c => c.text).join(''); }
    if (attempt >= 2 || ![429, 500, 529].includes(r.status)) throw Error('Anthropic API ' + r.status + ': ' + (await r.text()).slice(0, 200));
    await sleep(4000 * (attempt + 1), null, { signal });
  }
};
