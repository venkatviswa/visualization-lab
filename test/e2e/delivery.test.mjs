import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { root, launch, startServer, labUrlForTests } from '../helpers.mjs';

test('ELK ports, Mermaid state and Cytoscape callers follow the same delivery scenario', { timeout: 90000 }, async t => {
  const server = await startServer();
  t.after(server.close);
  const browser = await launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ reducedMotion:'reduce', viewport:{ width:1400, height:1000 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(labUrlForTests(server,{name:'delivery'}));
  await page.setInputFiles('#importFile','dist/examples/delivery.lesson.json');
  const frame = id => page.frameLocator('.pane[data-vid="' + id + '"] iframe');
  const a = frame('A'), b = frame('B'), c = frame('C');
  await a.locator('[data-route="hold"][data-active="true"]').waitFor({state:'attached'});
  await b.locator('#root[data-current="Queued"] svg').waitFor();
  await c.locator('select').selectOption('queue');
  assert.match(await c.locator('[aria-live="polite"]').textContent(), /Called by MuleSoft/);
  for (const [choice, routes] of [['Available',['save','send']],['Offline',['save','hold']],['Recovered',['save','hold','retry']]]) {
    await page.locator('#p-scenario').getByText(choice,{ exact:true }).click();
    await b.locator('#root[data-current="' + (choice === 'Offline' ? 'Queued' : 'Published') + '"]').waitFor();
    await a.locator('[data-route="' + routes.at(-1) + '"][data-active="true"]').waitFor({state:'attached'});
    assert.deepEqual((await a.locator('[data-active="true"][data-route]').evaluateAll(ns => ns.map(n => n.dataset.route))).sort(), routes.sort());
  }
  assert.match(await c.locator('[aria-live="polite"]').textContent(), /Drained/);
  const pane = '.pane[data-vid="A"] ';
  await page.check(pane + '[data-r=offline]');
  const [dl] = await Promise.all([page.waitForEvent('download'),page.click(pane + '[data-r=dl]')]);
  const folder = fs.mkdtempSync(path.join(root,'.work/delivery-export-'));
  t.after(() => fs.rmSync(folder,{recursive:true,force:true}));
  const file = path.join(folder,'delivery.html');
  await dl.saveAs(file);
  assert.equal(fs.readFileSync(file,'utf8').match(/data-inlined="elkjs@/g)?.length,1);
  await page.context().setOffline(true);
  await page.setViewportSize({width:390,height:800});
  await page.goto(pathToFileURL(file).href);
  await page.waitForSelector('[data-route="retry"]',{state:'attached'});
  const geometry = await page.evaluate(() => {
    const edges = {save:['crm-change','api-receive'],send:['api-direct','directory-write'],
      hold:['api-defer','queue-store'],retry:['queue-replay','directory-retry']};
    return Object.entries(edges).map(([edge,ports]) => {
      const wire = document.querySelector('[data-route="'+edge+'"]');
      const lengths = [0,wire.getTotalLength()];
      return ports.map((port,i) => {
        const point = wire.getPointAtLength(lengths[i]).matrixTransform(wire.getScreenCTM());
        const box = document.querySelector('[data-handleid="'+port+'"]').getBoundingClientRect();
        return Math.hypot(point.x-box.left-box.width/2,point.y-box.top-box.height/2);
      });
    });
  });
  assert.ok(geometry.flat().every(n => n < 2), JSON.stringify(geometry));
  assert.deepEqual(errors,[]);
});
