import test from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

test('standalone recommendations work offline on mobile and desktop', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.context().setOffline(true);
    for (const width of [390, 1280]) {
      await page.setViewportSize({ width, height: 840 });
      await page.goto(pathToFileURL(resolve('dist/recommend.html')).href);
      assert.equal(await page.locator('article').count(), 3);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      assert.equal(await page.locator('#intent option').count(), 17);
      await page.selectOption('#intent', 'architecture');
      await page.click('button');
      assert.match(await page.locator('h2').first().innerText(), /React Flow/i);
      await page.selectOption('#intent', 'auto');
      await page.fill('#goal', 'OAuth API calls');
      await page.click('button');
      assert.match(await page.locator('h2').first().innerText(), /Mermaid/i);
      await page.selectOption('#dimension', '3D');
      await page.click('button');
      assert.match(await page.locator('section').innerText(), /No matching/);
      await page.selectOption('#intent', 'process');
      await page.click('button');
      assert.equal(await page.locator('article').count(), 1);
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
