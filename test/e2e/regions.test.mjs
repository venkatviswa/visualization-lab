import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { root, launch, startServer, labUrlForTests } from '../helpers.mjs';

test('regional map and ranking agree across quarters, keyboard selection and offline export', {timeout:90000}, async t => {
  const server = await startServer();
  t.after(server.close);
  const browser = await launch();
  t.after(() => browser.close());
  const page = await browser.newPage({viewport:{width:1440,height:980}});
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(labUrlForTests(server,{name:'regions'}));
  await page.setInputFiles('#importFile','dist/examples/regions.lesson.json');
  const frame = id => page.frameLocator('.pane[data-vid="'+id+'"] iframe');
  const map = frame('A'), table = frame('B');
  for (const [quarter,total,leader,rates] of [
    ['Q1','320 of 8,600 rejected (3.72%)','NV',{CA:3,NV:8,AZ:5,UT:4,CO:2,NM:6}],
    ['Q2','306 of 8,600 rejected (3.56%)','AZ',{CA:2.5,NV:4,AZ:7,UT:3.5,CO:3,NM:5}]
  ]) {
    await page.locator('#p-quarter').getByText(quarter,{exact:true}).click();
    for (const view of [map,table]) await view.locator('#root strong').filter({hasText:total}).waitFor();
    assert.equal(await table.locator('tbody button').first().getAttribute('data-state'),leader);
    for (const [id,rate] of Object.entries(rates)) {
      const key = '[data-state="'+id+'"]';
      assert.equal(await map.locator(key+' tspan').textContent(),rate+'%');
      assert.equal(await table.locator('tr:has('+key+')').locator('b').textContent(),rate+'%');
      await map.locator(key).press('Enter');
      await table.locator(key).click();
      const detail = view => view.locator('#root [aria-live]').textContent();
      assert.equal(await detail(map),await detail(table));
    }
    for (const view of [map,table]) {
      await view.locator('#root button').first().click();
      assert.equal(await view.locator('[data-state][aria-pressed=true]').count(),0);
    }
  }
  const folder = fs.mkdtempSync(path.join(root,'.work/regions-export-'));
  t.after(() => fs.rmSync(folder,{recursive:true,force:true}));
  const pane = '.pane[data-vid="A"] ';
  await page.check(pane+'[data-r=offline]');
  const [dl] = await Promise.all([page.waitForEvent('download'),page.click(pane+'[data-r=dl]')]);
  const file = path.join(folder,'map.html');
  await dl.saveAs(file);
  const requests = [];
  page.on('request', r => { if (/^https?:/.test(r.url())) requests.push(r.url()); });
  await page.context().setOffline(true);
  await page.setViewportSize({width:390,height:800});
  await page.goto(pathToFileURL(file).href);
  await page.locator('[data-state="NV"]').click();
  assert.equal(await page.locator('[data-state] path').count(),6);
  assert.equal(await page.locator('#root select').inputValue(),'NV');
  assert.deepEqual(requests,[]);
  assert.deepEqual(errors,[]);
});
