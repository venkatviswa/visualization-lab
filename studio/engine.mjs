// The Studio's work, with no web server in it: a request becomes one to five candidates, each built and checked by the kit.
// Claude mode: Claude drafts one shared spec, writes a renderer per form, and a second call scores the ones that pass. A flow, a
// sequence, an architecture diagram or a timeline is filled, not written: Claude gives its data (or the user's table does) and
// kit/builders.mjs draws it.
// Direct mode: no model. A table is drawn as several pictures (studio/views.mjs), all of its own rows. Without one, the planner ranks
// forms and the versions are verified gallery lessons. With a table those come only when asked for, to fill up what it cannot.
// Prompts come from dist/generator.mjs (the lab's own); building, checking and scoring are kit/build.mjs, kit/verify.mjs, kit/scoring.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { read } from '../src/lab.mjs';
import { propose } from '../src/planning.mjs';
import { configuredAdvisor } from '../src/semantic.mjs';
import { dataLesson, KINDS } from '../kit/builders.mjs';
import { rubric, rubricVersion, total, compare } from '../kit/scoring.mjs';
import { SPEC_PROMPT, LIBS, validateSpec, renderPrompt } from '../dist/generator.mjs';
import { root, places, checkout, command } from '../src/home.mjs';
import { libraryFiles } from '../scripts/libfiles.mjs';
import { parseTable, inputFrom, titleFrom, SAME } from './table.mjs';
import { viewsFrom } from './views.mjs';
import { gapOf, shown as written, sumOf, unitWord } from './numbers.mjs';
import { FILL_NOTE, fillPrompt, fill } from './fill.mjs';
import { fromProject, makePack, folder as reviews } from './review.mjs';
import { slide, linkTo, pictureSize } from './slides.mjs';
import { bundle } from './course.mjs';
import { add as addToGallery } from './gallery.mjs';
import { zip } from '../src/zip.mjs';

const kit = f => path.join(root, 'kit', f);
// Node 20 and early 22 know the same lock under its first name.
export const LOCK = process.allowedNodeEnvironmentFlags.has('--permission') ? '--permission' : '--experimental-permission';
export const THEMES = ['studio', 'paper', 'slate', 'graphite', 'forest', 'blueprint', 'night'];
export const PURPOSES = { process: 'Explain a process', trend: 'Compare outcomes', math: 'Teach a concept', protocol: 'Show a sequence', volume: 'Reconcile totals', architecture: 'Show an architecture' };
export const AUDIENCES = ['Architects', 'Executives', 'Operations', 'Developers', 'Students', 'General audience'];
export const PLACES = ['Presentation', 'Interactive page', 'Dashboard', 'Training module', 'Print handout'];
export const STYLES = ['Automatic', 'Clean 2D', 'Illustrated', 'Explore 3D'];
// How a table writes its numbers. Automatic asks when the table leaves it open.
export const NUMBERS = ['auto', 'point', 'comma'];
const WHY = { flow: 'See where the amounts in your table go.', sequence: 'Follow the messages in your table in order.', architecture: 'See what your table connects.', timeline: 'See when the tasks in your table run.' };
const FALLBACK = { any: ['svg', 'd3', 'chartjs', 'story', 'reactflow'], '3D': ['three', 'story3d', 'plotly', 'svg', 'd3'], Illustrated: ['story', 'svg', 'p5', 'd3', 'reactflow'] };

export function cleanRequest(r) {
  const pick = (v, list) => list.includes(v) ? v : list[0], goal = String(r.goal || '').trim().slice(0, 600);
  if (!goal) throw Error('Describe what you want to explain first.');
  const mode = r.mode === 'direct' ? 'direct' : 'claude', purpose = pick(r.purpose, Object.keys(PURPOSES)), numbers = pick(r.numbers, NUMBERS), columns = columnsPicked(r.columns), table = parseTable(r.table, purpose, numbers, columns);
  const alternatives = Math.min(5, Math.max(1, Math.round(Number(r.alternatives)) || 3));
  if (mode === 'direct' && table) for (const v of viewsFrom(table, 'Your data', purpose, goal).views.slice(0, alternatives)) dataLesson(v.input);   // what the builder refuses is said before anything starts
  return { mode, goal, audience: pick(r.audience, AUDIENCES), purpose,
    place: pick(r.place, PLACES), style: pick(r.style, STYLES), offline: !!r.offline, accessible: !!r.accessible,
    alternatives, numbers, columns, examples: r.examples === true, table };
}
// What the user chose under Columns, and nothing else that came with it.
function columnsPicked(c) {
  const out = {}, name = v => typeof v === 'string' && v && v.length <= 300; if (!c || typeof c !== 'object') return out;
  for (const k of ['name', 'measure']) if (name(c[k])) out[k] = c[k];
  if (Array.isArray(c.more) && c.more.some(name)) out.more = c.more.filter(name).slice(0, 3);
  if (SAME.includes(c.same)) out.same = c.same;
  for (const k of ['adds', 'parts']) if (typeof c[k] === 'boolean') out[k] = c[k];
  return out;
}
export function jsonFrom(text) {
  try { return JSON.parse(text); } catch {}
  const a = text.indexOf('{'), b = text.lastIndexOf('}');
  if (a < 0 || b <= a) throw Error('Claude\'s reply held no JSON object.');
  return JSON.parse(text.slice(a, b + 1));
}
// What the verifier measured, as the list the Studio shows.
export function checksFrom(r) {
  const a = r.audit || {}, rm = a.reducedMotion || {};
  return [
    ['Numbers agree with the model at every tested input', !!r.check?.pass && r.extremes.every(e => e.check !== false)],
    ['Loads and draws without errors', r.ready && !r.errors.length && !r.blank],
    ['Playback reaches the end', !r.deadBar],
    ['Fits a phone at 420 px', !r.overflow && !r.embeds?.embedPhone],
    ['Fits a 560 px column', !r.embeds?.embedColumn],
    ['Every control works from the keyboard', a.skipLink === true && !!a.controls && a.controls.reached === a.controls.total],
    ['Has a text version', !!a.text?.chars],
    ['Starts paused under reduced motion', !!rm.ready && rm.paused !== false && rm.check !== false],
    ['Contrast and labels', Array.isArray(a.axe) ? !a.axe.some(v => ['serious', 'critical'].includes(v.impact)) : null],
    ['Works offline: every library is in the file', !!r.selfContained]
  ].map(([label, pass]) => ({ label, pass }));
}
const why = (r, checks) => [...r.errors.slice(0, 4), ...(r.check && !r.check.pass ? ['check failed: ' + r.check.detail] : []), ...(r.blank ? ['nothing visible was drawn'] : []),
  ...checks.filter(c => c.pass === false).map(c => 'failed: ' + c.label), ...(r.audit?.axe || []).filter(v => ['serious', 'critical'].includes(v.impact)).map(v => v.id + ' at ' + v.where.join(', '))].join('\n');

function node(args, { signal, env = process.env } = {}) {
  return new Promise((resolve, reject) => {
    const p = spawn(process.execPath, args, { signal, env, stdio: ['ignore', 'pipe', 'pipe'] }); let out = '', err = '';
    p.stdout.on('data', d => { out += d; }); p.stderr.on('data', d => { err += d; });
    p.on('error', reject); p.on('close', code => resolve({ code, out, err }));
  });
}
// A folder that holds every library file, or none: then kit/build.mjs downloads what a page needs.
const registry = read('kit/libraries.json'), libraryList = libraryFiles(registry.libraries, registry.composition);
const libdir = () => [places().libraries, path.join(root, '.cdn'), path.join(root, 'dist/lib')].find(d => libraryList.every(f => fs.existsSync(path.join(d, f))));
// Why the checks could not start, in words that say what to do.
export const noBrowser = err => /Executable doesn't exist|Install Playwright first/.test(err)
  ? 'Chromium is not installed yet, so nothing can be checked. Run: ' + (checkout ? 'npx playwright install chromium' : command('setup')) : null;

// The line of a stopped script's output that says why, without the stack and the Node.js version printed after it.
export const reason = err => {
  const lines = err.split('\n').map(l => l.trim()).filter(l => l && !/^Node\.js v\d/.test(l));
  return (lines.findLast(l => /^\w*Error\b.*?: ./.test(l)) || lines.at(-1) || '').replace(/^Error: /, '');
};
// Speaker notes in a saved page: a closed section at the bottom that the speaker opens.
const withNotes = (html, notes) => {
  const text = notes.trim().replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]), end = '<div id="courseBottom"></div>\n';
  return text ? html.replace(end, () => end + '<details class="course-notes" id="speakerNotes" onkeydown="event.stopPropagation()"><summary>Speaker notes</summary><div style="white-space:pre-wrap;overflow-wrap:anywhere;max-height:40vh;overflow:auto;margin-top:6px" tabindex="0">' + text + '</div></details>\n') : html;
};

// compared: the forms every Claude job builds, in place of the ones Claude proposes (scripts/fill_check.mjs).
export function createEngine({ dir = places().projects, gallery = places().gallery, ask = null, advise = configuredAdvisor(), parallel = 2, compared = null } = {}) {
  const jobs = new Map(), stops = new Map();
  // What Stop ends: a job's first run, and every change to one of its versions.
  const begin = id => { const ctl = new AbortController(); if (!stops.has(id)) stops.set(id, new Set()); stops.get(id).add(ctl); return ctl; };
  const end = (id, ctl) => { stops.get(id)?.delete(ctl); if (!stops.get(id)?.size) stops.delete(id); };
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 }); dir = fs.realpathSync(dir);   // the locked check compares real paths
  const folder = id => path.join(dir, id);
  const save = job => { fs.mkdirSync(folder(job.id), { recursive: true }); fs.writeFileSync(path.join(folder(job.id), 'job.json'), JSON.stringify(job)); };
  // One limit for the whole engine: each check starts a browser.
  let busy = 0; const line = [];
  const slot = async work => { if (busy >= parallel) await new Promise(go => line.push(go)); else busy++; try { return await work(); } finally { const next = line.shift(); if (next) next(); else busy--; } };

  function get(id) {
    if (!/^[0-9a-f-]{36}$/.test(id)) return null;
    if (!jobs.has(id)) {
      const f = path.join(folder(id), 'job.json'); if (!fs.existsSync(f)) return null;
      const job = JSON.parse(fs.readFileSync(f, 'utf8'));   // from an earlier run of the Studio: whatever was in progress is not any more
      if (job.status === 'working') job.status = 'stopped';
      for (const c of job.candidates) if (!['ready', 'failed'].includes(c.status)) { c.status = c.revisions.length ? 'ready' : 'failed'; c.error ||= 'Stopped before it finished.'; }
      jobs.set(id, job);
    }
    return jobs.get(id);
  }
  const candidate = (job, id) => { const c = job?.candidates.find(x => x.id === id); if (!c) throw Error('No such version.'); return c; };

  async function build(job, c, rev, { theme = rev.theme, offline = true, course = false, name } = {}) {
    const base = path.join(folder(job.id), name || c.id + '.' + rev.n);
    fs.writeFileSync(base + '.spec.json', JSON.stringify(rev.spec)); fs.writeFileSync(base + '.js', rev.code);
    const extra = c.lib === 'story3d' ? ['--kit', kit('story3d_kit.js')] : c.lib === 'reactflow' ? ['--rfcss', kit('reactflow.css')] : [];
    if (c.composition) { fs.writeFileSync(base + '.composition.json', JSON.stringify(c.composition)); extra.push('--composition', base + '.composition.json'); }
    if (offline) extra.push('--offline', ...(libdir() ? ['--libdir', libdir()] : []));
    if (course) extra.push('--course');
    const r = await node([kit('build.mjs'), base + '.spec.json', base + '.js', c.lib, theme, base + '.html', ...extra]);
    if (r.code && !(r.code === 2 && fs.existsSync(base + '.html'))) throw Error('The page did not build: ' + (reason(r.err) || 'no reason was given'));
    return { file: base + '.html', selfContained: r.code === 0 };
  }
  // Build and check one revision; it joins the candidate's history whether it passes or not.
  async function revise(job, c, rev, signal) {
    rev.n = (c.revisions.at(-1)?.n || 0) + 1; rev.at = new Date().toISOString();
    c.status = 'building'; save(job);
    await slot(async () => {
      const { file, selfContained } = await build(job, c, rev);
      c.status = 'checking'; save(job);
      const shots = path.join(folder(job.id), 'shots');
      const v = await node([kit('verify.mjs'), shots, file, '--audit'], { signal });
      const lineOut = v.out.split('\n').find(l => l.startsWith('{'));
      if (!lineOut) throw Error(noBrowser(v.err) || 'The checks did not run: ' + (reason(v.err) || 'no result'));
      const r = { ...JSON.parse(lineOut), selfContained };
      const checks = checksFrom(r), pass = r.pass && checks.every(k => k.pass !== false);
      Object.assign(rev, { pass, checks, check: r.check && { pass: r.check.pass, detail: r.check.detail }, kb: r.kb, loadMs: r.loadMs, status: r.status, problems: pass ? '' : why(r, checks),
        shot: path.basename(r.shots.find(f => f.endsWith('t100.png')) || r.shots[0]), phone: 'phone.png' });
    });
    c.revisions.push(rev); c.current = rev.n; c.status = rev.pass ? 'ready' : 'failed'; c.error = rev.pass ? '' : rev.problems.split('\n')[0]; save(job);
  }
  const current = c => c.revisions.find(r => r.n === c.current);
  const guard = async (job, c, work) => { try { await work(); } catch (e) { c.status = current(c)?.pass ? 'ready' : 'failed'; c.error = e.name === 'AbortError' ? 'Stopped.' : e.message; save(job); } };

  // ---- Claude mode
  // Every answer is counted in job.calls: which step and version it was for, the tokens and seconds it took, and the price when Claude Code names one.
  const asking = (job, step, version, signal) => async (prompt, images = []) => {
    const t0 = Date.now(), call = { step, version }; job.calls = [...(job.calls || []), call];
    try { return await ask(prompt, images, signal, u => Object.assign(call, u)); } finally { call.seconds = Math.round((Date.now() - t0) / 100) / 10; }
  };
  // The table's own total, for each column that adds up, and by how much the rows miss it: a gap is told and never smoothed over.
  const totalsOf = t => {
    const { name, values } = t.totals || (t.whole ? { name: t.whole.name, values: [t.whole.value] } : {}); if (!values) return '';
    const given = values.flatMap((v, k) => (v === null ? [] : [{ y: k ? t.more[k - 1].y : t.y, v, rows: t.rows.map(r => (k ? r.more[k - 1] : r.value)) }]));
    return ' The table also gives ' + JSON.stringify(name) + ': ' + given.map(g => (values.length > 1 ? g.y + ' ' : '') + g.v).join(', ') + ', the total of these rows. Compare with it, and do not draw it as one of them.'
      + given.filter(g => gapOf([g.v], g.rows)).map(g => ' Under ' + g.y + ' the rows add up to ' + written(sumOf(g.rows)) + ', not ' + g.v + ': say so, and show the difference.').join('');
  };
  async function draftSpec(job, signal, own) {
    const { request: q } = job, draft = asking(job, 'draft', null, signal), want = q.style === 'Explore 3D' ? '3D' : q.style === 'Automatic' ? 'Auto' : '2D';
    const context = { goal: q.goal, view: want, library: 'recommend', audience: q.audience, purpose: PURPOSES[q.purpose], usedIn: q.place, visualStyle: q.style, accessible: q.accessible };
    const t = q.table, units = t?.unit ? '. The values under ' + (q.table.y || q.table.columns[2]) + ' are in ' + unitWord(q.table.unit) + ', so name that unit with every value.' : '';
    const about = !t || t.kind ? '' : (t.more || []).filter(c => c.unit).map(c => ' The values under ' + c.y + ' are in ' + unitWord(c.unit) + '.').join('') + totalsOf(t)
      + (t.adds === false ? ' The values under ' + t.y + ' are not parts of a total, so do not add them up.' : '') + (t.parts ? ' The columns of numbers are parts of one total.' : '');
    let prompt = SPEC_PROMPT + '\n\nAlso add one more key, "forms": an array of exactly ' + q.alternatives + ' objects {"library": id, "form": "two to four words", "why": "one sentence on what this form shows best"}. Each uses a different library and a different visual form of the same model.'
      + (own || want === '3D' ? '' : FILL_NOTE)
      + (q.style === 'Illustrated' ? ' Prefer illustrated, story-like forms.' : '')
      + (q.table?.kind ? '\nThis is the data for a ' + KINDS[q.table.kind] + '. Use every row exactly as given in the model, and compare with them in the check: ' + JSON.stringify({ columns: q.table.columns, rows: q.table.cells }) + units
        : q.table ? '\nUse exactly these numbers as the default values of the model, and reconcile them in the check: ' + JSON.stringify({ columns: [t.x, t.y, ...(t.more || []).map(c => c.y)], rows: t.rows.map(r => [r.name, r.value, ...(r.more || [])]) }) + (units || about ? units || '.' : '') + about : '\nThe request gives no data. Use plausible sample numbers and say in assumptions that they are illustrative.')
      + '\n\nRequest: ' + JSON.stringify(context);
    for (let attempt = 0; ; attempt++) {
      const raw = jsonFrom(await draft(prompt)), spec = validateSpec(structuredClone(raw)), file = path.join(folder(job.id), 'spec.json');
      if (raw.expectAtDefaults) spec.expectAtDefaults = raw.expectAtDefaults;
      fs.writeFileSync(file, JSON.stringify(spec));
      // The model code is Claude's, so it runs in a process that may read the kit and this job, and may write nothing and start nothing.
      const r = await node([LOCK, '--allow-fs-read=' + kit('/'), '--allow-fs-read=' + folder(job.id) + '/',   // the slash makes it the whole folder
         kit('check_spec.mjs'), file], { signal, env: { PATH: process.env.PATH } });
      let issues; try { issues = JSON.parse(r.out).issues; } catch { issues = [r.err.split('\n').find(l => /Error/.test(l)) || 'the spec check did not run']; }
      issues = issues.filter(i => !i.startsWith('missing expectAtDefaults'));
      if (!issues.length) {
        const seen = new Set(own && ['svg']), forms = own ? [own] : [];
        for (const f of [...(Array.isArray(raw.forms) ? raw.forms : []), { library: spec.recommended.library, why: spec.recommended.why }, { library: spec.alternative.library, why: spec.alternative.why },
          ...(FALLBACK[want] || FALLBACK[q.style] || FALLBACK.any).map(library => ({ library }))])
          if (f && Object.hasOwn(KINDS, String(f.fill)) && !forms.some(x => x.fill) && !seen.has('svg') && forms.length < q.alternatives) { seen.add('svg'); forms.push({ lib: 'svg', fill: f.fill, form: KINDS[f.fill], why: String(f.why || WHY[f.fill]) }); }
          else if (f && LIBS[f.library] && !seen.has(f.library) && forms.length < q.alternatives) { seen.add(f.library); forms.push({ lib: f.library, form: String(f.form || '').slice(0, 40), why: String(f.why || LIBS[f.library].purpose) }); }
        return { spec, forms };
      }
      if (attempt) throw Error('The drafted model did not pass its own check: ' + issues[0]);
      prompt += '\n\nThis spec has problems:\n- ' + issues.join('\n- ') + '\n\nCurrent spec:\n' + JSON.stringify(raw) + '\n\nReturn the corrected full spec with the same keys.';
    }
  }
  // Fill a form that the builders draw. Without usable data the version is written as code after all.
  async function fillIn(job, c, mode, extra, signal) {
    const rev = current(c); c.status = 'writing'; c.error = ''; save(job);
    let made = null;
    try { made = await fill(asking(job, 'fill', c.id, signal), c.fill, fillPrompt(c.fill, job.spec, job.request, rev?.input, extra), jsonFrom); }
    catch (e) { if (signal.aborted) throw e; if (rev) throw e; }
    if (!made) return write(job, c, mode, extra, signal);
    const { spec, versions: [v] } = made.lesson; c.source = 'claude';
    await revise(job, c, { label: rev ? extra.slice(0, 60) : 'Original', theme: rev?.theme || 'studio', notes: rev?.notes || '', spec, input: made.input, code: v.code, explanation: v.explanation }, signal);
  }
  async function write(job, c, mode, extra, signal) {
    const rev = current(c), spec = rev?.spec || job.spec;
    c.status = 'writing'; c.error = ''; save(job);
    const state = { spec: { ...spec, params: spec.params }, theme: 'studio' };
    const p = renderPrompt(state, rev, c.lib, mode, extra) + (mode === 'fresh' && c.form ? '\n\nDraw this version as: ' + c.form + '. ' + c.why + ' The other versions of this lesson use other forms, so keep to this one.' : '')
      + '\nAudience: ' + job.request.audience + '. Used in: ' + job.request.place + '.';
    const out = jsonFrom(await asking(job, mode === 'fresh' ? 'write' : mode, c.id, signal)(p));
    if (typeof out.code !== 'string' || !/window\.lab\s*=/.test(out.code)) throw Error('The reply did not include a renderer.');
    if (mode === 'fresh') c.form = String(out.form || c.form || 'Visual').slice(0, 40);
    await revise(job, c, { label: mode === 'fresh' ? 'Original' : mode === 'repair' ? 'Repaired' : extra.slice(0, 60), theme: rev?.theme || 'studio', notes: rev?.notes || '', spec, code: out.code, explanation: String(out.explanation || '') }, signal);
  }
  async function score(job, signal) {
    const passing = job.candidates.filter(c => current(c)?.pass);
    job.scoring = null;
    if (passing.length < 2) return;
    job.stage = 'Scoring the versions that passed'; save(job);
    const images = passing.flatMap(c => [current(c).shot, 'phone.png'].map(f => path.join(folder(job.id), 'shots', c.id + '.' + c.current, f)));
    const prompt = 'You did not build these visuals. Score each version of the same lesson, 1 (poor) to 5 (excellent) per criterion, for this audience: ' + job.request.audience + '. Allow honest ties.\n'
      + 'The images come in order, two per version: the finished picture on a wide page, then the phone. Order: ' + passing.map(c => c.id + ' (' + c.form + ')').join(', ') + '.\n'
      + 'Objective: ' + job.spec.objective + '\nRubric: ' + rubric.map(r => r.id + ' (' + r.weight + '%): ' + r.label + '. ' + r.q).join(' | ')
      + '\nMeasured: ' + JSON.stringify(passing.map(c => { const r = current(c); return { id: c.id, form: c.form, kb: r.kb, loadMs: r.loadMs, status: r.status, checks: r.checks }; }))
      + '\nReturn JSON only: {' + passing.map(c => '"' + c.id + '": {' + rubric.map(r => '"' + r.id + '": n').join(', ') + ', "why": "one sentence on its main strength and weakness"}').join(', ') + '}';
    const votes = jsonFrom(await asking(job, 'score', null, signal)(prompt, images));
    for (const c of passing) {
      const weighted = total(votes[c.id]);
      c.score = weighted === null ? null : { total: weighted, revision: c.current, why: String(votes[c.id].why || ''), rows: rubric.map(r => ({ label: r.label, points: r.weight * votes[c.id][r.id] / 5, of: r.weight })) };
    }
    const ranked = passing.filter(c => c.score).map(c => ({ id: c.id, weighted: c.score.total, simplicity: votes[c.id].simplicity, dimension: LIBS[c.lib].dim })).sort(compare);
    job.scoring = { by: 'A second Claude call that did not build them', rubricVersion };
    job.bestFit = ranked.length > 1 && compare(ranked[0], ranked[1]) ? ranked[0].id : null;
  }
  async function runClaude(job, signal) {
    job.stage = 'Drafting the shared model'; save(job);
    // A table of messages, connections, amounts or dates is drawn as it is, with no call to Claude.
    const kind = !job.plan && job.request.table?.kind; let own = null, table; job.notice = (job.request.table?.notes || []).join(' ');
    if (kind) try {
      table = inputFrom(job.request.table, 'Your data'); dataLesson(table.input);
      own = { lib: 'svg', form: KINDS[kind], why: WHY[kind], fill: kind, source: 'table' }; job.notice = table.notes.join(' ');
    } catch (e) { job.notice = ['Your table could not be drawn as it is, so Claude draws it.', e.message, job.notice].filter(Boolean).join(' '); }
    const { spec, forms } = await draftSpec(job, signal, own);
    job.spec = spec; job.title = spec.title;
    const given = job.plan?.forms || compared; if (given) forms.splice(0, forms.length, ...given);
    job.candidates = forms.map((f, i) => ({ id: 'ABCDE'[i], libName: LIBS[f.lib].name, source: 'claude', ...f, status: 'queued', revisions: [], current: null, score: null, error: '' }));
    job.stage = 'Building and checking the visuals'; save(job);
    await Promise.all(job.candidates.map(c => guard(job, c, () => {
      if (c.source !== 'table') return (c.fill ? fillIn : write)(job, c, 'fresh', '', signal);
      const input = { ...table.input, title: titleFrom(spec.title, 'Your data') }, { spec: drawn, versions: [v] } = dataLesson(input).lesson;
      return revise(job, c, { label: 'Original', theme: 'studio', notes: '', spec: drawn, input, code: v.code, explanation: v.explanation }, signal);
    })));
    try { await score(job, signal); } catch (e) { if (e.name === 'AbortError') throw e; job.notice = [job.notice, 'The versions were built and checked, but not scored: ' + e.message].filter(Boolean).join(' '); }
  }

  // ---- Direct mode
  function nearest(lib, form, goal, used) {
    const gallery = read('gallery/gallery.json'), words = [...new Set(goal.toLowerCase().match(/[a-z]{4,}/g) || [])]; let best = null;
    for (const slug of gallery.order) {
      if (gallery.refs[slug] || used.has(slug)) continue;
      const meta = read('gallery/items/' + slug + '/meta.json'), text = [meta.title, meta.goal, meta.category].join(' ').toLowerCase();
      for (const k of 'abcdef') {
        const v = meta[k]; if (!v || v.lib !== lib) continue;
        const s = words.filter(w => text.includes(w)).length + (form.toLowerCase().includes((v.form || '-').toLowerCase()) ? 4 : 0);
        if (!best || s > best.s) best = { s, slug, k, v, title: meta.title };
      }
    }
    return best;
  }
  async function runDirect(job, signal) {
    const { request: q } = job, constraints = { dimension: q.style === 'Explore 3D' ? '3D' : q.style === 'Automatic' ? undefined : '2D', offline: q.offline || undefined, accessible: q.accessible || undefined };
    const used = new Set(), libs = new Set(), start = [], asked = q.alternatives;
    job.title = titleFrom(q.goal, q.table ? q.table.kind ? 'Your data' : 'Your numbers' : 'Your visual');
    const add = c => job.candidates.push({ id: 'ABCDE'[job.candidates.length], libName: LIBS[c.lib].name, status: 'queued', revisions: [], current: null, score: null, error: '', ...c });
    if (q.table) {
      const { views, notes, left } = viewsFrom(q.table, job.title, q.purpose, q.goal);
      for (const { input, why } of views.slice(0, asked)) {
        const { spec, versions: [v] } = dataLesson(input).lesson;
        add({ lib: v.lib, form: v.form, why, source: 'table' }); start.push({ spec, input, code: v.code, explanation: v.explanation });
      }
      const short = views.length < asked;
      job.notice = [short && 'This table gives ' + views.length + ' of the ' + asked + ' you asked for.', ...(short ? left : []), constraints.dimension === '3D' && 'Pictures of a table are 2D.', ...notes].filter(Boolean).join(' ');
    }
    // Verified gallery lessons, with their own numbers. They never stand in for the user's data: the page labels each one.
    async function examples() {
      job.stage = 'Ranking the forms'; save(job);
      const ranked = async intent => { const r = await propose(advise, { goal: q.goal, audience: q.audience, intent, constraints }); return { ...r, list: [...r.recommendations, ...(r.alternatives || [])] }; };
      // The brief is matched by keywords. When it names no form, the Goal list decides.
      let plan = await ranked(undefined); job.rankedBy = 'brief';
      if (!plan.list.length) { plan = await ranked(q.purpose); job.rankedBy = 'goal'; }
      for (const r of plan.list) {
        if (job.candidates.length >= q.alternatives) break;
        if (libs.has(r.lib)) continue;
        const m = nearest(r.lib, r.composition.form || '', q.goal, used); if (!m) continue;
        libs.add(r.lib); used.add(m.slug);
        const d = 'gallery/items/' + m.slug + '/';
        add({ lib: r.lib, form: m.v.form || r.composition.form, why: r.buildMode === 'preset' ? r.why : 'Another form that suits this kind of goal.', source: 'example', example: m.title, composition: m.v.composition });
        start.push({ spec: read(d + 'spec.json'), code: fs.readFileSync(path.join(root, d, m.k + '.js'), 'utf8'), explanation: m.v.explanation || '' });
      }
    }
    if (!q.table || q.examples && job.candidates.length < asked) await examples();
    if (!job.candidates.length) throw Error('No form fits these settings without a model. Paste a table, change Goal or Visual style, or switch to Claude.');
    if (!q.table && job.candidates.length < asked) job.notice = 'Only ' + job.candidates.length + ' of the ' + asked + ' you asked for fit these settings without a model.';
    job.stage = 'Building and checking the visuals'; save(job);
    await Promise.all(job.candidates.map((c, i) => guard(job, c, () => revise(job, c, { label: 'Original', theme: 'studio', notes: '', ...start[i] }, signal))));
  }

  async function run(job) {
    const ctl = begin(job.id); job.status = 'working'; job.error = '';
    try { await (job.request.mode === 'direct' ? runDirect : runClaude)(job, ctl.signal); job.status = ctl.signal.aborted ? 'stopped' : 'done'; }
    catch (e) { job.status = ctl.signal.aborted ? 'stopped' : 'failed'; job.error = ctl.signal.aborted ? '' : e.message; }
    job.stage = ''; end(job.id, ctl); save(job);
  }
  // ---- What leaves the Studio
  const shown = (id, version) => { const job = get(id), c = candidate(job, version), rev = current(c); if (!rev) throw Error('There is nothing to save yet.');
    return { job, c, rev, name: (rev.spec.title || 'visual').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'visual' }; };
  const made = (job, file, data, name, type) => { const to = path.join(folder(job.id), file); fs.writeFileSync(to, data); return { file: to, name, type }; };
  async function picture(job, c, rev, file, { width = 1600, height = 900 } = {}) {
    const to = path.join(folder(job.id), file), r = await node([path.join(root, 'studio/shot.mjs'), path.join(folder(job.id), c.id + '.' + rev.n + '.html'), to, String(width), String(height)]);
    if (r.code) throw Error('The image was not made: ' + (noBrowser(r.err) || reason(r.err))); return { file: to, ...JSON.parse(r.out.trim().split('\n').at(-1)) };
  }
  const labLesson = (job, c, rev, { goal = job.request.goal, notes = rev.notes } = {}) => JSON.stringify({ visualizationLab: 1, lesson: { goal, theme: rev.theme, view: 'Auto', libChoice: 'recommend', chat: [], spec: rev.spec, notes,
    versions: [{ id: 'A', lib: c.lib, ...(c.composition ? { composition: c.composition } : {}), form: c.form, code: rev.code, explanation: rev.explanation, caveats: [] }] } }, null, 1);

  const needClaude = () => { if (!ask) throw Error('Claude is not connected. Use Direct mode, or sign in to Claude Code and restart the Studio.'); };
  const idle = c => { if (!['ready', 'failed'].includes(c.status)) throw Error('Version ' + c.id + ' is still being worked on.'); };
  return {
    dir, gallery, get, folder, current,
    // plan: forms from a remote planner, already checked here (studio/planned.mjs). They take the place of the ones Claude would choose.
    create(raw, { plan = null } = {}) {
      const request = cleanRequest(plan ? { ...raw, mode: 'claude', alternatives: plan.forms.length } : raw); if (request.mode === 'claude') needClaude();
      const job = { id: randomUUID(), at: new Date().toISOString(), request, status: 'working', stage: '', title: '', spec: null, candidates: [], bestFit: null, winner: null, scoring: null, notice: '', error: '', ...(plan && { plan }) };
      jobs.set(job.id, job); save(job);
      const done = run(job); Object.defineProperty(job, 'finished', { value: done, enumerable: false, configurable: true }); return job;
    },
    stop(id) { for (const ctl of stops.get(id) || []) ctl.abort(); },
    stopAll() { for (const all of stops.values()) for (const ctl of all) ctl.abort(); },
    // change: { ask } a request in words (Claude), { repair: true } (Claude), or { title, theme, values, notes } fields (both modes)
    change(id, version, change) {
      const job = get(id), c = candidate(job, version), rev = current(c); idle(c);
      let work;
      if (change.repair || change.ask) {
        needClaude(); if (job.request.mode === 'direct') throw Error('Direct mode has no model. Edit the fields, or switch to Claude.');
        const words = String(change.ask || '').trim().slice(0, 1000);
        work = signal => change.repair ? write(job, c, rev ? 'repair' : 'fresh', rev?.problems || c.error, signal) : (rev?.input ? fillIn : write)(job, c, 'refine', words, signal);
      } else {
        if (!rev) throw Error('There is nothing to edit yet.');
        const title = String(change.title ?? rev.spec.title).replace(/[<>{}]/g, '').trim().slice(0, 100) || rev.spec.title, theme = THEMES.includes(change.theme) ? change.theme : rev.theme;
        const notes = String(change.notes ?? rev.notes).slice(0, 1000), values = change.values || {};
        let spec = structuredClone(rev.spec);
        const input = rev.input || (c.source === 'table' ? job.chart : null), titled = input && { ...input, title };
        if (input && title !== spec.title) spec = { ...dataLesson(titled).lesson.spec, params: spec.params };
        spec.title = title; const said = [];
        for (const p of spec.params) if (Number.isFinite(values[p.id])) { const v = Math.min(p.max, Math.max(p.min, values[p.id])); if (v !== p.value) { p.value = v; said.push(p.label); } }
        if (title !== rev.spec.title) said.push('title'); if (theme !== rev.theme) said.push(theme + ' look');
        if (!said.length) { rev.notes = notes; save(job); return job; }   // notes alone draw nothing, so nothing is rebuilt
        delete spec.expectAtDefaults;
        work = signal => revise(job, c, { label: 'Changed ' + said.join(', '), theme, notes, spec, ...(rev.input && { input: titled }), code: rev.code, explanation: rev.explanation }, signal);
      }
      c.status = 'writing'; const ctl = begin(job.id);   // a review stays: it names the revision it scored
      const done = guard(job, c, () => work(ctl.signal)).finally(() => end(job.id, ctl)); Object.defineProperty(job, 'finished', { value: done, enumerable: false, configurable: true }); return job;
    },
    restore(id, version, n) { const job = get(id), c = candidate(job, version); idle(c); if (!c.revisions.some(r => r.n === n)) throw Error('No such revision.'); c.current = n; c.status = current(c).pass ? 'ready' : 'failed'; c.error = current(c).problems.split('\n')[0]; save(job); return job; },
    choose(id, version) { const job = get(id), c = candidate(job, version); if (!current(c)?.pass) throw Error('Choose a version that passed its checks.'); job.winner = c.id; save(job); return job; },
    // A page people score these versions on, blind. The key stays in the reviews folder (studio/review.mjs).
    review(id) {
      const job = get(id); if (!job) throw Error('No such project.'); if (job.status === 'working' || job.candidates.some(c => !['ready', 'failed'].includes(c.status))) throw Error('Wait until every version is finished.');
      return makePack(reviews(dir), ...fromProject(job, folder(job.id)));
    },
    // A copy of the version shown, in one of FORMATS. address: where the interactive page is online, for the link on a slide.
    async output(id, version, format, { address = '' } = {}) {
      const { job, c, rev, name } = shown(id, version), offline = job.request.offline;
      if (format === 'html' || format === 'course') {
        const course = format === 'course', { file } = await build(job, c, rev, { offline, course, name: course ? 'export-course' : 'export' });
        if (rev.notes) fs.writeFileSync(file, withNotes(fs.readFileSync(file, 'utf8'), rev.notes));
        return { file, name: name + (course ? '-lesson.html' : '.html'), type: 'text/html' };
      }
      if (format === 'png') return { file: (await picture(job, c, rev, 'export.png')).file, name: name + '.png', type: 'image/png' };
      if (format === 'lesson') return made(job, 'export.lesson.json', labLesson(job, c, rev), name + '.lesson.json', 'application/json');
      if (format === 'slides') {
        const link = linkTo(address), { file, summary, colors } = await picture(job, c, rev, 'slide.png', pictureSize);
        const notes = [rev.notes, 'What it shows: ' + (rev.spec.objective || rev.spec.title), ...(rev.spec.assumptions || []).map(a => 'Assumption: ' + a), ...(link ? ['Interactive version: ' + link] : [])].filter(Boolean).join('\n');
        const deck = slide({ title: rev.spec.title, picture: fs.readFileSync(file), alt: summary || rev.spec.objective || rev.spec.title, link: link || name + '.html', notes, colors });
        const type = 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
        if (link) return made(job, 'export.pptx', deck, name + '.pptx', type);
        // with no web address the link is to the page beside the presentation, so both go in one folder
        const page = (await build(job, c, rev, { offline, name: 'export' })).file;
        return made(job, 'export-slide.zip', zip([{ name: name + '/' + name + '.pptx', data: deck }, { name: name + '/' + name + '.html', data: fs.readFileSync(page) }]), name + '-slide.zip', 'application/zip');
      }
      if (format === 'bundle') {
        const visual = fs.readFileSync((await build(job, c, rev, { offline, name: 'export' })).file, 'utf8'), passing = job.candidates.filter(x => current(x)?.pass);
        // Only versions of one shared model can stand in for each other, and Direct mode's do not share one.
        const flat = LIBS[c.lib].dim === '3D' && job.spec ? passing.filter(x => x !== c && LIBS[x.lib].dim !== '3D').sort((a, b) => (b.score?.total || 0) - (a.score?.total || 0))[0] : null;
        const fallback = flat ? fs.readFileSync((await build(job, flat, current(flat), { offline, name: 'export-fallback' })).file, 'utf8') : null;
        return made(job, 'export-bundle.zip', bundle({ slug: name, spec: rev.spec, notes: rev.notes, check: rev.check, picked: c.id, revision: rev.n, visual, fallback, offline, code: rev.code, lesson: labLesson(job, c, rev),
          picture: fs.readFileSync(path.join(folder(job.id), 'shots', c.id + '.' + rev.n, rev.shot)), versions: passing.map(x => ({ id: x.id, form: x.form, library: x.libName, score: x.score && { total: x.score.total, why: x.score.why, revision: x.score.revision } })) }), name + '-course.zip', 'application/zip');
      }
      throw Error('Unknown format.');
    },
    // Add the version shown to the gallery folder. The brief and the speaker notes stay here: other people read that folder.
    async share(id, version) {
      const { job, c, rev, name } = shown(id, version), html = (await build(job, c, rev, { offline: job.request.offline, name: 'export' })).file, shot = await picture(job, c, rev, 'export.png');
      return addToGallery(gallery, { key: job.id + '/' + c.id, slug: name, html: fs.readFileSync(html), picture: fs.readFileSync(shot.file), lesson: labLesson(job, c, rev, { goal: rev.spec.objective || rev.spec.title, notes: '' }),
        title: rev.spec.title, objective: rev.spec.objective || '', form: c.form, library: c.libName, audience: job.request.audience, alt: shot.summary, needsInternet: !job.request.offline });
    }
  };
}
