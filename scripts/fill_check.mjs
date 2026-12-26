// The fill check: is it cheaper, and does it pass more often, when Claude gives the data of a form and the Studio draws it, than
// when Claude writes the drawing code? Each brief in bench/fill.json goes through the Studio's own Claude mode once. Claude drafts
// one shared model, then the same form is made twice from it: once filled (kit/builders.mjs draws it) and once written as SVG
// code. Both are built and checked like any version, nothing is repaired, and the usual second call scores the two that pass.
// Usage: node scripts/fill_check.mjs [briefs.json] [--limit n]
// Needs Claude (the signed-in `claude` command, or ANTHROPIC_API_KEY; VISLAB_STUDIO_* apply as in the Studio) and Chromium. About
// four calls a brief, 32 for all eight, on the plan or the key you use. Writes .work/fill/report.json and prints the table that
// goes in the release guide. The projects stay in .work/fill/studio: `VISLAB_HOME="$PWD/.work/fill" npm run studio` opens them.
// A version passes when its page passes every check. Those checks compare a picture with its own data, so the report also counts
// the names and numbers of the brief that are in that data word for word. A model may hold a date as a day number: read the misses.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { KINDS } from '../kit/builders.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sum = (list, key) => list.reduce((a, x) => a + (x[key] || 0), 0), round = (x, n = 0) => Math.round(x * 10 ** n) / 10 ** n;

// Pure: what one finished job says about its two versions. A form that Claude's data did not fit was written as code instead: that is a failed fill.
export function record(brief, job) {
  const way = name => {
    const c = job.candidates.find(c => (name === 'filled') === !!c.fill), r = c?.revisions[0], calls = (job.calls || []).filter(x => c && x.version === c.id);
    const text = r ? JSON.stringify(r.input || r.spec) + (r.input ? '' : r.code) : '', gone = brief.facts.filter(f => !text.toLowerCase().includes(f.toLowerCase()));
    const filled = name !== 'filled' || !!r?.input;
    return { pass: !!r?.pass && filled, facts: brief.facts.length - gone.length, factsOf: brief.facts.length, missing: gone, problem: !c ? job.error || 'no version' : !filled ? 'the data did not fit the form' : !r?.pass ? c.error : '',
      calls: calls.length, input: sum(calls, 'input'), output: sum(calls, 'output'), seconds: sum(calls, 'seconds'), ...(calls.length && calls.every(x => Number.isFinite(x.usd)) && { usd: sum(calls, 'usd') }), score: c?.score?.total ?? null };
  };
  return { kind: brief.kind, goal: brief.goal, drafted: !!job.spec, filled: way('filled'), written: way('written') };
}
// Pure: the report from one record per brief. Briefs whose shared draft failed say nothing about either way, so they are counted apart.
export function summarize(runs, meta = {}) {
  const used = runs.filter(r => r.drafted), both = used.filter(r => r.filled.score !== null && r.written.score !== null);
  const way = name => {
    const all = used.map(r => r[name]), n = all.length || 1, scored = both.map(r => ({ s: r[name].score }));
    return { passed: all.filter(x => x.pass).length, of: all.length, facts: sum(all, 'facts'), factsOf: sum(all, 'factsOf'), input: Math.round(sum(all, 'input') / n), output: Math.round(sum(all, 'output') / n), seconds: round(sum(all, 'seconds') / n, 1),
      usd: all.length && all.every(x => x.usd !== undefined) ? round(sum(all, 'usd') / n, 4) : null, score: scored.length ? round(sum(scored, 's') / scored.length, 1) : null };
  };
  const filled = way('filled'), written = way('written');
  return { status: `filled ${filled.passed} of ${filled.of}, written ${written.passed} of ${written.of} first answers pass`, ...meta, briefs: runs.length, drafted: used.length, filled, written,
    failures: [...runs.filter(r => !r.drafted).map(r => `${r.goal.slice(0, 60)}: no draft: ${r.filled.problem}`), ...used.flatMap(r => ['filled', 'written'].filter(w => !r[w].pass).map(w => `${r.goal.slice(0, 60)}: ${w}: ${r[w].problem}`)),
      ...used.flatMap(r => ['filled', 'written'].filter(w => r[w].missing.length).map(w => `${r.goal.slice(0, 60)}: ${w}: not found word for word: ${r[w].missing.join(', ')}`))], runs };
}
export function markdown(r) {
  const row = (label, f) => `| ${label} | ${f(r.filled)} | ${f(r.written)} |`, n = x => x.toLocaleString('en-US');
  return [`| ${r.drafted} briefs, each drawn both ways | Claude fills the data | Claude writes the code |`, '| --- | ---: | ---: |', row('First answers that pass', w => w.passed + ' of ' + w.of), row('Facts of the briefs found in the data', w => w.facts + ' of ' + w.factsOf), row('Tokens read, a version', w => n(w.input)), row('Tokens written, a version', w => n(w.output)),
    row('Price, a version', w => w.usd === null ? 'not given' : '$' + w.usd.toFixed(3)), row('Seconds for the answer', w => w.seconds), row('Average review score, where both passed', w => w.score === null ? 'not scored' : w.score)].join('\n');
}
// One brief through the engine. The two versions swap places from one brief to the next, so the reviewer does not always see the same one first.
export async function run(createEngine, options, brief, i = 0) {
  const both = [{ lib: 'svg', form: KINDS[brief.kind], why: 'Drawn from data.', fill: brief.kind }, { lib: 'svg', form: KINDS[brief.kind], why: 'Drawn by its own code.' }];
  const engine = createEngine({ ...options, compared: i % 2 ? both.reverse() : both }), job = engine.create({ goal: brief.goal, purpose: brief.purpose, mode: 'claude', alternatives: 2 });
  await job.finished; return record(brief, job);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { connect } = await import('../studio/claude.mjs'), { createEngine } = await import('../studio/engine.mjs');
  const args = process.argv.slice(2), at = args.indexOf('--limit'), limit = at < 0 ? Infinity : Number(args.splice(at, 2)[1]), file = args[0];
  const claude = connect(); if (!claude.ask) { console.error(claude.label + '\nWithout Claude this check cannot run; the release report then lists it as not run.'); process.exit(2); }
  const briefs = JSON.parse(fs.readFileSync(file || path.join(root, 'bench/fill.json'), 'utf8')).slice(0, limit), out = path.join(root, '.work/fill'), runs = [];
  for (const [i, brief] of briefs.entries()) {
    const r = await run(createEngine, { dir: path.join(out, 'studio'), ask: claude.ask }, brief, i); runs.push(r);
    console.log(`${i + 1}/${briefs.length} ${brief.kind}: filled ${r.filled.pass ? 'passed' : 'FAILED (' + r.filled.problem + ')'}, written ${r.written.pass ? 'passed' : 'FAILED (' + r.written.problem + ')'}`);
  }
  const report = summarize(runs, { via: claude.via, model: process.env.VISLAB_STUDIO_MODEL || 'the default of ' + claude.label, at: new Date().toISOString() });
  fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2)); console.log('\n' + markdown(report) + '\n\n' + report.failures.map(f => '- ' + f).join('\n'));
}
