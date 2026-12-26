// The Studio's comparison, for a chat: what show_comparison returns, and the page a client that renders MCP Apps draws it in.
// View only. It reads what the Studio saved on this computer; it builds, scores, refines and saves nothing.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

export const VIEW = 'ui://visualization-lab/comparison.html';
const PICTURE_LIMIT = 700000;   // bytes. Some clients refuse a result over about 1 MB, and base64 adds a third
const ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const current = c => c.revisions.find(r => r.n === c.current);
const job = (dir, id) => { try { return JSON.parse(fs.readFileSync(path.join(dir, id, 'job.json'), 'utf8')); } catch { return null; } };   // half-written or deleted meanwhile

// The Studio's projects on this computer that have versions, newest first.
export function projects(dir) {
  const ids = fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => ID.test(f)) : [];
  return ids.map(id => job(dir, id)).filter(j => j?.candidates?.length).sort((a, b) => b.at.localeCompare(a.at));
}
export function comparison(dir, { project, version } = {}) {
  const all = projects(dir), chosen = project ? all.find(j => j.id === project) : all[0];
  if (!all.length) throw Error('There is no comparison on this computer yet. Build one in the Studio first: open_studio starts it.');
  if (!chosen) throw Error('No such project. The newest are: ' + all.slice(0, 5).map(j => j.id + ' (' + j.title + ')').join(', '));
  const versions = chosen.candidates.map(c => {
    const r = current(c), done = ['ready', 'failed'].includes(c.status);
    return { id: c.id, form: c.form || 'Visual', library: c.libName, why: c.why, status: done ? c.status : 'in progress',
      from: { table: 'built from your table', example: 'verified example: ' + c.example, claude: c.fill && r?.input ? 'data by Claude, drawn by the Studio' : 'written by Claude' }[c.source],
      ...(r && { shows: r.status, revision: r.n, checks: { passed: r.checks.filter(k => k.pass).length, of: r.checks.filter(k => k.pass !== null).length, failed: r.checks.filter(k => k.pass === false).map(k => k.label) } }),
      ...(c.score && { score: { total: c.score.total, of: 100, why: c.score.why, ...(c.score.revision !== c.current && { ofRevision: c.score.revision }) } }),
      ...(done && c.error && { problem: c.error }), bestFit: chosen.bestFit === c.id, chosen: chosen.winner === c.id };
  });
  const data = { project: chosen.id, title: chosen.title, goal: chosen.request.goal, mode: chosen.request.mode, made: chosen.at,
    scoredBy: chosen.scoring?.by || null, notice: chosen.notice || '', versions,
    otherProjects: all.filter(j => j !== chosen).slice(0, 5).map(j => ({ project: j.id, title: j.title, made: j.at })) };
  if (!version) return { data };
  const c = chosen.candidates.find(x => x.id === version); if (!c) throw Error('No such version. This project has ' + versions.map(v => v.id).join(', ') + '.');
  data.versions = versions.filter(v => v.id === version);
  const r = current(c), shots = path.join(dir, chosen.id, 'shots', c.id + '.' + c.current);
  // the finished picture on a wide page, or the phone's when that one is too large to send
  const file = r && [r.shot, r.phone].map(f => path.join(shots, path.basename(f || ''))).find(f => fs.existsSync(f) && fs.statSync(f).isFile() && fs.statSync(f).size <= PICTURE_LIMIT);
  return { data, picture: file ? fs.readFileSync(file).toString('base64') : null };
}

// The page holds the official App class in the page itself, because a client's sandbox loads nothing from elsewhere.
// Its file ends in one export list; the page's own script needs a few names from it.
const NAMES = ['App', 'applyDocumentTheme', 'applyHostStyleVariables', 'applyHostFonts'];
export function withApp(html, bundle) {
  const at = bundle.lastIndexOf('export{'), names = Object.fromEntries(bundle.slice(at + 7, bundle.lastIndexOf('}')).split(',').map(s => s.trim().split(' as ').reverse()).map(([out, local = out]) => [out, local]));
  if (at < 0 || NAMES.some(n => !names[n])) throw Error('This version of @modelcontextprotocol/ext-apps is not the one the comparison was written for.');
  const code = bundle.slice(0, at) + '\nconst { ' + NAMES.join(', ') + ' } = { ' + NAMES.map(n => n + ': ' + names[n]).join(', ') + ' };';
  return html.replace('/*@APP@*/', () => '{\n' + code.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--') + '\nObject.assign(kit, { ' + NAMES.join(', ') + ' });\n}');
}
export const view = () => withApp(fs.readFileSync(new URL('compare.html', import.meta.url), 'utf8'),
  fs.readFileSync(createRequire(import.meta.url).resolve('@modelcontextprotocol/ext-apps/app-with-deps'), 'utf8'));
