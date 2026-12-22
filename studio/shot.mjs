// The finished picture of a built page as a 1600 by 900 image. Usage: node shot.mjs <page.html> <out.png>
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
const [page, out] = process.argv.slice(2);
const exe = ['/opt/pw-browsers/chromium', process.env.CHROMIUM_PATH].find(p => p && fs.existsSync(p));
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], ...(exe ? { executablePath: exe } : {}) });
const p = await browser.newPage({ viewport: { width: 1600, height: 900 } });
await p.goto('file://' + path.resolve(page));
await p.waitForFunction(() => window.__ready, null, { timeout: 30000 });
await p.waitForTimeout(1500);
await p.evaluate(() => window.__seekFrac?.(1)); await p.waitForTimeout(800);
// the picture without the page's controls
await p.addStyleTag({ content: '#params,#transport,#textLink{display:none!important}' }); await p.waitForTimeout(500);
await p.screenshot({ path: out, timeout: 90000 });
await browser.close();
