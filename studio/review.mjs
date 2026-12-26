// Blind review: people score the same versions Claude scored, without seeing who made them, what Claude gave or what another reviewer gave.
//   pack    one HTML file to send to each reviewer, and key.json, which stays here and says which picture is which version
//   report  the reviewers' files read back, and where they agree with Claude and with each other
// Usage: npm run review -- pack [project] | pack --lesson comparison.lesson.json [--mode hybrid] [--votes votes.json] | report [folder ...]
// The reviewer's page works from disk, sends nothing and runs each picture sandboxed. It never holds the key.
import fs from 'node:fs';
import path from 'node:path';
import { randomBytes, randomInt } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { rubric, rubricVersion, total, compare } from '../kit/scoring.mjs';
import { plan } from '../kit/bakeoff.mjs';
import { createResolver } from '../kit/composition.mjs';
import { root, places, checkout, command } from '../src/home.mjs';
import { read } from '../src/lab.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), readJson = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const folder = projects => path.join(projects, 'reviews');

// ---- the pack
const facts = r => [r.kb + ' KB with its libraries', 'loaded in ' + r.loadMs + ' ms here', r.checks.filter(k => k.pass).length + ' of ' + r.checks.filter(k => k.pass !== null).length + ' automatic checks passed'].join(' · ') + (r.status ? '. Its text version starts: ' + r.status.slice(0, 200) : '');
// about: { title, objective, audience, assumptions }. versions: [{ id, form, lib, buildMode, dimension, revision, votes, file, kb, loadMs, checks, status }]
export function makePack(out, about, versions) {
  if (versions.length < 2) throw Error('A review needs at least two versions that passed their checks.');
  const pack = randomBytes(5).toString('hex'), dir = path.join(out, pack), mixed = shuffle([...versions]).map(v => ({ key: randomBytes(4).toString('hex'), ...v }));
  const data = { pack, title: about.title, objective: about.objective, audience: about.audience || 'General audience', assumptions: about.assumptions || [], rubricVersion, rubric: rubric.map(({ id, label, q }) => ({ id, label, q })),
    pictures: mixed.map(v => ({ key: v.key, facts: facts(v), html: fs.readFileSync(v.file, 'utf8') })) };
  const page = fs.readFileSync(path.join(here, 'review.html'), 'utf8').replace('/*@CSS@*/', () => fs.readFileSync(path.join(here, 'studio.css'), 'utf8')).replace('/*@DATA@*/', () => JSON.stringify(data).replace(/</g, '\\u003c'));
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  fs.writeFileSync(path.join(dir, 'review.html'), page);
  fs.writeFileSync(path.join(dir, 'key.json'), JSON.stringify({ pack, made: new Date().toISOString(), rubricVersion, title: about.title, objective: about.objective, from: about.from,
    candidates: mixed.map(({ key, id, form, lib, buildMode, dimension, revision, votes }) => ({ key, id, form, lib, buildMode, dimension, revision, claude: votes || null })).sort((a, b) => a.id.localeCompare(b.id)) }, null, 1));
  return { pack, dir, page: path.join(dir, 'review.html') };
}
// The Studio keeps the points of each criterion; the vote is what those points stand for.
const votesOf = score => score && { ...Object.fromEntries(rubric.map(r => [r.id, Math.round(score.rows.find(x => x.label === r.label)?.points * 5 / r.weight)])), why: score.why };
// What Claude scored is what the reviewers get: the same versions, at the revision it saw. A project with no scores uses the versions as they stand.
export function fromProject(job, projectDir) {
  if (!job.spec) throw Error('A review compares versions of one shared model. Direct mode shows your table beside examples with their own numbers, so there is nothing to score side by side.');
  const registry = read('kit/libraries.json'), resolve = createResolver(registry), dimensions = Object.fromEntries(registry.libraries.map(l => [l.id, l.dim]));
  const scored = job.candidates.some(c => c.score), versions = [];
  for (const c of job.candidates) {
    const n = scored ? c.score?.revision : c.current, r = c.revisions.find(x => x.n === n); if (!r?.pass) continue;
    versions.push({ id: c.id, form: c.form, lib: c.lib, buildMode: resolve(c.composition ?? c.lib, c.lib).buildMode, dimension: dimensions[c.lib], revision: n, votes: votesOf(c.score), file: path.join(projectDir, c.id + '.' + n + '.html'), kb: r.kb, loadMs: r.loadMs, checks: r.checks, status: r.status });
  }
  return [{ title: job.title, objective: job.spec.objective, audience: job.request.audience, assumptions: job.spec.assumptions || [], from: { project: job.id } }, versions];
}
// A bake-off file (Solo, Composite or Hybrid): each design is built with its libraries inside and checked as the Studio does.
async function fromLesson(file, mode, votesFile, out) {
  const input = readJson(file), { contenders } = plan(input, mode), votes = votesFile ? readJson(votesFile) : {}, { checksFrom, noBrowser } = await import('./engine.mjs');
  const work = path.join(out, 'build-' + randomBytes(3).toString('hex')), libs = [places().libraries, path.join(root, '.cdn')].find(d => fs.existsSync(d)), versions = [];
  for (const [i, c] of contenders.entries()) {
    const dir = path.join(work, c.id); fs.mkdirSync(dir, { recursive: true });
    const b = spawnSync(process.execPath, [path.join(root, 'kit/build.mjs'), '--lesson', file, input.lesson.versions[i].id, dir, '--offline', ...(libs ? ['--libdir', libs] : [])], { encoding: 'utf8' });
    if (b.status) throw Error(c.id + ' did not build: ' + b.stderr.trim().split('\n').pop());
    const page = path.join(dir, c.id + '.html'), v = spawnSync(process.execPath, [path.join(root, 'kit/verify.mjs'), path.join(work, 'shots'), page, '--audit'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    const line = v.stdout.split('\n').find(l => l.startsWith('{')); if (!line) throw Error(noBrowser(v.stderr) || c.id + ' was not checked: ' + v.stderr.trim().split('\n').pop());
    const r = JSON.parse(line), checks = checksFrom({ ...r, selfContained: true });
    if (!r.pass) { console.log(c.id + ' is left out: it did not pass its checks.'); continue; }
    versions.push({ ...c, votes: votes[c.id], file: page, kb: r.kb, loadMs: r.loadMs, checks, status: r.status });
  }
  const { title, objective, assumptions } = input.lesson.spec;
  return { about: [{ title, objective, assumptions, audience: input.lesson.audience, from: { lesson: path.basename(file), mode } }, versions], done: () => fs.rmSync(work, { recursive: true, force: true }) };
}

// ---- the scores that come back
export function readScores(key, text) {
  if (text.length > 100000) throw Error('it is too large to be a scores file');
  let s; try { s = JSON.parse(text); } catch { throw Error('it is not a scores file'); }
  if (s?.visualizationLabReview !== 1) throw Error('it is not a scores file');
  if (s.pack !== key.pack) throw Error('it belongs to another review');
  if (s.rubricVersion !== key.rubricVersion) throw Error('it was scored with another version of the rubric');
  const votes = {};
  for (const c of key.candidates) {
    const v = s.scores?.[c.key]; if (total(v) === null) throw Error('a score is missing or not 1 to 5');
    votes[c.key] = { ...Object.fromEntries(rubric.map(r => [r.id, v[r.id]])), why: String(v.why || '').slice(0, 600) };
  }
  return { reviewer: String(s.reviewer || '').trim().slice(0, 60), saved: String(s.saved || ''), votes };
}
const best = (key, votes) => {
  const ranked = key.candidates.map(c => ({ id: c.id, weighted: total(votes[c.key]), simplicity: votes[c.key].simplicity, dimension: c.dimension })).sort(compare);
  return compare(ranked[0], ranked[1]) ? ranked[0].id : null;
};
// Two raters side by side, as counts: how many of their scores are the same, how many are within one point, how often they order two
// versions the same way (a tie by either is left out), and whether they name the same best version.
export function together(key, a, b) {
  const n = { scores: 0, same: 0, near: 0, orders: 0, sameOrder: 0, bests: 1, sameBest: best(key, a) !== null && best(key, a) === best(key, b) ? 1 : 0 }, cs = key.candidates;
  for (const c of cs) for (const r of rubric) { const d = Math.abs(a[c.key][r.id] - b[c.key][r.id]); n.scores++; if (!d) n.same++; if (d <= 1) n.near++; }
  for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) {
    const x = Math.sign(total(a[cs[i].key]) - total(a[cs[j].key])), y = Math.sign(total(b[cs[i].key]) - total(b[cs[j].key])); if (x && y) { n.orders++; if (x === y) n.sameOrder++; }
  }
  return n;
}
const add = list => list.reduce((s, n) => Object.fromEntries(Object.keys(n).map(k => [k, (s[k] || 0) + n[k]])), {});
const mean = list => list.length ? list.reduce((a, b) => a + b, 0) / list.length : null;
const claudeVotes = key => key.candidates.every(c => total(c.claude) !== null) ? Object.fromEntries(key.candidates.map(c => [c.key, c.claude])) : null;

// reviews: [{ key, scores: [{ reviewer, votes }] }]. Pure: the numbers of the report, over one review or several.
export function agreement(reviews) {
  const names = [], number = who => { const k = who.toLowerCase(); let i = names.indexOf(k); if (i < 0) i = names.push(k) - 1; return i + 1; };
  const withClaude = [], withEachOther = [], each = [], criteria = rubric.map(r => ({ id: r.id, label: r.label, claude: [], people: [] }));
  for (const { key, scores } of reviews) {
    const claude = claudeVotes(key), people = scores.map(s => ({ name: 'Reviewer ' + number(s.reviewer || 'unnamed'), votes: s.votes }));
    for (const [i, p] of people.entries()) { if (claude) withClaude.push(together(key, claude, p.votes)); for (const q of people.slice(i + 1)) withEachOther.push(together(key, p.votes, q.votes)); }
    if (claude && people.length) for (const c of criteria) for (const v of key.candidates) { c.claude.push(claude[v.key][c.id]); c.people.push(mean(people.map(p => p.votes[v.key][c.id]))); }
    const raters = [...(claude ? [{ name: 'Claude', votes: claude }] : []), ...people].map(r => ({ name: r.name, best: best(key, r.votes), totals: Object.fromEntries(key.candidates.map(c => [c.id, total(r.votes[c.key])])), why: Object.fromEntries(key.candidates.map(c => [c.id, r.votes[c.key].why || ''])) }));
    const top = (r, mode) => Math.max(...key.candidates.filter(c => c.buildMode === mode).map(c => r.totals[c.id]));
    const both = ['preset', 'composite'].every(m => key.candidates.some(c => c.buildMode === m));
    each.push({ title: key.title, candidates: key.candidates, raters, parts: both ? raters.map(r => ({ name: r.name, preset: top(r, 'preset'), composite: top(r, 'composite') })) : null });
  }
  return { reviewers: names.length, reviews: each, withClaude: withClaude.length ? add(withClaude) : null, withEachOther: withEachOther.length ? add(withEachOther) : null,
    criteria: criteria.filter(c => c.claude.length).map(c => ({ id: c.id, label: c.label, claude: mean(c.claude), people: mean(c.people) })) };
}
const cell = s => String(s).replace(/[\r\n]+/g, ' ').replace(/([\\|`*_[\]<>#])/g, '\\$1').trim(), one = x => x.toFixed(1), plus = x => (x > 0 ? '+' : '') + one(x);
const table = (head, rows) => ['| ' + head.join(' | ') + ' |', '| ' + head.map((_, i) => i ? '---:' : '---').join(' | ') + ' |', ...rows.map(r => '| ' + r.join(' | ') + ' |')].join('\n');
export function markdown(a) {
  const out = [], of = (n, x, y) => n && n[y] ? n[x] + ' of ' + n[y] : 'none to compare';
  const row = (label, n) => [label, of(n, 'same', 'scores'), of(n, 'near', 'scores'), of(n, 'sameOrder', 'orders'), of(n, 'sameBest', 'bests')];
  for (const r of a.reviews) {
    out.push('## ' + cell(r.title), table(['Version', ...r.raters.map(x => x.name)], [...r.candidates.map(c => [c.id + ' · ' + cell(c.form) + (c.buildMode === 'composite' ? ' (combination)' : ''), ...r.raters.map(x => x.totals[c.id])]), ['Best', ...r.raters.map(x => x.best || 'tie')]]));
    if (r.parts) out.push('Simple baseline against combination, the better of each:\n\n' + table(['', 'Baseline', 'Combination'], r.parts.map(p => [p.name, p.preset, p.composite])));
    const notes = r.candidates.flatMap(c => r.raters.filter(x => x.why[c.id]).map(x => '- ' + c.id + ', ' + x.name + ': ' + cell(x.why[c.id]))); if (notes.length) out.push('What they wrote:\n\n' + notes.join('\n'));
  }
  out.push('## Where they agree', table(['', 'Same score', 'Within one point', 'Same order of two versions', 'Same best version'], [row('Claude and each reviewer', a.withClaude), row('The reviewers with each other', a.withEachOther)]));
  if (a.criteria.length) out.push(table(['Criterion, 1 to 5', 'Claude', 'Reviewers', 'Claude minus reviewers'], a.criteria.map(c => [c.label, one(c.claude), one(c.people), plus(c.claude - c.people)])));
  out.push('These are counts from ' + a.reviewers + (a.reviewers === 1 ? ' reviewer' : ' reviewers') + ' and ' + a.reviews.length + (a.reviews.length === 1 ? ' comparison' : ' comparisons') + '. Read Claude\'s row against the reviewers\' own: people do not give each other\'s scores either.');
  return out.join('\n\n') + '\n';
}
// The reviews in these folders, with every scores file beside each key. A reviewer who saved twice counts once, with the newer file.
export function collect(folders, log = () => {}) {
  return folders.map(dir => {
    const key = readJson(path.join(dir, 'key.json')), byName = new Map();
    for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.json') && f !== 'key.json').sort()) {
      try { const s = readScores(key, fs.readFileSync(path.join(dir, f), 'utf8')), k = s.reviewer.toLowerCase() || f, had = byName.get(k); if (!had || s.saved > had.saved) byName.set(k, s); }
      catch (e) { log(f + ' is left out: ' + e.message + '.'); }
    }
    return { key, scores: [...byName.values()] };
  });
}

export async function main(args) {
  const opt = k => { const i = args.indexOf(k); return i < 0 ? null : args.splice(i, 2)[1]; }, base = folder(places().projects), again = command('review') + (checkout ? ' --' : '');
  const [what, ...rest] = [args.shift(), args].flat();
  if (what === 'pack') {
    const lesson = opt('--lesson'), mode = opt('--mode') || 'hybrid', votes = opt('--votes'); let made;
    if (lesson) { const { about, done } = await fromLesson(path.resolve(lesson), mode, votes, base); try { made = makePack(base, ...about); } finally { done(); } }
    else { const { createEngine } = await import('./engine.mjs'), { projects } = await import('../mcp/compare.mjs'), dir = places().projects, id = args[0] || projects(dir)[0]?.id; if (!id) throw Error('There is no Studio project yet. Build one first, or give a bake-off file with --lesson.'); made = createEngine({ dir }).review(id); }
    console.log('Send this file to each reviewer:\n  ' + made.page + '\nIt does not say which version is which. key.json beside it does, so keep that one.\nPut the files they send back in the same folder:\n  ' + made.dir + '\nThen run: ' + again + ' report ' + made.dir);
  } else if (what === 'report') {
    const dirs = rest.length ? rest.map(d => path.resolve(d)) : fs.existsSync(base) ? fs.readdirSync(base).map(d => path.join(base, d)).filter(d => fs.existsSync(path.join(d, 'key.json'))) : [];
    const reviews = collect(dirs, console.error).filter(r => r.scores.length || rest.length); if (!reviews.some(r => r.scores.length)) throw Error('No scores yet. Put the files the reviewers sent back beside key.json.');
    const text = markdown(agreement(reviews)), file = path.join(dirs.length === 1 ? dirs[0] : base, 'report.md'); fs.writeFileSync(file, text); console.log(text + '\nWritten to ' + file);
  } else throw Error('Usage: ' + again + ' pack [project] | pack --lesson file.lesson.json [--mode solo|composite|hybrid] [--votes votes.json] | report [folder ...]');
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main(process.argv.slice(2)).catch(e => { console.error(e.message); process.exitCode = 1; });
