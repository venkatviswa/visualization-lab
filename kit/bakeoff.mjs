// Run directly with Node. Importing this module never runs a lesson or renderer.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createResolver } from './composition.mjs';
import { rubricVersion, rubric, total, compare } from './scoring.mjs';

const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const registry = read(new URL('./libraries.json', import.meta.url));
const resolve = createResolver(registry);
const dimensions = new Map(registry.libraries.map(l => [l.id, l.dim]));
const text = value => typeof value === 'string' && !!value.trim();

export function plan({ lesson }, mode = 'solo') {
  const { versions, spec } = lesson;
  if (!text(spec.objective) || !text(spec.modelCode) || !text(spec.checkCode))
    throw Error('One shared objective, model and check are required');
  const sizes = { quick: [1], solo: [3], composite: [3], hybrid: [2, 3] };
  if (!Object.hasOwn(sizes, mode) || !sizes[mode].includes(versions.length))
    throw Error('Invalid mode or contender count for ' + mode);
  if (new Set(versions.map(v => v.id)).size !== versions.length) throw Error('Duplicate version slot');
  const contenders = versions.map(v => {
    const { composition, lib, buildMode, scripts } = resolve(v.composition ?? v.lib, v.lib);
    const dimension = composition.constraints.dimension ?? dimensions.get(lib);
    if (!['2D', '3D'].includes(dimension)) throw Error('Specify constraints.dimension for ' + lib);
    const form = composition.form || v.form;
    const strategy = composition.strategy || v.explanation;
    if (!text(form) || !text(strategy)) throw Error('Describe the form and teaching strategy for ' + composition.id);
    return { id: composition.id, lib, form, strategy, dimension, buildMode, composition, scripts };
  });
  const unique = fn => new Set(contenders.map(fn)).size === contenders.length;
  if (!unique(c => c.id)) throw Error('Duplicate contender ID');
  if (!unique(c => JSON.stringify([c.form.trim(), c.strategy.trim()]).toLowerCase()))
    throw Error('Describe distinct approaches');
  if (mode !== 'quick' && !contenders.some(c => c.dimension === '2D')) throw Error('Include a 2D contender');
  const n = contenders.filter(c => c.buildMode === 'composite').length;
  if ((mode === 'solo' && n) || (mode === 'hybrid' && (!n || n === contenders.length)) ||
      (mode === 'composite' && n !== contenders.length)) throw Error('Invalid mix for ' + mode);
  return { mode, rubricVersion, contenders };
}

function inspect(c, spec, receipt, review = {}) {
  const reasons = [];
  const need = (ok, reason) => { if (!ok) reasons.push(reason); };
  if (!receipt) return ['missing verification'];
  need(receipt.pass === true && receipt.ready === true && receipt.errors?.length === 0, 'runtime');
  need(receipt.check?.pass === true, 'model check');
  need(Number.isFinite(receipt.kb) && receipt.kb > 0 && Number.isFinite(receipt.loadMs) && receipt.loadMs >= 0, 'size or timing');
  need(receipt.shots?.every(f => path.basename(path.dirname(f)) === c.id), 'screenshot folder');
  const shots = new Set((receipt.shots || []).map(f => path.basename(f)));
  for (const name of ['phone', 't00', ...(receipt.timeline ? ['t35','t70','t100'] : [])])
    need(shots.has(name + '.png'), 'missing ' + name);
  for (const q of spec.params || []) {
    for (const end of ['min', 'max']) {
      need(shots.has('x-' + q.id + '-' + end + '.png') &&
        receipt.extremes?.some(e => e.param === q.id && e.value === q[end] && e.check === true), q.id + ' ' + end);
    }
  }
  for (const key of ['faithful', 'synchronized', 'keyboard', 'text', 'reducedMotion', 'screenshots'])
    need(review[key] === true, key);
  if (c.composition.constraints.offline || spec.offline) need(review.offline === true, 'offline');
  return reasons;
}

export function evaluate(input, mode, receipts, reviews, votes) {
  const result = plan(input, mode);
  const { spec } = input.lesson;
  const passing = [], rejected = [];
  for (const c of result.contenders) {
    const matches = receipts.filter(r => r.page === c.id);
    if (matches.length > 1) throw Error('Duplicate verification for ' + c.id);
    const reasons = inspect(c, spec, matches[0], reviews[c.id]);
    if (reasons.length) rejected.push({ id: c.id, reasons });
    else passing.push({ ...c, evidence: matches[0] });
  }
  result.rejected = rejected;
  result.eligible = passing.map(c => c.id);
  if (mode === 'quick' || passing.length < 2) {
    if (votes) throw Error('No judging for Quick or no contest');
    return { ...result, status: mode === 'quick' ? passing.length ? 'verified' : 'failed' : 'no contest', winner: null, runnerUp: null };
  }
  if (!votes) {
    const { objective, assumptions, learnerPrompts, units } = spec;
    return { status: 'judge', rubricVersion, rubric, objective, assumptions, learnerPrompts, units,
      candidates: passing.map(({ id, form, strategy, evidence }) => {
        const { kb, loadMs, status, shots, extremes } = evidence;
        return { id, form, strategy, kb, loadMs, status, shots, extremes: extremes?.map(({ param, value, check, status }) => ({ param, value, check, status })) };
      }) };
  }
  const scores = {};
  if (Object.keys(votes).some(id => !result.eligible.includes(id))) throw Error('Unknown or ineligible vote');
  const ranked = passing.map(({ id, lib, dimension }) => {
    const vote = votes[id], weighted = total(vote);
    if (weighted === null || !text(vote.why)) throw Error('Incomplete scores or rationale for ' + id);
    scores[id] = { ...Object.fromEntries(rubric.map(r => [r.id, vote[r.id]])), why: vote.why, weighted };
    return { id, lib, dimension, weighted, simplicity: vote.simplicity };
  }).sort(compare);
  // Preserve submission order only for display. Never settle an exact tie by array position.
  const tied = ranked.filter(c => !compare(c, ranked[0]));
  const tie = tied.length > 1;
  return { ...result, status: tie ? 'tie' : 'scored', scores, ranked,
    winner: tie ? null : ranked[0].id, runnerUp: tie || (ranked[2] && !compare(ranked[1], ranked[2])) ? null : ranked[1].id,
    tied: tie ? tied.map(c => c.id) : [] };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const [file, mode, log, checks, votes] = process.argv.slice(2);
    if (!file || !!log !== !!checks) throw Error('Usage: bakeoff.mjs lesson.json [mode [verify.jsonl reviews.json [votes.json]]]');
    const input = read(file);
    const receipts = log && fs.readFileSync(log, 'utf8').split(/\r?\n/).filter(s => s.trim()).map(line => {
      const r = JSON.parse(line);
      r.shots = (r.shots || []).filter(f => fs.statSync(f, { throwIfNoEntry: false })?.isFile());
      return r;
    });
    const result = log ? evaluate(input, mode, receipts,
      read(checks), votes ? read(votes) : undefined) : plan(input, mode);
    console.log(JSON.stringify(result, null, 2));
  } catch (e) { console.error(e.message); process.exitCode = 1; }
}
