import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { root, launch, startServer, labUrlForTests } from '../helpers.mjs';

test('gradient step, equation and loss agree in the Lab and offline on a phone', {timeout:90000}, async t => {
  const server = await startServer();
  t.after(server.close);
  const browser = await launch();
  t.after(() => browser.close());
  const page = await browser.newPage({viewport:{width:1440,height:980}});
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(labUrlForTests(server,{name:'descent'}));
  await page.setInputFiles('#importFile','dist/examples/descent.lesson.json');
  const frame = id => page.frameLocator('.pane[data-vid="'+id+'"] iframe');
  await frame('B').locator('math').first().waitFor();
  for (const [rate,next] of [['0.5',0],['1',-2],['1.25',-3],['0.75',-1]]) {
    await page.locator('#p-rate').getByText(rate,{exact:true}).click();
    for (const id of ['A','B']) await frame(id).locator('#root[data-next="'+next+'"]').waitFor();
    assert.equal(await frame('B').locator('annotation').last().textContent(),'x_1 = 2 - '+rate+'(4) = '+next);
  }
  const dir = fs.mkdtempSync(path.join(root,'.work/descent-'));
  t.after(() => fs.rmSync(dir,{recursive:true,force:true}));
  const file = path.join(dir,'step.html');
  const pane = '.pane[data-vid="B"] ';
  await page.check(pane+'[data-r=offline]');
  const [dl] = await Promise.all([page.waitForEvent('download'),page.click(pane+'[data-r=dl]')]);
  await dl.saveAs(file);
  const html = fs.readFileSync(file,'utf8');
  for (const name of ['katex','roughjs']) assert.equal(html.split('data-inlined="'+name+'@').length,2);
  const requests = [];
  page.on('request',r => { if (/^https?:/.test(r.url())) requests.push(r.url()); });
  await page.context().setOffline(true);
  await page.setViewportSize({width:390,height:800});
  await page.goto(pathToFileURL(file).href);
  await page.locator('math').first().waitFor();
  for (const start of [1,2,3]) for (const rate of [0.25,0.5,0.75,1,1.25]) {
    const next = start*(1-2*rate);
    await page.evaluate(p => { window.__setParams(p); window.__seekFrac(1); },{start,rate});
    assert.equal(await page.locator('annotation').last().textContent(),'x_1 = '+start+' - '+rate+'('+(2*start)+') = '+next);
    assert.ok((await page.locator('#root [aria-live]').textContent()).includes('Loss '+start**2+' → '+next**2));
    assert.ok(await page.locator('math').last().evaluate(el => {
      const r = el.getBoundingClientRect();
      return r.height > 0 && r.left >= 0 && r.right <= innerWidth;
    }));
  }
  const sketch = page.getByLabel('Sketch the step');
  const drawing = () => page.locator('#root svg').innerHTML();
  const initial = await drawing();
  const labels = () => page.locator('#root svg text').allTextContents();
  const before = await labels();
  await sketch.uncheck();
  assert.notEqual(await drawing(),initial);
  assert.deepEqual(await labels(),before);
  await sketch.check();
  assert.equal(await drawing(),initial);
  assert.deepEqual(requests,[]);
  assert.deepEqual(errors,[]);
});
