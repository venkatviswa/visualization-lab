#!/usr/bin/env node
// A visual from a remote plan, made here. The planner on another computer (mcp/remote.mjs) says which forms to compare; this
// computer writes, builds, checks and scores them with the Studio's own engine and saves the course bundle.
// Usage: npm run from-plan -- --planner https://host/mcp --goal "what to explain" [--audience Architects] [--purpose process]
//          [--table data.csv] [--numbers point|comma] [--mode solo|quick] [--out folder]
//   VISLAB_PLANNER_TOKEN is the token the planner's owner gave you. It is sent to that planner and nowhere else.
// What goes to the planner: the goal, the audience, the kind of goal and whether it must work offline. The table, the drafted
// model, the code and the pictures stay here. What comes back is treated as a stranger's data: only the names of registered
// libraries are used, each is resolved again with this copy's own catalog, and the reasons are this copy's own words.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { keyword, read } from '../src/lab.mjs';
import { propose, validate } from '../src/planning.mjs';
import { rubricVersion } from '../kit/scoring.mjs';
import { AUDIENCES, PURPOSES } from './engine.mjs';

const LOCAL = ['127.0.0.1', 'localhost', '[::1]'];
export function plannerAddress(text) {
  let url; try { url = new URL(String(text || '').trim()); } catch { throw Error('Give the planner\'s full address, such as https://planner.example.org/mcp.'); }
  if (url.username || url.password) throw Error('Put the token in VISLAB_PLANNER_TOKEN, not in the address.');
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && LOCAL.includes(url.hostname))) throw Error('The planner needs an https address, so the token is not readable on the way.');
  return url;
}
// The one tool call, with a limit on how long it may take.
async function callPlanner(url, token, args, seconds = 30) {
  const [{ Client }, { StreamableHTTPClientTransport }] = await Promise.all([import('@modelcontextprotocol/sdk/client/index.js'), import('@modelcontextprotocol/sdk/client/streamableHttp.js')]);
  const client = new Client({ name: 'visualization-lab-host', version: read('package.json').version });
  // a redirect would carry the token to an address nobody named
  const transport = new StreamableHTTPClientTransport(url, { requestInit: { redirect: 'error', headers: token ? { Authorization: 'Bearer ' + token } : {} } });
  try {
    await client.connect(transport, { timeout: seconds * 1000 });
    const r = await client.callTool({ name: 'plan_bakeoff', arguments: args }, undefined, { timeout: seconds * 1000 });
    if (r.isError) throw Error(String(r.content?.[0]?.text || 'no reason given').slice(0, 200)); return r.structuredContent;
  } catch (e) { throw Error('The planner did not give a plan: ' + String(e.message).slice(0, 300)); }
  finally { await client.close().catch(() => {}); }
}
export const question = ({ goal, audience, purpose, offline = true, mode = 'solo' }, intent) => ({ mode, audience, ...(intent && { intent: purpose }), spec: { objective: goal }, constraints: { offline } });

// Pure: a remote answer against this copy's own catalog and plan. Nothing in it is trusted, and nothing it wrote is passed on.
export function adopt(remote, own) {
  if (!remote || typeof remote !== 'object' || !Array.isArray(remote.contenders)) throw Error('The planner\'s answer was not a plan.');
  const forms = [], refused = [], seen = new Set();
  for (const c of remote.contenders.slice(0, 3)) {
    const primary = c?.composition?.primary, name = typeof primary === 'string' ? primary.replace(/[^\w-]/g, '').slice(0, 30) : 'unnamed';
    const mine = own.contenders.find(x => x.composition.primary === primary && x.buildMode === 'preset'), checked = typeof primary === 'string' ? validate({ composition: primary }) : { valid: false };
    if (!checked.valid || checked.buildMode !== 'preset' || seen.has(primary)) { refused.push(name); continue; }
    seen.add(primary); const lib = read('kit/libraries.json').libraries.find(l => l.id === primary);
    forms.push({ lib: primary, form: mine?.composition.form || lib.name + ' visual', why: mine?.why || lib.purpose });
  }
  const names = p => (p.contenders || []).map(c => c?.composition?.primary).join();
  return { forms, refused, sameAsHere: names(remote) === names(own), rubric: remote.judging ? remote.judging.rubricVersion === rubricVersion : null };
}
// ask replaces the network in tests.
export async function planFrom(address, token, request, { ask = callPlanner } = {}) {
  const url = plannerAddress(address), advise = async r => keyword(r);
  let args = question(request), remote = await ask(url, token, args);
  // When the words name no kind of goal, the chosen one decides, as in Direct mode.
  if (!remote?.contenders?.length && request.purpose) remote = await ask(url, token, args = question(request, true));
  const plan = adopt(remote, await propose(advise, args));
  if (!plan.forms.length) throw Error(plan.refused.length ? 'The planner named nothing this copy can draw: ' + plan.refused.join(', ') : 'The planner has no form for this goal. Say what the learner should follow, or give --purpose.');
  return { ...plan, by: url.host };
}
// The whole run: plan there, everything else here. Returns the project and the bundle of the best version.
export async function make(engine, { address, token, ...request }, options) {
  const plan = await planFrom(address, token, request, options), job = engine.create({ goal: request.goal, audience: request.audience, purpose: request.purpose, table: request.table, numbers: request.numbers, offline: request.offline ?? true, accessible: true }, { plan });
  await job.finished;
  const passed = job.candidates.filter(c => engine.current(c)?.pass), scored = passed.filter(c => c.score).sort((a, b) => b.score.total - a.score.total);
  if (!passed.length) throw Error(job.error || 'No version passed its checks: ' + job.candidates.map(c => c.id + ' ' + c.error).join('; '));
  const pick = job.bestFit || (scored[0] || passed[0]).id; engine.choose(job.id, pick);
  return { job, pick, bundle: await engine.output(job.id, pick, 'bundle') };
}

export async function main(args) {
  const opt = (name, or) => { const i = args.indexOf('--' + name); return i < 0 ? or : args[i + 1]; };
  const goal = opt('goal'), audience = opt('audience', AUDIENCES[0]), purpose = opt('purpose'), mode = opt('mode', 'solo'), table = opt('table');
  if (!goal || !opt('planner')) throw Error('Give --planner <address> and --goal "what to explain".');
  if (!AUDIENCES.includes(audience)) throw Error('--audience is one of: ' + AUDIENCES.join(', '));
  if (purpose && !Object.hasOwn(PURPOSES, purpose)) throw Error('--purpose is one of: ' + Object.keys(PURPOSES).join(', '));
  if (!['solo', 'quick'].includes(mode)) throw Error('--mode is solo (three forms, compared) or quick (one).');
  const [{ connect }, { createEngine }, { command }] = await Promise.all([import('./claude.mjs'), import('./engine.mjs'), import('../src/home.mjs')]);
  const claude = connect(); if (!claude.ask) throw Error(claude.label + ' The planner only plans; writing the versions needs Claude on this computer.');
  const engine = createEngine({ ask: claude.ask }), stop = () => { engine.stopAll(); process.exit(1); }; process.once('SIGINT', stop);
  const { job, pick, bundle } = await make(engine, { address: opt('planner'), token: process.env.VISLAB_PLANNER_TOKEN, goal, audience, purpose, mode, table: table && fs.readFileSync(table, 'utf8'), numbers: opt('numbers') });
  const out = path.resolve(opt('out', '.')); fs.mkdirSync(out, { recursive: true }); const to = path.join(out, bundle.name); fs.copyFileSync(bundle.file, to);
  for (const c of job.candidates) console.log(`${c.id}  ${c.libName}, ${c.form}: ${c.status === 'ready' ? 'passed' : 'failed (' + c.error + ')'}${c.score ? ', ' + c.score.total + ' of 100' : ''}${c.id === pick ? '  <- saved' : ''}`);
  if (!job.plan.sameAsHere) console.log('This copy would have planned other forms than the planner did.');
  if (job.plan.refused.length) console.log('Left out, not in this copy: ' + job.plan.refused.join(', '));
  console.log('Course bundle: ' + to + '\nTo refine it: ' + command('studio') + ', then #refine/' + job.id + '/' + pick);
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) await main(process.argv.slice(2)).catch(e => { console.error(e.message); process.exitCode = 1; });
