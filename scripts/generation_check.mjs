// The generation check: run goals through the lab's own Draft spec and Generate, in the built page, and count what passes.
// Usage: ANTHROPIC_API_KEY=... node scripts/generation_check.mjs [goals.txt] [--limit n] [--model id]
// The page is opened in headless Chromium with a stand-in for the Claude viewer's `sample` capability that forwards each
// prompt to the Anthropic API, so the prompts tested are the ones the page sends (the AUTHORING.md blocks, as built).
// For each goal: New lab, type the goal, Draft spec, wait for the spec's own check, add versions A and B with the libraries
// the page proposes, wait for both previews, and record each version's status and problems. No repair is attempted: the
// number wanted is how often the first answer works.
// goals.txt holds one goal per line (# starts a comment); without it the page's eight starter goals are used.
// Writes .work/generation/report.json, which scripts/release_report.mjs picks up. Run it before and after changing a
// prompt block in AUTHORING.md. Needs `npm run build` and one `npm run build:gallery` first, like the browser tests.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sleep = ms => new Promise(r => setTimeout(r, ms));
// The JSON object in a model's reply: the reply itself, or the first {...} block when it came wrapped in prose or a code fence.
export function jsonFrom(text) {
  try { return JSON.parse(text); } catch (e) {}
  const a = text.indexOf('{'), b = text.lastIndexOf('}');
  if (a < 0 || b <= a) throw new Error('The reply held no JSON object.');
  return JSON.parse(text.slice(a, b + 1));
}

// Pure: the report from one record per goal ({ goal, spec: { ok, detail, issues }, versions: [{ id, lib, status, problems }] }).
export function summarize(runs, meta = {}) {
  const versions = runs.flatMap(r => r.versions.map(v => ({ ...v, goal: r.goal })));
  const ok = v => v.status === 'Check passed';
  const kind = v => /didn't include code|wasn't generated/i.test(v.problems.join(' ')) ? 'no usable code' : /library|could not load|failed to load/i.test(v.problems.join(' ')) ? 'library did not load'
    : v.status === 'Check failed' ? 'model check failed' : /empty|nothing visible/i.test(v.status + v.problems.join(' ')) ? 'drew nothing' : v.problems.length ? 'runtime error' : v.status || 'no result';
  const libs = [...new Set(versions.map(v => v.lib))].sort();
  const kinds = {};
  for (const v of versions.filter(v => !ok(v))) kinds[kind(v)] = (kinds[kind(v)] || 0) + 1;
  return { status: `${versions.filter(ok).length} of ${versions.length} first answers pass, from ${runs.filter(r => r.spec.ok).length} of ${runs.length} specs that passed their own check`,
    ...meta, goals: runs.length, specsPassed: runs.filter(r => r.spec.ok).length, versions: versions.length, passed: versions.filter(ok).length,
    byLibrary: libs.map(lib => ({ lib, versions: versions.filter(v => v.lib === lib).length, passed: versions.filter(v => v.lib === lib && ok(v)).length })),
    failuresByKind: kinds,
    failures: [...runs.filter(r => !r.spec.ok).map(r => `${r.goal.slice(0, 70)}: spec: ${r.spec.detail}`), ...versions.filter(v => !ok(v)).map(v => `${v.goal.slice(0, 70)}: ${v.id} (${v.lib}): ${v.status}${v.problems[0] ? ': ' + v.problems[0] : ''}`)],
    runs };
}

// One goal through the page. `answer(kind, prompt)` returns the model's reply as text: kind 'json' for Draft spec and Generate
// (prompt is a string), 'text' for chat (prompt is the JSON of the messages).
export async function runGoal(browser, labUrl, goal, answer, { wait = 180000 } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 2600 } });   // tall: previews out of view pause their frames
  await ctx.exposeFunction('__labAsk', (kind, prompt) => answer(kind, prompt));
  await ctx.addInitScript(() => {
    const sample = async messages => ({ text: await window.__labAsk('text', JSON.stringify(messages)) });
    sample.json = async prompt => { const t = await window.__labAsk('json', prompt); const a = t.indexOf('{'), b = t.lastIndexOf('}'); try { return JSON.parse(t); } catch (e) { return JSON.parse(t.slice(a, b + 1)); } };
    window.claude = { use: async name => name === 'sample' ? sample : {} };
  });
  const page = await ctx.newPage();
  const out = { goal, spec: { ok: false, detail: '', issues: [] }, versions: [] };
  const stored = () => page.evaluate(() => { try { return JSON.parse(localStorage.getItem('vislab:v1')); } catch (e) { return null; } });
  const until = async (test, ms) => { const t0 = Date.now(); for (;;) { const v = await test(); if (v || Date.now() - t0 > ms) return v; await sleep(400); } };
  try {
    await page.goto(labUrl); await sleep(600);
    await page.click('#btnNew'); await sleep(400);
    await page.fill('#goal', goal);
    await page.click('#btnSpec');
    // the spec is in when the button is back and the page has either a checked spec or an error banner
    const done = await until(async () => { const idle = await page.$eval('#btnSpec', b => b.textContent === 'Draft spec'); if (!idle) return null;
      const bad = await page.$eval('#specBox', b => { const e = b.querySelector('.banner.bad'); return e ? e.textContent : ''; }); if (bad) return { bad };
      const s = await stored(); return s && s.spec && s.specCheck ? { s } : null; }, wait);
    if (!done) { out.spec.detail = 'no spec within ' + wait / 1000 + ' s'; return out; }
    if (done.bad) { out.spec.detail = done.bad.slice(0, 300); return out; }
    out.spec = { ok: !!done.s.specCheck.pass, detail: String(done.s.specCheck.detail || '').slice(0, 300), issues: done.s.specProbe || [], title: done.s.spec.title };
    for (const id of ['A', 'B']) if (await page.$('#btnGen' + id)) await page.click('#btnGen' + id);
    await until(async () => { const st = await page.$$eval('.pane', ns => ns.map(n => n.querySelector('[data-r=status]').innerText));
      const s = await stored(); const want = (s && s.versions || []).length;
      const busy = await page.$$eval('.pane .spinner', ns => ns.length);
      return !busy && st.length >= 1 && st.every(x => x && x !== 'Running' && x !== 'Generating') && (want >= 2 || await page.$('.banner.bad')) ? true : null; }, wait);
    await sleep(1500);
    const s = await stored();
    const panes = await page.$$eval('.pane', ns => ns.map(n => ({ id: n.dataset.vid, status: n.querySelector('[data-r=status]').innerText,
      problems: [...n.querySelectorAll('[data-r=problems] li')].map(li => li.innerText.split('\n')[0].slice(0, 200)) })));
    const banner = await page.$eval('#specBox', b => { const e = b.querySelector('.banner.bad'); return e ? e.textContent : ''; });
    for (const id of ['A', 'B']) { const v = (s && s.versions || []).find(x => x.id === id), p = panes.find(x => x.id === id);
      out.versions.push({ id, lib: v ? v.lib : await page.$eval('#lib' + id, e => e.value).catch(() => 'unknown'), form: v ? v.form : '',
        status: v && p ? p.status : 'Not generated', problems: v && p ? p.problems : [banner.slice(0, 200)].filter(Boolean) }); }
  } catch (e) { out.spec.detail = out.spec.detail || 'harness error: ' + String(e.message || e).slice(0, 200); }
  finally { await ctx.close(); }
  return out;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) { console.error('Set ANTHROPIC_API_KEY. Without a key this check cannot run; the release report then lists it as not run.'); process.exit(2); }
  const model = opt('--model') || process.env.VISLAB_GEN_MODEL || 'claude-sonnet-5-5';
  const file = args.find((a, i) => !a.startsWith('--') && !['--limit', '--model'].includes(args[i - 1]));
  let goals = file ? fs.readFileSync(file, 'utf8').split(/\r?\n/).map(l => l.trim()).filter(l => l && !l.startsWith('#'))
    : JSON.parse(fs.readFileSync(path.join(root, 'src/starters.json'), 'utf8')).map(s => s[1]);
  if (opt('--limit')) goals = goals.slice(0, Number(opt('--limit')));
  const answer = async (kind, prompt) => {
    const messages = kind === 'text' ? JSON.parse(prompt) : [{ role: 'user', content: prompt }];
    for (let attempt = 0; ; attempt++) {
      const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST',
        headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
        body: JSON.stringify({ model, max_tokens: 16000, messages }) });
      if (r.ok) return (await r.json()).content.filter(c => c.type === 'text').map(c => c.text).join('');
      if (attempt >= 2 || ![429, 500, 529].includes(r.status)) throw new Error('Anthropic API ' + r.status + ': ' + (await r.text()).slice(0, 200));
      await sleep(5000 * (attempt + 1));
    }
  };
  const { startServer, labUrlForTests, launch } = await import('../test/helpers.mjs');
  const server = await startServer(), browser = await launch(), runs = [];
  try {
    const url = labUrlForTests(server, { name: 'generation' });
    for (const [i, goal] of goals.entries()) { const r = await runGoal(browser, url, goal, answer); runs.push(r);
      console.log(`${i + 1}/${goals.length} ${goal.slice(0, 60)} | spec ${r.spec.ok ? 'ok' : 'FAILED'} | ` + r.versions.map(v => `${v.id} ${v.lib}: ${v.status}`).join(' | ')); }
  } finally { await browser.close(); server.close(); }
  const report = summarize(runs, { model, at: new Date().toISOString() });
  const dir = path.join(root, '.work/generation'); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'report.json'), JSON.stringify(report, null, 2));
  console.log('\n' + report.status + '\n' + report.failures.map(f => '- ' + f).join('\n'));
}
