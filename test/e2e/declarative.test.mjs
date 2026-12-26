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
  // the four diagram inputs import the same way, and one that leads elsewhere is refused
  await page.setInputFiles('#importFile', { name: 'linked.chart.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ ...json('examples/flows/amounts.chart.json'), source: 'https://invalid.example/data' })) });
  await page.locator('#specBox .banner.bad').filter({ hasText: 'Unsupported flow.source' }).waitFor({ state: 'attached' });
  await page.setInputFiles('#importFile','dist/examples/amounts.chart.json');
  await page.waitForFunction(() => document.querySelector('#nowTitle').textContent.includes('2,000 provider records'));
  await page.frameLocator('.pane[data-vid="A"] iframe').locator('svg').first().waitFor();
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

test('the four diagrams render offline at phone width, highlight, seek and release their surfaces', { timeout: 120000 }, async t => {
  const browser = await launch(); t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 390, height: 800 } }); await page.context().setOffline(true);
  fs.mkdirSync(path.join(root,'.work'), { recursive: true });
  const work = fs.mkdtempSync(path.join(root,'.work/diagrams-')); t.after(() => fs.rmSync(work, { recursive: true, force: true }));
  const lesson = path.join(work,'lesson.json'), run = (script,...args) => execFileSync(process.execPath,['dist/kit/' + script,...args]);
  for (const [kind, name] of [['flow','amounts'],['sequence','signin'],['architecture','systems'],['timeline','plan']]) {
    fs.writeFileSync(lesson,run('chart.mjs',`dist/examples/${name}.chart.json`));
    run('build.mjs','--lesson',lesson,'A',work,'--offline');
    await page.goto(pathToFileURL(path.join(work,'svg.html')).href); await page.waitForSelector('#root svg');
    const result = await page.evaluate(() => {
      const before = document.querySelector('#root').innerHTML; window.__setParams({ focus: 1 });
      const small = [...document.querySelectorAll('#root text, #root span, #root button')].filter(n => n.textContent.trim() && parseFloat(getComputedStyle(n).fontSize) < 11).length;
      const out = { pass: window.__check.pass, changed: document.querySelector('#root').innerHTML !== before, fits: document.documentElement.scrollWidth <= innerWidth, small };
      window.lab.seek?.(0); window.lab.seek?.(window.lab.duration); window.lab.destroy();
      return { ...out, errors: window.__errors, children: document.querySelector('#root').childElementCount };
    });
    assert.deepEqual(result,{ pass: true, changed: true, fits: true, small: 0, errors: [], children: 0 }, kind);
    const seen = JSON.parse(execFileSync(process.execPath,['dist/kit/verify.mjs',work,path.join(work,'svg.html')],{ encoding: 'utf8' }).trim().split('\n').at(-1)); assert.equal(seen.pass, true, kind + ': ' + JSON.stringify(seen));
  }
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
