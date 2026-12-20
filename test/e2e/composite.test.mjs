import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
import { root, startServer, launch, labUrlForTests } from '../helpers.mjs';

test('paired views share a clock and selection across preview, HTML, course and toolkit', { timeout: 90000 }, async t => {
  const server = await startServer();
  t.after(server.close);
  const browser = await launch();
  t.after(() => browser.close());
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  fs.mkdirSync(path.join(root, '.work'), { recursive: true });
  const work = fs.mkdtempSync(path.join(root, '.work/paired-'));
  t.after(() => fs.rmSync(work, { recursive: true, force: true }));
  const sample = 'dist/examples/flows-paired.lesson.json';
  await page.goto(labUrlForTests(server, { name: 'paired' }));
  await page.setInputFiles('#importFile', sample);
  const pane = '.pane[data-vid="A"] ';
  const preview = page.frameLocator(pane + 'iframe');
  await preview.locator('[data-surface=breakdown] canvas').waitFor();
  const download = async selector => {
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click(selector)]);
    const dest = path.join(work, dl.suggestedFilename());
    await dl.saveAs(dest);
    return dest;
  };
  const saved = JSON.parse(fs.readFileSync(await download('#btnExport'), 'utf8'));
  assert.deepEqual(saved.lesson.versions[0].composition.supporting, ['chartjs']);
  await page.check(pane + '[data-r=offline]');
  const files = [await download(pane + '[data-r=dl]'), await download(pane + '[data-r=course]')];
  execFileSync(process.execPath, ['dist/kit/build.mjs', '--lesson', sample, 'A', work, '--offline', '--libdir', '.cdn']);
  files.push(path.join(work, 'conversation-counts.html'));
  assert.equal(new Set(files).size, 3);
  assert.deepEqual(errors, []);
  await page.context().setOffline(true);
  for (const file of files) {
    assert.match(file, /conversation-counts/);
    const source = fs.readFileSync(file, 'utf8');
    assert.equal((source.match(/data-inlined="chart\.js@/g) || []).length, 1);
    await page.goto(pathToFileURL(file).href);
    await page.evaluate(() => { window.__setParams({ containment: 70 }); window.__seekFrac(0.55); });
    assert.match(await page.locator('canvas').getAttribute('aria-label'), /Resolved by agent 700/);
    await page.locator('canvas').press('ArrowDown');
    assert.match(await page.locator('[data-surface=summary]').textContent(), /700/);
    await page.evaluate(() => { window.__setParams({ containment: 60 }); window.__seekFrac(0); });
    assert.match(await page.locator('[data-surface=summary]').textContent(), /1000 total/);
    assert.deepEqual(await page.evaluate(() => window.__errors), []);
    await page.evaluate(() => window.lab.destroy());
    assert.equal(await page.locator('[data-surface]').count(), 0);
  }
  assert.deepEqual(errors, []);
});

test('Hybrid lesson restores scores by contender after slot changes', async t => {
  const server = await startServer();
  t.after(server.close);
  const browser = await launch();
  t.after(() => browser.close());
  const page = await browser.newPage();
  const data = JSON.parse(fs.readFileSync('dist/examples/flows-hybrid.lesson.json'));
  await page.goto(labUrlForTests(server, { name: 'hybrid' }));
  const open = input => page.setInputFiles('#importFile', {
    name: 'hybrid.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(input))
  });
  await open(data);
  await page.click('#btnRubric');
  await page.selectOption('[data-score="C:teach"]', '5');
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('#btnExport')]);
  const exported = JSON.parse(fs.readFileSync(await download.path()));
  assert.equal(exported.lesson.contenderScores['conversation-counts'].teach, 5);
  exported.lesson.versions[0].id = 'C';
  exported.lesson.versions[2].id = 'A';
  await page.click('#btnNew');
  await page.click('#btnNew');
  await open(exported);
  // The import redraws the score table after the file is read: wait for it, as a busy runner takes longer than one tick
  await page.waitForFunction(() => { const f = document.querySelector('[data-score="A:teach"]'); return f && f.value === '5'; }, null, { timeout: 15000 }).catch(() => {});
  assert.equal(await page.inputValue('[data-score="A:teach"]'), '5');
  assert.equal(await page.inputValue('[data-score="C:teach"]'), '');
});
