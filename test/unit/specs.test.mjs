// Every spec in the repo passes check_spec (model + check at defaults and at every control's min and max),
// and the built-in models behave as their lessons claim.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { spawnSync } from 'child_process';
import { root, json } from '../helpers.mjs';

const checkSpec = specPath => {
  const r = spawnSync(process.execPath, [path.join(root, 'kit/check_spec.mjs'), specPath], { encoding: 'utf8' });
  return { ok: r.status === 0, out: r.stdout + r.stderr };
};
const exampleSpec = dir => {
  const d = path.join(root, 'examples', dir), ex = JSON.parse(fs.readFileSync(path.join(d, 'lesson.json'), 'utf8'));
  return { ...ex.spec, modelCode: fs.readFileSync(path.join(d, 'model.js'), 'utf8'), checkCode: fs.readFileSync(path.join(d, 'check.js'), 'utf8') };
};
const load = spec => new Function(spec.modelCode + '\n' + spec.checkCode + '\nreturn { model, check };')();
const defaults = spec => Object.fromEntries(spec.params.map(q => [q.id, q.value]));

const work = path.join(root, '.work/specs'); fs.mkdirSync(work, { recursive: true });

for (const dir of ['projectile', 'rocket', 'pipeline', 'terms']) {
  test(`example ${dir}: check_spec ok (defaults, extremes and expectAtDefaults)`, () => {
    const spec = exampleSpec(dir);
    assert.ok(spec.expectAtDefaults, `${dir} needs expectAtDefaults: the examples are what the skill tells builders to copy`);
    const p = path.join(work, dir + '.spec.json'); fs.writeFileSync(p, JSON.stringify(spec));
    const r = checkSpec(p);
    assert.ok(r.ok, r.out.slice(0, 800));
  });
}

const gal = json('gallery/gallery.json');
for (const slug of gal.order.filter(s => !gal.refs[s])) {
  test(`gallery ${slug}: check_spec ok`, () => {
    const r = checkSpec(path.join(root, 'gallery/items', slug, 'spec.json'));
    assert.ok(r.ok, r.out.slice(0, 800));
  });
}

// check_spec and verify move one control at a time away from the defaults, and the gallery sweep sets all of them to their
// minimum or all to their maximum. A learner can set any mix, so the check has to hold there too (Orbits and escape called
// an escaping launch a crash at a high speed with an upward angle, which none of those reached).
test('gallery: every lesson\'s check holds at every combination of its controls\' minimum, default and maximum', () => {
  const failures = [];
  for (const slug of gal.order.filter(s => !gal.refs[s])) {
    const spec = json(`gallery/items/${slug}/spec.json`), { check } = load(spec);
    let combos = [{}];
    for (const q of spec.params) combos = combos.flatMap(p => [...new Set([q.min, q.value, q.max])].map(v => ({ ...p, [q.id]: v })));
    assert.ok(combos.length <= 3 ** 6, `${slug}: ${combos.length} combinations is too many to sweep here`);
    for (const p of combos) {
      let r; try { r = check(p); } catch (e) { r = { pass: false, detail: 'check threw: ' + e.message }; }
      if (!r || r.pass !== true) failures.push(`${slug} ${JSON.stringify(p)}: ${String(r && r.detail).slice(0, 200)}`);
    }
  }
  assert.deepEqual(failures, []);
});

test('lesson claims: Orbits and escape calls a launch a crash only when the path comes back down to the surface', () => {
  const spec = json('gallery/items/orbits-escape/spec.json'), { model } = load(spec), P = defaults(spec);
  const fate = p => { const m = model({ ...P, ...p }); return [m.outcome, !!m.impact]; };
  // Above escape speed and pointing up, the body is already past the low point of its open path: it leaves, on any planet mass
  for (const p of [{ speed: 12, angle: 45 }, { speed: 11.5, angle: 20 }, { speed: 12, angle: 45, planetMass: 0.5 }, { speed: 10, angle: 45, planetMass: 0.5 }])
    assert.deepEqual(fate(p), ['escape', false], JSON.stringify(p));
  // Below escape speed the same upward launch rises, falls back and hits the surface
  assert.deepEqual(fate({ speed: 8.5, angle: 45 }), ['crash', true]);
  assert.deepEqual(fate({ speed: 12, angle: 45, planetMass: 2 }), ['crash', true]);
  // Level launches are unchanged: an ellipse at the defaults, an escape at 12 km/s, a crash at 5 km/s
  assert.equal(fate({})[0], 'ellipse'); assert.equal(fate({ speed: 12 })[0], 'escape'); assert.deepEqual(fate({ speed: 5 }), ['crash', true]);
});

test('check_spec rejects a spec whose defaults show nothing', () => {
  const bad = { title: 'bad', objective: 'x', params: [{ id: 'n', label: 'n', min: 0, max: 10, step: 1, value: 0, unit: '' }],
    modelCode: 'function model(p) { return { points: [] }; }', checkCode: 'function check(p) { return { pass: true, detail: "ok" }; }', expectAtDefaults: 'm.points.length > 0' };
  const p = path.join(work, 'bad.spec.json'); fs.writeFileSync(p, JSON.stringify(bad));
  const r = checkSpec(p);
  assert.ok(!r.ok, 'a spec with empty data at defaults must fail');
  assert.match(r.out, /empty|expectAtDefaults/);
  // empties at a slider's extreme are warnings, NaN there is still an issue
  const edge = { ...bad, modelCode: 'function model(p) { return { points: p.n === 0 ? [] : [1, 2], v: p.n === 10 ? NaN : 1 }; }', params: [{ ...bad.params[0], value: 5 }] };
  const pe = path.join(work, 'edge.spec.json'); fs.writeFileSync(pe, JSON.stringify(edge));
  const re = checkSpec(pe);
  assert.ok(!re.ok); assert.match(re.out, /n=10: result.v contains NaN/); assert.match(re.out, /"warnings": \[\s*"n=0: result.points is empty"/);
});

test('models are deterministic: two calls with the same params give identical output', () => {
  for (const dir of ['projectile', 'rocket', 'pipeline', 'terms']) {
    const spec = exampleSpec(dir), { model } = load(spec), P = defaults(spec);
    assert.equal(JSON.stringify(model(P)), JSON.stringify(model(P)), dir);
  }
  for (const slug of gal.order.filter(s => !gal.refs[s])) {
    const spec = json(`gallery/items/${slug}/spec.json`), { model } = load(spec), P = defaults(spec);
    assert.equal(JSON.stringify(model(P)), JSON.stringify(model(P)), slug);
  }
});

test('lesson claims: rocket escapes at defaults; with little thrust, a heavy rocket and little propellant it never lifts off', () => {
  const spec = exampleSpec('rocket'), { model } = load(spec), P = defaults(spec);
  assert.equal(model(P).outcome, 'escape');
  assert.equal(model({ ...P, thrustMN: spec.params[0].min, massT: spec.params[1].max, propFraction: spec.params[2].min }).outcome, 'no-liftoff');
  assert.equal(model({ ...P, thrustMN: spec.params[0].min, massT: spec.params[1].max }).outcome, 'falls-back', 'with lots of propellant it lifts off late and falls back');
});

test('lesson claims: projectile range peaks at 45 degrees and 30/60 land together', () => {
  const spec = exampleSpec('projectile'), { model } = load(spec), P = defaults(spec);
  const range = a => model({ ...P, angle: a }).range;
  assert.ok(range(45) > range(30) && range(45) > range(60));
  assert.ok(Math.abs(range(30) - range(60)) < 1e-6);
});

test('lesson claims: key terms are unique, in weight order, and the count follows the control', () => {
  const spec = exampleSpec('terms'), { model } = load(spec), P = defaults(spec);
  for (const n of [6, 12, 20]) {
    const m = model({ ...P, topN: n });
    assert.equal(m.terms.length, n);
    assert.equal(new Set(m.terms.map(t => t.text)).size, n);
    assert.ok(m.terms.every((t, i) => i === 0 || m.terms[i - 1].weight >= t.weight));
  }
});

test('choice buttons fit one row in a course page on a phone (338 px): about 6.6 px a letter and 22 px a button', () => {
  for (const s of fs.readdirSync(path.join(root, 'gallery/items'))) {
    const j = json(`gallery/items/${s}/spec.json`); if (!(j.ui && j.ui.choiceButtons)) continue;
    for (const p of j.params) if (p.labels) { const w = p.labels.join('').length * 6.6 + p.labels.length * 22 + 8; assert.ok(w <= 338, `${s}: "${p.labels.join('", "')}" needs about ${Math.round(w)} px`); }
  }
});
