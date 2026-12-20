import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { root, launch, startServer, labUrlForTests, json } from '../helpers.mjs';

test('weekly example and raw chart import share controls and export offline HTML and course pages', { timeout: 90000 }, async t => {
  const server = await startServer();
  t.after(server.close);
  const browser = await launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1400, height: 1024 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.stack));
  fs.mkdirSync(path.join(root,'.work'), { recursive: true });
  const work = fs.mkdtempSync(path.join(root,'.work/weekly-'));
  t.after(() => fs.rmSync(work, { recursive: true, force: true }));
  await page.goto(labUrlForTests(server, { name: 'weekly' }));
  await page.selectOption('#examplePick','weekly');
  const pane = '.pane[data-vid="B"] ';
  const preview = page.frameLocator(pane + 'iframe');
  await preview.locator('svg .mark-rect path').first().waitFor();
  await page.locator('#sliders input[type=range]').fill('3');
  await page.waitForFunction(() => [...document.querySelectorAll('.pane [data-r=check]')]
    .filter(el => el.textContent.includes('3 of 6')).length === 3);
  const invalid = { ...json('examples/flows/weekly.chart.json'), data: { url: 'https://invalid.example/data' } };
  await page.setInputFiles('#importFile', { name: 'invalid.chart.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(invalid)) });
  await page.locator('#specBox .banner.bad').filter({ hasText: 'Unsupported data.url' }).waitFor({ state: 'attached' });
  assert.match(await page.locator('#nowTitle').innerText(), /conversations/);
  await page.setInputFiles('#importFile','dist/examples/weekly.chart.json');
  await page.waitForFunction(() => document.querySelector('#nowSub').textContent.includes('imported'));
  await preview.locator('svg .mark-rect path').first().waitFor();
  await page.check(pane + '[data-r=offline]');
  const files = [];
  for (const name of ['dl','course']) {
    const [dl] = await Promise.all([page.waitForEvent('download'),page.click(pane + '[data-r=' + name + ']')]);
    const dest = path.join(work,dl.suggestedFilename());
    await dl.saveAs(dest);
    files.push(dest);
  }
  assert.notEqual(files[0],files[1]);
  await page.context().setOffline(true);
  for (const file of files) {
    await page.goto(pathToFileURL(file).href);
    await page.evaluate(() => window.__setParams({ count: 3 }));
    await page.waitForFunction(() => document.querySelectorAll('#root svg .mark-rect path').length === 3);
    assert.match(await page.locator('#root').innerText(), /W3 390/);
    assert.deepEqual(await page.evaluate(() => window.__errors), []);
  }
  assert.deepEqual(errors, []);
});

test('all three chart marks render offline at phone width, update and release their surfaces', { timeout: 90000 }, async t => {
  const browser = await launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 390, height: 800 } });
  await page.context().setOffline(true);
  fs.mkdirSync(path.join(root,'.work'), { recursive: true });
  const work = fs.mkdtempSync(path.join(root,'.work/marks-'));
  t.after(() => fs.rmSync(work, { recursive: true, force: true }));
  const input = path.join(work,'input.json'), lesson = path.join(work,'comparison.json');
  const run = (script,...args) => execFileSync(process.execPath,['dist/kit/' + script,...args]);
  for (const mark of ['bar','point','line']) {
    fs.writeFileSync(input, JSON.stringify({ ...json('examples/flows/weekly.chart.json'), mark }));
    fs.writeFileSync(lesson,run('chart.mjs',input));
    const { versions } = JSON.parse(fs.readFileSync(lesson)).lesson;
    for (const { id, lib } of versions) {
      run('build.mjs','--lesson',lesson,id,work,'--offline','--libdir','.cdn');
      await page.goto(pathToFileURL(path.join(work,lib + '.html')).href);
      await page.waitForSelector('#root svg, #root canvas');
      const result = await page.evaluate(() => {
        window.__setParams({ count: 2 });
        const ok = window.__check.pass && window.__status.includes('W2 375') && !window.__status.includes('W3');
        const fits = document.documentElement.scrollWidth <= innerWidth;
        window.lab.destroy();
        return { ok, fits, errors: window.__errors, children: document.querySelector('#root').childElementCount };
      });
      assert.deepEqual(result,{ ok: true, fits: true, errors: [], children: 0 }, mark + '/' + lib);
    }
  }
});
