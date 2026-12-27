// The Studio in a browser, both modes, from the brief to a saved file. Claude is a stand-in that replays an example.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { root, read, json, launch, audit } from '../helpers.mjs';
import { unzip } from '../../src/zip.mjs';
import { pictureSize } from '../../studio/slides.mjs';
import { serve } from '../../studio/server.mjs';
import { rubric } from '../../kit/scoring.mjs';
import { collect, agreement } from '../../studio/review.mjs';

let browser; before(async () => { browser = await launch(); }); after(() => browser?.close());
const spec = { ...json('examples/rocket/lesson.json').spec, modelCode: read('examples/rocket/model.js'), checkCode: read('examples/rocket/check.js') };
const code = (color, broken) => `window.lab = { mount(root, p) { this.root = root; this.update(p); },
  update(p) { ${broken ? 'throw new Error("boom");' : ''} const m = model(p); this.root.innerHTML = '<div style="padding:16px;font:600 18px system-ui;color:#123">' + Object.keys(m).length + ' fields</div><svg width="300" height="110" role="img" aria-label="shapes"><rect x="10" y="10" width="180" height="80" fill="${color}"/><circle cx="240" cy="50" r="30" fill="#b0480f"/></svg>'; },
  destroy() { if (this.root) this.root.innerHTML = ''; } };`;
const sent = [];
const ask = async (prompt, images, signal) => {
  sent.push({ prompt, images: images.length });
  if (prompt.startsWith('You did not build')) { const one = (n, why) => ({ teach: n, faithful: 5, clarity: 4, interaction: 4, accessibility: 5, visual: 4, performance: 5, simplicity: 5, why }); return JSON.stringify({ A: one(5, 'Clear.'), B: one(3, 'Plain.'), C: one(3, 'x') }); }
  if (/\nRequest: \{"goal"/.test(prompt)) return 'Here it is:\n' + JSON.stringify({ ...spec, forms: [{ library: 'svg', form: 'step diagram', why: 'Shows order.' }, { library: 'd3', form: 'line chart', why: 'Shows change.' }, { library: 'story', form: 'animated story', why: 'Shows a journey.' }] });
  if (/Take forever/.test(prompt)) return new Promise((_, no) => signal.addEventListener('abort', () => no(new DOMException('Stopped.', 'AbortError'))));
  if (/Change requested/.test(prompt)) return JSON.stringify({ code: code('#0b6b3a'), form: 'x', explanation: 'Now green.' });
  if (/Problems reported/.test(prompt)) return JSON.stringify({ code: code('#5a2ca0'), form: 'x', explanation: 'Fixed.' });
  return JSON.stringify({ code: code('#2b59c3', /Library: Story/i.test(prompt)), form: '', explanation: 'A stand-in.' });
};
async function open(claude, name) {
  const dir = path.join(root, '.work', name); fs.rmSync(dir, { recursive: true, force: true });
  const s = await serve({ claude, dir, gallery: path.join(dir, 'gallery') }), ctx = await browser.newContext({ viewport: { width: 1280, height: 1000 }, acceptDownloads: true }), page = await ctx.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message)); await page.goto(s.url);
  return { s, page, errors, dir, close: async () => { await ctx.close(); await s.close(); } };
}
const clean = async (page, where) => { assert.deepEqual(await audit(page), [], where); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), where + ' overflows'); };
const phone = async (page, where) => { await page.setViewportSize({ width: 390, height: 844 }); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), where + ' overflows on a phone'); await page.setViewportSize({ width: 1280, height: 1000 }); };
const settled = (page, n) => page.waitForFunction(n => { const bad = document.querySelector('[role=alert]'); if (bad) throw Error(bad.textContent); const v = [...document.querySelectorAll('[data-version]')]; return v.length === n && v.every(x => ['ready', 'failed'].includes(x.dataset.status)) && ![...document.querySelectorAll('button')].some(b => b.textContent === 'Stop'); }, n, { timeout: 400000 });
const save = async (page, format) => { const [d] = await Promise.all([page.waitForEvent('download', { timeout: 120000 }), page.click(`[data-format=${format}]`)]); return { name: d.suggestedFilename(), data: fs.readFileSync(await d.path()) }; };

test('Claude mode: brief, three versions, a repair, the review, a change in words, a pick, and every file it saves', { timeout: 900000 }, async () => {
  const { page, errors, close, s, dir } = await open({ ask, via: 'cli', label: 'a stand-in' }, 'studio-claude');
  try {
    await clean(page, 'Describe'); await phone(page, 'Describe');
    assert.equal(await page.textContent('#go'), 'Generate 3 visuals');
    await page.click('#go'); await settled(page, 3);
    assert.deepEqual(await page.$$eval('[data-version]', ns => ns.map(n => n.dataset.status)), ['ready', 'ready', 'failed'], await page.textContent('#cards'));
    assert.match(sent[0].prompt, /1846000/, 'the numbers go into the spec request');
    assert.equal(sent.find(x => x.prompt.startsWith('You did not build')).images, 4, 'two pictures for each version that passed');
    assert.match(await page.textContent('[data-version=A]'), /Best fit/);
    assert.match(await page.textContent('[data-version=C]'), /boom/);
    await clean(page, 'Compare'); await phone(page, 'Compare');
    await page.click('text=Fix and retry'); await page.waitForFunction(() => document.querySelector('[data-version=C]').dataset.status === 'ready', null, { timeout: 200000 });
    await page.click('#pin-A'); await page.click('#pin-B'); await page.click('text=Compare pinned (2/2)');
    assert.equal(await page.locator('dialog iframe').count(), 2); await page.click('#closeDialog');
    await page.click('[aria-label="Inspect A"]'); await page.waitForSelector('iframe');
    const inner = page.frames().find(f => f.url().includes('/preview/')); await inner.waitForFunction(() => window.__ready);
    assert.match(await inner.evaluate(async () => { try { await fetch('/api/jobs'); return 'reached'; } catch { return 'blocked'; } }), /blocked/, 'a preview cannot call the Studio');
    assert.equal(await inner.evaluate(() => { try { return parent.document.title; } catch { return 'blocked'; } }), 'blocked');
    await clean(page, 'Inspect'); await phone(page, 'Inspect');
    await page.click('text=Use this version'); await page.waitForSelector('#ask');
    await clean(page, 'Refine'); await phone(page, 'Refine');
    await page.fill('#ask', 'Make it green'); await page.click('#apply');
    await page.waitForFunction(() => /revision 2/.test(document.querySelector('h1').parentElement.textContent), null, { timeout: 200000 });
    await page.fill('#notes', 'Say "why" first <b>& pause</b>'); await Promise.all([page.waitForResponse(r => /\/change\//.test(r.url())), page.click('#saveRevision')]);
    const html = await save(page, 'html'); assert.match(html.name, /\.html$/); assert.match(String(html.data), /#0b6b3a/);
    assert.deepEqual([...(await save(page, 'png')).data.subarray(1, 4)].map(b => String.fromCharCode(b)).join(''), 'PNG');
    assert.match(String((await save(page, 'course')).data), /learnerPrompts|predict/i);
    const lesson = JSON.parse((await save(page, 'lesson')).data); assert.equal(lesson.lesson.versions[0].lib, 'svg'); assert.equal(lesson.lesson.notes, 'Say "why" first <b>& pause</b>');
    // a slide: the finished picture and a link, to the page beside it or to the address given
    const slide = async address => {
      await page.click('[data-format=slides]'); await clean(page, 'Save as a slide'); if (address) await page.fill('#address', address);
      const [d] = await Promise.all([page.waitForEvent('download', { timeout: 120000 }), page.click('#saveSlide')]); return { name: d.suggestedFilename(), files: unzip(fs.readFileSync(await d.path())) };
    };
    const both = await slide(''), deck = Object.keys(both.files).find(f => f.endsWith('.pptx')), beside = Object.keys(both.files).find(f => f.endsWith('.html'));
    assert.match(both.name, /-slide\.zip$/); assert.match(String(both.files[beside]), /#0b6b3a/, 'the page of the revision shown');
    assert.ok(String(unzip(both.files[deck])['ppt/slides/_rels/slide1.xml.rels']).includes('Target="' + path.basename(beside) + '" TargetMode="External"'));
    const one = await slide('https://example.org/visual?a=1&b=2'); assert.match(one.name, /\.pptx$/);
    assert.ok(String(one.files['ppt/slides/_rels/slide1.xml.rels']).includes('Target="https://example.org/visual?a=1&amp;b=2"'));
    assert.match(String(one.files['ppt/notesSlides/notesSlide1.xml']), /Say &quot;why&quot; first/);
    const drawn = await page.evaluate(async b64 => { const i = new Image(); i.src = 'data:image/png;base64,' + b64; await i.decode(); return [i.naturalWidth, i.naturalHeight]; }, one.files['ppt/media/image1.png'].toString('base64'));
    assert.deepEqual(drawn, [pictureSize.width, pictureSize.height]);
    for (const [name, data] of Object.entries(one.files)) if (/xml$|rels$/.test(name)) assert.equal(await page.evaluate(x => new DOMParser().parseFromString(x, 'application/xml').querySelector('parsererror')?.textContent || '', String(data)), '', name);
    await page.click('[data-format=slides]'); await page.fill('#address', 'example'); await page.click('#saveSlide'); await page.waitForSelector('dialog [role=alert]:visible'); await page.click('#closeDialog');
    // the course bundle: pasted into another page as it is, it runs in its frame and passes its check
    const course = unzip((await save(page, 'bundle')).data), inBundle = f => String(course[Object.keys(course).find(k => k.endsWith('/' + f))]), handed = JSON.parse(inBundle('lesson.json'));
    assert.deepEqual([handed.winner, handed.revision, handed.check.pass, handed.speakerNotes], ['A', 2, true, 'Say "why" first <b>& pause</b>']); assert.doesNotMatch(inBundle('visual.html'), /Say "why" first/);
    const deckPage = await page.context().newPage(); await deckPage.setContent('<!doctype html><title>Course</title><style>body{color:red}</style><h1>Slide</h1>' + inBundle('embed.html'));
    const lab = await (await deckPage.waitForSelector('iframe.lab-embed')).contentFrame(); await lab.waitForFunction(() => window.__ready);
    assert.equal(await lab.evaluate(() => window.__check.pass), true); assert.equal(await lab.evaluate(() => { try { return parent.document.title; } catch { return 'blocked'; } }), 'blocked');
    assert.ok(await lab.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1), 'the whole visual fits its frame'); await deckPage.close();
    // the shared gallery: a folder with an index, no server and no repository; adding again replaces
    await page.click('[data-format=gallery]'); await page.waitForSelector('dialog[open]', { timeout: 120000 }); assert.match(await page.textContent('dialog'), /Added to the gallery/); await clean(page, 'Added to the gallery'); await page.click('#closeDialog');
    await page.click('[data-format=gallery]'); await page.waitForSelector('dialog[open]', { timeout: 120000 }); assert.match(await page.textContent('dialog'), /Updated in the gallery/); await page.click('#closeDialog');
    const shared = await page.context().newPage(), seen = []; shared.on('pageerror', e => seen.push(e.message)); await shared.goto(pathToFileURL(path.join(dir, 'gallery/index.html')).href);
    assert.equal(await shared.locator('li').count(), 1); assert.ok(await shared.evaluate(async () => { const i = document.images[0]; i.loading = 'eager'; await i.decode(); return i.naturalWidth === 1600; })); assert.deepEqual(await audit(shared), [], 'the gallery index');
    await shared.click('li a'); await shared.waitForFunction(() => window.__ready); assert.deepEqual(seen, []); await shared.close();
    const added = path.join(dir, 'gallery', fs.readdirSync(path.join(dir, 'gallery')).find(f => !f.endsWith('.html'))), all = fs.readdirSync(added).filter(f => !f.endsWith('.png')).map(f => fs.readFileSync(path.join(added, f), 'utf8')).join('');
    assert.ok(!all.includes('Say \\"why\\"') && !all.includes('id="speakerNotes"'), 'speaker notes stay with the speaker');
    // the saved page opens on its own, with the notes closed until the speaker opens them
    const file = path.join(dir, 'saved.html'), saved = await page.context().newPage(), bad = []; fs.writeFileSync(file, html.data);
    saved.on('pageerror', e => bad.push(e.message)); await saved.goto(pathToFileURL(file).href);
    assert.equal(await saved.isVisible('#speakerNotes div'), false); await saved.click('#speakerNotes summary');
    assert.equal(await saved.textContent('#speakerNotes div'), 'Say "why" first <b>& pause</b>'); assert.deepEqual(await audit(saved), [], 'the saved page'); assert.deepEqual(bad, []); await saved.close();
    // a change can be stopped, and stopping leaves the revision as it was
    await page.fill('#ask', 'Take forever'); await page.click('#apply'); await page.click('#stop');
    await page.waitForSelector('[role=alert]'); assert.match(await page.textContent('[role=alert]'), /Stopped/); assert.match(await page.textContent('h1 >> xpath=..'), /revision 2/);
    await page.click('text=1 · Original'); await page.waitForFunction(() => /revision 1/.test(document.querySelector('h1').parentElement.textContent));
    const id = (await page.evaluate(() => location.hash)).split('/')[1]; assert.equal(s.engine.get(id).winner, 'A');
    await page.evaluate(id => { location.hash = 'compare/' + id; }, id); await page.waitForSelector('#cards'); assert.match(await page.textContent('[data-version=A] .score'), /^\d+ \/ 100$/, 'the scores stay after a change');
    await page.evaluate(id => { location.hash = 'refine/' + id + '/A'; }, id); await page.waitForSelector('#ask');
    await page.reload(); await page.waitForSelector('#ask'); assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('Direct mode: no model, three pictures of the table, edits by field', { timeout: 900000 }, async () => {
  const { page, errors, close } = await open({ ask: null, via: null, label: 'Claude is not connected.' }, 'studio-direct');
  try {
    assert.ok(await page.isDisabled('#mode-claude')); assert.equal(await page.getAttribute('#mode-direct', 'aria-pressed'), 'true');
    await page.fill('#table', 'A,B\nx,1'); await page.click('#go'); assert.match(await page.textContent('[role=alert]'), /2 to 32 rows/);
    const shared = () => page.textContent('[aria-label="Shared data"]');
    await page.fill('#table', 'Records,Outcome\n"€1,200",Loaded\n€300,Held'); assert.match(await shared(), /1,500 records, euros.*Loaded80\.0%/);
    // the reviewer's three tables: a number with two readings is asked about, mixed units stop, a column that is not drawn is named
    await page.fill('#table', 'Outcome,Orders\nA,"1,5"\nB,"2,5"'); assert.match(await shared(), /“1,5” \(row 1, Orders\) is not clear/); await clean(page, 'Number format asked'); await phone(page, 'Number format asked');
    await page.click('#go'); await page.waitForFunction(() => /is not clear/.test(document.querySelector('[role=alert]')?.textContent));
    await page.click('text=Decimal comma: 1,5 is 1.5'); assert.match(await shared(), /4 orders.*1\.5.*2\.5.*read with a decimal comma/); assert.equal(await page.inputValue('#numbers'), 'comma');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'numbers', 'the keyboard stays with the choice');
    await page.selectOption('#numbers', 'point'); assert.match(await shared(), /does not fit a decimal point/); await page.selectOption('#numbers', 'auto');
    await page.fill('#table', 'Outcome,Orders\nA,20%\nB,3'); assert.match(await shared(), /mix percent with plain numbers/);
    await page.fill('#table', 'Outcome,Orders\nA,20%\nB,30%'); assert.match(await shared(), /Orders, percent/); assert.doesNotMatch(await shared(), /Share(?!d)/);
    await page.fill('#table', 'Outcome,Orders,Revenue\nA,10,300\nB,12,500'); assert.match(await shared(), /22 orders.*Not drawn: Revenue\. One chart shows one column of numbers, here Orders\./);
    await page.fill('#table', 'A,B\nx,1'); assert.match(await shared(), /2 to 32 rows/, 'the preview says why');
    await page.setInputFiles('input[type=file]', { name: 'big.csv', mimeType: 'text/csv', buffer: Buffer.alloc(100001, 'a,1\n') });
    await page.waitForFunction(() => /big\.csv is too large/.test(document.querySelector('[role=alert]')?.textContent));
    await page.click('text=Support queue'); await page.fill('#alternatives', '3'); assert.equal(await page.textContent('#go'), 'Build 3 visuals');
    await page.click('#go'); await settled(page, 3);
    assert.deepEqual(await page.$$eval('[data-version]', ns => ns.map(n => n.dataset.status)), ['ready', 'ready', 'ready'], await page.textContent('#cards'));
    for (const [id, form] of [['A', 'bar chart'], ['B', 'Pareto chart'], ['C', 'share of total']]) { const card = await page.textContent(`[data-version=${id}]`); assert.match(card, /Built from your table/); assert.ok(card.includes(form), card); }
    assert.doesNotMatch(await page.textContent('#cards'), /Verified example/, 'no version with other numbers');
    assert.equal(await page.locator('.score').count(), 0, 'no scores without a reviewer');
    await clean(page, 'Direct compare');
    await page.click('[aria-label="Inspect A"]'); await page.waitForSelector('text=Your call'); await page.click('text=Use this version');
    await page.waitForSelector('#title'); assert.equal(await page.locator('#ask').count(), 0);
    await page.fill('#title', 'Where requests end up'); await page.fill('#v-count', '2'); await page.click('#saveRevision');
    await page.waitForFunction(() => /revision 2/.test(document.querySelector('h1').parentElement.textContent), null, { timeout: 200000 });
    const html = String((await save(page, 'html')).data); assert.match(html, /Where requests end up/); assert.match(html, /"value":780/);
    await clean(page, 'Direct refine'); assert.deepEqual(errors, []);
  } finally { await close(); }
});

// What a reader sees of a drawing: every word at 11 px or more, inside the picture, and on no other word.
const readable = page => page.evaluate(() => {
  const svg = document.querySelector('[aria-label=Picture] svg'), room = svg.getBoundingClientRect(), out = [], all = [...svg.querySelectorAll('tspan')].filter(t => t.textContent.trim()).map(t => ({ said: t.textContent, size: parseFloat(getComputedStyle(t).fontSize), box: t.getBoundingClientRect() }));
  for (const [i, a] of all.entries()) {
    if (a.size < 11) out.push(a.said + ' is ' + a.size + ' px'); if (a.box.left < room.left - 1 || a.box.right > room.right + 1 || a.box.bottom > room.bottom + 1) out.push(a.said + ' leaves the picture');
    for (const b of all.slice(i + 1)) if (Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left) > 1 && Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top) > 4) out.push(a.said + ' covers ' + b.said);
  }
  return out;
});
test('Direct mode: every version is a picture of the table, the columns can be chosen, and a gap is shown', { timeout: 900000 }, async () => {
  const { page, errors, close, s } = await open({ ask: null, via: null, label: 'Claude is not connected.' }, 'studio-pictures');
  const [adds, gap, regions] = [...read('docs/v0.37.md').matchAll(/```csv\n([\s\S]*?)```/g)].map(m => m[1]), shared = () => page.textContent('[aria-label="Shared data"]'), offered = () => page.$$eval('#pictures li', ns => ns.map(n => n.textContent));
  // builds what is on the page, then opens every version by itself, wide and at phone width
  const build = async forms => {
    const label = await page.textContent('#go'); assert.equal(label, `Build ${forms.length} visual${forms.length === 1 ? '' : 's'}`); await page.click('#go'); await settled(page, forms.length);
    const id = (await page.evaluate(() => location.hash)).split('/')[1], job = s.engine.get(id);
    assert.deepEqual(job.candidates.map(c => [c.form, c.status, c.source]), forms.map(f => [f, 'ready', 'table']), JSON.stringify(job.candidates.map(c => [c.form, c.error, c.revisions.at(-1)?.checks.filter(k => k.pass === false)])));
    await clean(page, 'compare ' + forms[0]); await phone(page, 'compare ' + forms[0]); const one = await page.context().newPage(); one.on('pageerror', e => errors.push(e.message));
    for (const c of job.candidates) for (const width of [1100, 390]) {
      await one.setViewportSize({ width, height: 844 }); await one.goto(s.url + `preview/${id}/${c.id}/${c.revisions.at(-1).n}`); await one.waitForFunction(() => window.__ready); const where = `${c.form} at ${width}`;
      assert.equal(await one.evaluate(() => window.__check.pass), true, where); assert.ok(await one.evaluate(() => document.documentElement.scrollWidth <= innerWidth), where + ' overflows');
      if (c.form !== 'bar chart') assert.deepEqual(await readable(one), [], where);
      assert.deepEqual(await audit(one), [], where);
    }
    await one.close(); return job;
  };
  const back = async () => { await page.evaluate(() => { location.hash = ''; }); await page.waitForSelector('#table'); };
  try {
    await page.selectOption('#purpose', 'volume'); await page.fill('#alternatives', '5'); await page.fill('#table', adds);
    assert.match(await shared(), /“Total” is read as the total of the other rows, so it is not drawn as one of them\./); assert.match(await shared(), /It can also be drawn as: Pareto chart\./);
    const five = ['waterfall chart', 'Sankey', 'share of total', 'bar chart', 'key numbers']; assert.deepEqual(await offered(), five); await clean(page, 'pictures listed'); await phone(page, 'pictures listed');
    const job = await build(five); for (const c of job.candidates) assert.match(JSON.stringify(c.revisions[0].input), /1846000/, c.form);
    await back(); await page.fill('#table', gap); assert.match(await shared(), /The other rows add up to 1,992,000, not 2,000,000\./); assert.match(await shared(), /This table gives 4 of the 5 you asked for\. The rows do not add up to Total, so there are no shares\./);
    await page.check('#examples'); assert.equal(await page.textContent('#go'), 'Build 5 visuals'); await page.uncheck('#examples');
    await build(['waterfall chart', 'Sankey', 'bar chart', 'key numbers']);
    await back(); await page.fill('#table', regions); assert.match(await shared(), /“West” is in 2 rows\. Choose what to do/); await clean(page, 'repeats asked'); await phone(page, 'repeats asked');
    await page.click('button:text-is("Add them up")'); assert.equal(await page.inputValue('#same'), 'sum'); assert.match(await shared(), /4 rows became 2/); assert.equal(await page.evaluate(() => document.activeElement.id), 'same', 'the keyboard stays with the choice');
    await page.check('#more-0'); await page.check('#more-1'); assert.equal((await offered())[0], 'bars side by side'); await page.check('#parts'); assert.deepEqual((await offered()).slice(0, 2), ['stacked bar chart', 'bars side by side']); await clean(page, 'columns chosen'); await phone(page, 'columns chosen');
    await page.fill('#alternatives', '2'); await build(['stacked bar chart', 'bars side by side']);
    await back(); await page.selectOption('#measure', 'On time'); assert.match(await shared(), /Choose what to do/, 'a rate is not added up because orders were'); assert.equal(await page.locator('button:text-is("Add them up")').count(), 0); await page.selectOption('#same', 'average'); assert.match(await shared(), /Simple average of On time, percent/);
    await page.fill('#table', 'Reason,Tickets\nPassword reset after a holiday,800\nBilling question,400\nShipping delay on foreign orders,200\nBroken link,100\nFeature request,50\nAccount closed by mistake,25\nOther,12\nRefund,6'); await page.fill('#goal', 'Show a Pareto of the reasons'); await page.fill('#alternatives', '1'); await build(['Pareto chart']);
    // 0.37.1: a second column that misses its total, and one record missing in two billion
    const [second, one] = [...read('docs/v0.37.1.md').matchAll(/```csv\n([\s\S]*?)```/g)].map(m => m[1]);
    await back(); await page.fill('#goal', 'Show how the load is accounted for'); await page.fill('#alternatives', '5'); await page.fill('#table', second); await page.check('#more-0'); assert.match(await shared(), /Under Revenue the other rows add up to 800, not 950\./); await clean(page, 'second total'); await phone(page, 'second total');
    await page.fill('#table', one); assert.match(await shared(), /The other rows add up to 1,999,999,999, not 2,000,000,000\./); assert.match(await shared(), /so there are no shares/); await build(['waterfall chart', 'Sankey', 'bar chart', 'key numbers']);
    // long names on two lines, on rows too small for their own height, stay off each other
    await back(); await page.fill('#goal', 'Show a Sankey of the reasons'); await page.fill('#alternatives', '1'); await build(['Sankey']);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('Direct mode draws a flow, a sequence, an architecture diagram and a timeline from a pasted table', { timeout: 900000 }, async () => {
  const { page, errors, close } = await open({ ask: null, via: null, label: 'Claude is not connected.' }, 'studio-builders');
  const tables = [...read('docs/v0.31.md').matchAll(/```csv\n([\s\S]*?)```/g)].map(m => m[1]);
  try {
    await page.fill('#alternatives', '1');
    await page.fill('#table', 'From,To,Amount\nA,B,5\nB,A,3'); await page.click('#go');
    await page.waitForFunction(() => /circle/.test(document.querySelector('[role=alert]')?.textContent), null, { timeout: 10000 });
    for (const [i, kind] of ['flow', 'sequence', 'architecture', 'timeline'].entries()) {
      await page.evaluate(() => { location.hash = ''; }); await page.waitForSelector('#table');
      await page.fill('#alternatives', '1'); await page.fill('#table', tables[i]);
      assert.match(await page.textContent('[aria-label="Shared data"]'), new RegExp(kind, 'i')); await clean(page, kind + ' preview'); await phone(page, kind + ' preview');
      await page.click('#go'); assert.equal(await page.locator('text=goes in a circle').count(), 0, 'what went wrong before is gone'); await settled(page, 1);
      assert.equal(await page.getAttribute('[data-version=A]', 'data-status'), 'ready', await page.textContent('#cards'));
      await clean(page, kind + ' compare');
      await page.click('[aria-label="Inspect A"]'); await page.waitForSelector('iframe');
      const inner = page.frames().find(f => f.url().includes('/preview/')); await inner.waitForFunction(() => window.__ready); assert.equal(await inner.evaluate(() => window.__check.pass), true);
    }
    await page.click('text=Use this version'); await page.waitForSelector('#title');
    await page.fill('#title', 'The plan in weeks'); await page.click('#saveRevision');
    await page.waitForFunction(() => /revision 2/.test(document.querySelector('h1').parentElement.textContent), null, { timeout: 200000 });
    assert.match(String((await save(page, 'html')).data), /The plan in weeks/); assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('Claude mode fills a diagram: the data comes from the reply, the page passes every check, and a change in words edits the data', { timeout: 600000 }, async () => {
  const dir = path.join(root, '.work/studio-fill'), amounts = json('examples/flows/amounts.chart.json'); fs.rmSync(dir, { recursive: true, force: true });
  const reply = async prompt => prompt.startsWith('Give the data') ? JSON.stringify(/Call it Records/.test(prompt) ? { ...amounts, title: 'Records' } : amounts)
    : JSON.stringify({ ...spec, forms: [{ library: 'svg', form: 'Sankey', why: 'Shows amounts.', fill: 'flow' }] });
  const s = await serve({ claude: { ask: reply, via: 'cli', label: 'a stand-in' }, dir });
  try {
    const job = s.engine.create({ goal: 'Show where the records go', alternatives: 1 }), c = () => job.candidates[0]; await job.finished;
    assert.deepEqual([c().form, c().status, c().error], ['Sankey', 'ready', '']); assert.ok(c().revisions[0].checks.every(k => k.pass), JSON.stringify(c().revisions[0].checks));
    await s.engine.change(job.id, 'A', { ask: 'Call it Records' }).finished;
    assert.deepEqual([c().current, c().status, c().revisions[1].spec.title, c().revisions[1].input.title], [2, 'ready', 'Records', 'Records']);
  } finally { await s.close(); }
});

test('blind review: saved from Compare, scored from disk with no names in sight, and counted', { timeout: 900000 }, async () => {
  const { page, errors, close, dir } = await open({ ask, via: 'cli', label: 'a stand-in' }, 'studio-review'), ctx = page.context();
  try {
    await page.click('#go'); await settled(page, 3);
    const [d] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), page.click('#askPeople')]); await page.waitForSelector('dialog[open]');
    assert.match(await page.textContent('dialog'), /key\.json/); assert.deepEqual(await audit(page), [], 'the dialog');
    const file = path.join(dir, d.suggestedFilename()); await d.saveAs(file); assert.match(d.suggestedFilename(), /^review-[0-9a-f]{10}\.html$/);

    const r = await ctx.newPage(), asked = []; r.on('pageerror', e => errors.push(e.message)); r.on('request', q => { if (/^http/.test(q.url())) asked.push(q.url()); });
    await r.goto(pathToFileURL(file).href); assert.deepEqual(await audit(r), [], 'Start');
    assert.doesNotMatch(await r.innerText('body'), /step diagram|line chart|Claude|SVG|Best fit/, 'nothing says what made them');
    await r.click('text=Start with picture 1');
    for (const n of [1, 2]) {
      await r.waitForFunction(n => document.querySelector('h1').textContent === 'Picture ' + n, n);
      const inner = await (await r.waitForSelector('iframe')).contentFrame(); await inner.waitForFunction(() => window.__ready, null, { timeout: 60000 });
      assert.equal(await inner.evaluate(() => { try { return parent.document.title; } catch { return 'blocked'; } }), 'blocked', 'a picture cannot read the scores');
      if (n === 1) { assert.deepEqual(await audit(r), [], 'Picture'); await r.setViewportSize({ width: 390, height: 844 }); assert.ok(await r.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'fits a phone'); await r.setViewportSize({ width: 1280, height: 1000 }); }
      for (const [i, c] of rubric.entries()) { await r.focus(`input[name=${c.id}][value="3"]`); await r.keyboard.press('Space'); if (i % 2) await r.keyboard.press('ArrowRight'); }
      await r.fill('#why', 'Clear, <b>but</b> slow'); if (n === 1) await r.reload(), await r.click('text=/^Picture 1/'), assert.equal(await r.inputValue('#why'), 'Clear, <b>but</b> slow', 'a reload keeps what was scored'); await r.click('text=/^Next/');
    }
    assert.ok(await r.isDisabled('#save')); await r.fill('#who', 'V V'); assert.deepEqual(await audit(r), [], 'Save');
    const [out] = await Promise.all([r.waitForEvent('download'), r.click('#save')]), [pack] = fs.readdirSync(path.join(dir, 'reviews')), folder = path.join(dir, 'reviews', pack);
    assert.equal(out.suggestedFilename(), 'scores-' + pack + '-v-v.json'); await out.saveAs(path.join(folder, out.suggestedFilename()));
    const a = agreement(collect([folder], m => assert.fail(m))); assert.equal(a.reviewers, 1); assert.deepEqual(a.reviews[0].raters.map(x => [x.name, x.best, x.totals.B]), [['Claude', 'A', 82], ['Reviewer 1', null, 68]]); assert.equal(a.withClaude.scores, 16);
    assert.deepEqual(asked, [], 'nothing was fetched'); assert.deepEqual(errors, []);
  } finally { await close(); }
});
