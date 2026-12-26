// Blind review without a browser: what goes in the page, what stays in the key, and the counts of the report.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { root } from '../helpers.mjs';
import { rubric, rubricVersion, total } from '../../kit/scoring.mjs';
import { fromProject, makePack, readScores, agreement, markdown, collect, together } from '../../studio/review.mjs';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'review-')); after(() => fs.rmSync(tmp, { recursive: true, force: true }));
const vote = (n, change = {}) => ({ ...Object.fromEntries(rubric.map(r => [r.id, n])), ...change });
const score = (v, revision) => ({ total: total(v), revision, why: 'Claude says so', rows: rubric.map(r => ({ label: r.label, points: r.weight * v[r.id] / 5, of: r.weight })) });
const rev = n => ({ n, pass: true, kb: 40, loadMs: 300, status: 'In 5, out 5', checks: [{ label: 'x', pass: true }, { label: 'y', pass: null }] });
const ID = '00000000-0000-4000-8000-000000000001';
function project(dir, { scored = true } = {}) {
  const at = path.join(dir, ID); fs.mkdirSync(at, { recursive: true });
  const c = (id, lib, form, v, extra) => ({ id, lib, libName: 'LIBNAME-' + lib, form: 'FORM-' + form, why: 'WHY', source: 'claude', status: 'ready', error: '', current: 1, revisions: [rev(1)], score: scored ? score(v, 1) : null, ...extra });
  const job = { id: ID, at: '2026-12-26T10:00:00.000Z', title: 'Orders </script><b>', request: { goal: 'g', audience: 'Architects', mode: 'claude' }, status: 'done', spec: { objective: 'See where orders go', assumptions: ['Sample numbers'] }, scoring: scored ? { by: 'x' } : null, bestFit: scored ? 'A' : null, candidates: [
    c('A', 'svg', 'flow', vote(5), { current: 2, revisions: [rev(1), rev(2)] }), c('B', 'd3', 'line', vote(3)), c('C', 'story', 'story', vote(4), { revisions: [{ ...rev(1), pass: false }], score: null })] };
  for (const f of ['A.1', 'A.2', 'B.1', 'C.1']) fs.writeFileSync(path.join(at, f + '.html'), '<p>page ' + f + '</p><script>1</script>');
  fs.writeFileSync(path.join(at, 'job.json'), JSON.stringify(job)); return { job, at };
}
const data = html => JSON.parse(html.match(/<script type="application\/json" id="data">([\s\S]*?)<\/script>/)[1]);
const answers = (key, votes, reviewer, extra = {}) => JSON.stringify({ visualizationLabReview: 1, pack: key.pack, rubricVersion, reviewer, saved: '2026-12-26T10:00:00Z', scores: Object.fromEntries(key.candidates.map(c => [c.key, { ...votes[c.id], why: 'w' + c.id }])), ...extra });

test('pack: the page carries the revisions Claude scored and nothing that says which is which', () => {
  const { job, at } = project(path.join(tmp, 'one')), pack = makePack(path.join(tmp, 'reviews'), ...fromProject(job, at));
  const html = fs.readFileSync(pack.page, 'utf8'), d = data(html), key = JSON.parse(fs.readFileSync(path.join(pack.dir, 'key.json')));
  assert.deepEqual(d.pictures.map(p => p.html).sort(), ['A.1', 'B.1'].map(f => '<p>page ' + f + '</p><script>1</script>'), 'the scored revision, not the current one, and no failed version');
  assert.deepEqual(Object.keys(d.pictures[0]).sort(), ['facts', 'html', 'key']); assert.equal(d.title, job.title); assert.equal(d.objective, 'See where orders go');
  for (const secret of ['LIBNAME', 'FORM-', 'Claude says so', 'WHY', ID, '"weight"', 'bestFit']) assert.ok(!html.includes(secret), secret + ' is in the page');
  assert.deepEqual(key.candidates.map(c => [c.id, c.lib, c.buildMode, c.dimension, c.revision, c.claude.teach]), [['A', 'svg', 'preset', '2D', 1, 5], ['B', 'd3', 'preset', '2D', 1, 3]]);
  assert.deepEqual(new Set(key.candidates.map(c => c.key)), new Set(d.pictures.map(p => p.key)));
  assert.match(html, /default-src 'none'/); assert.ok(!html.includes('/*@'), 'every placeholder is filled');
});
test('pack: a project with no scores uses the versions as they stand, and one version is not a comparison', () => {
  const { job, at } = project(path.join(tmp, 'two'), { scored: false }), [about, versions] = fromProject(job, at);
  assert.deepEqual(versions.map(v => [v.id, v.revision, v.votes]), [['A', 2, null], ['B', 1, null]]);
  assert.throws(() => makePack(path.join(tmp, 'reviews'), about, versions.slice(1)), /at least two/);
});

const key = { pack: 'p1', rubricVersion, title: 'T | <b>', candidates: [
  { key: 'k1', id: 'A', form: 'flow', lib: 'svg', buildMode: 'preset', dimension: '2D', claude: { ...vote(4), why: 'fine' } },
  { key: 'k2', id: 'B', form: 'both', lib: 'svg', buildMode: 'composite', dimension: '2D', claude: { ...vote(3), why: '' } }] };
test('scores: a file for another review, another rubric or with a gap is refused with the reason', () => {
  const good = { A: vote(5), B: vote(2) }; assert.deepEqual(readScores(key, answers(key, good, ' VV ')).votes.k1, { ...vote(5), why: 'wA' });
  for (const [text, why] of [['nope', /not a scores file/], ['{}', /not a scores file/], ['null', /not a scores file/], [answers({ ...key, pack: 'p2' }, good, 'x'), /another review/], [answers(key, good, 'x', { rubricVersion: '9' }), /another version/],
    [answers(key, { A: vote(5), B: vote(2, { teach: 6 }) }, 'x'), /missing or not 1 to 5/], [answers(key, { A: vote(5), B: vote(2, { visual: undefined }) }, 'x'), /missing/], [' '.repeat(100001), /too large/]])
    assert.throws(() => readScores(key, text), why);
});
test('report: agreement is counted by score, by order and by best version', () => {
  const by = (a, b) => ({ k1: a, k2: b });
  assert.deepEqual(together(key, by(vote(4), vote(3)), by(vote(4), vote(3))), { scores: 16, same: 16, near: 16, orders: 1, sameOrder: 1, bests: 1, sameBest: 1 });
  assert.deepEqual(together(key, by(vote(4), vote(3)), by(vote(2), vote(4))), { scores: 16, same: 0, near: 8, orders: 1, sameOrder: 0, bests: 1, sameBest: 0 });
  assert.deepEqual(together(key, by(vote(4), vote(3)), by(vote(4), vote(4))), { scores: 16, same: 8, near: 16, orders: 0, sameOrder: 0, bests: 1, sameBest: 0 }, 'a tie orders nothing');
  const a = agreement([{ key, scores: [{ reviewer: 'Ann', votes: by(vote(5), vote(3)) }, { reviewer: 'Bo', votes: by(vote(2), vote(4)) }] }]);
  assert.deepEqual([a.reviewers, a.withClaude.scores, a.withClaude.same, a.withClaude.sameBest, a.withEachOther.scores, a.withEachOther.sameBest], [2, 32, 8, 1, 16, 0]);
  assert.deepEqual(a.criteria[0], { id: 'teach', label: 'Teaches the objective', claude: 3.5, people: 3.5 });
  assert.deepEqual(a.reviews[0].parts, [{ name: 'Claude', preset: 80, composite: 60 }, { name: 'Reviewer 1', preset: 100, composite: 60 }, { name: 'Reviewer 2', preset: 40, composite: 80 }]);
  const text = markdown(a); assert.ok(!/Ann|\bBo\b/.test(text), 'no names in the report'); assert.match(text, /## T \\\| \\<b\\>/); assert.match(text, /counts from 2 reviewers and 1 comparison/);
});
test('report: without Claude\'s scores the reviewers are still compared with each other', () => {
  const a = agreement([{ key: { ...key, candidates: key.candidates.map(c => ({ ...c, claude: null })) }, scores: [{ reviewer: '1', votes: { k1: vote(5), k2: vote(3) } }] }]);
  assert.deepEqual([a.withClaude, a.withEachOther, a.criteria], [null, null, []]); assert.match(markdown(a), /none to compare/);
});
test('collect: a second file from the same reviewer replaces the first, and a wrong file is left out and named', () => {
  const dir = path.join(tmp, 'collect'); fs.mkdirSync(dir); fs.writeFileSync(path.join(dir, 'key.json'), JSON.stringify(key));
  fs.writeFileSync(path.join(dir, 'b.json'), answers(key, { A: vote(1), B: vote(1) }, 'Ann')); fs.writeFileSync(path.join(dir, 'a.json'), answers(key, { A: vote(5), B: vote(1) }, 'ann', { saved: '2026-12-27T10:00:00Z' })); fs.writeFileSync(path.join(dir, 'c.json'), '[]');
  const said = [], [r] = collect([dir], x => said.push(x)); assert.equal(r.scores.length, 1); assert.equal(r.scores[0].votes.k1.teach, 5); assert.match(said.join(), /^c\.json is left out/);
});
test('command: packs the newest project, reports what came back and says what is missing', () => {
  const home = path.join(tmp, 'home'), run = (...a) => spawnSync(process.execPath, [path.join(root, 'bin/vislab.mjs'), 'review', ...a], { encoding: 'utf8', env: { ...process.env, VISLAB_HOME: home } });
  assert.match(run('pack').stderr, /no Studio project yet/); assert.match(run().stderr, /Usage/);
  project(path.join(home, 'studio')); const made = run('pack'); assert.equal(made.status, 0, made.stderr);
  const base = path.join(home, 'studio/reviews'), [pack] = fs.readdirSync(base), k = JSON.parse(fs.readFileSync(path.join(base, pack, 'key.json'))); assert.ok(made.stdout.includes(path.join(base, pack)));
  assert.match(run('report').stderr, /No scores yet/);
  fs.writeFileSync(path.join(base, pack, 'scores.json'), answers(k, { A: vote(5), B: vote(2) }, 'x'));
  const r = run('report'); assert.equal(r.status, 0, r.stderr); assert.match(r.stdout, /Claude and each reviewer \| 8 of 16 \| 16 of 16 \| 1 of 1 \| 1 of 1/); assert.ok(fs.existsSync(path.join(base, pack, 'report.md')));
});
