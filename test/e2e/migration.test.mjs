import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { root, launch, startServer, labUrlForTests } from '../helpers.mjs';

test('library guide, linked migration totals, reset and offline ECharts export', {timeout:90000}, async t => {
  const server = await startServer();
  t.after(server.close);
  const browser = await launch();
  t.after(() => browser.close());
  const page = await browser.newPage({reducedMotion:'reduce',viewport:{width:1440,height:980}});
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(labUrlForTests(server,{name:'migration'}));
  await page.click('#btnGuide');
  await page.click('#guideBody [data-doc="LIBRARIES.md"]');
  await page.locator('#guideBody h1').filter({hasText:'Which visualization'}).waitFor();
  assert.equal(await page.getAttribute('#guideTabs [aria-selected=true]','data-doc'),'LIBRARIES.md');
  await page.click('#btnGuideClose');
  await page.setInputFiles('#importFile','dist/examples/migration.lesson.json');
  const frame = id => page.frameLocator('.pane[data-vid="'+id+'"] iframe');
  for (const [batch,total,contact] of [['Original',120,40],['Cleaned',80,36]]) {
    await page.locator('#p-batch').getByText(batch,{exact:true}).click();
    for (const id of 'ABC') {
      const f = frame(id);
      await f.locator('#root svg').first().waitFor();
      const summary = f.locator('strong[aria-live]');
      await summary.filter({hasText:'All objects · '+total}).waitFor();
      if (batch === 'Original') {
        const first = f.locator('#root svg').first();
        const box = await first.boundingBox();
        await first.click({position:{x:box.width*0.4,y:box.height*(id === 'C' ? 0.16 : 0.1)}});
        await summary.filter({hasText:'Account · 60 of 120'}).waitFor();
      }
      await f.locator('#root select').selectOption('Contact');
      assert.match(await summary.textContent(),new RegExp('Contact · '+contact+' of '+total+'.*Missing ID 24'));
      await f.getByRole('button',{name:'Reset',exact:true}).first().click();
      assert.ok((await summary.textContent()).startsWith('All objects · '+total));
    }
  }
  const pane = '.pane[data-vid="A"] ';
  await page.check(pane+'[data-r=offline]');
  const [dl] = await Promise.all([page.waitForEvent('download'),page.click(pane+'[data-r=dl]')]);
  const folder = fs.mkdtempSync(path.join(root,'.work/migration-export-'));
  t.after(() => fs.rmSync(folder,{recursive:true,force:true}));
  const file = path.join(folder,'migration.html');
  await dl.saveAs(file);
  assert.equal(fs.readFileSync(file,'utf8').match(/data-inlined="echarts@/g)?.length,1);
  await page.context().setOffline(true);
  await page.setViewportSize({width:390,height:800});
  await page.goto(pathToFileURL(file).href);
  await page.locator('#root svg').first().waitFor();
  await page.locator('#root select').selectOption('Contract');
  assert.match(await page.locator('strong[aria-live]').textContent(),/Contract · 20/);
  assert.deepEqual(errors,[]);
});
