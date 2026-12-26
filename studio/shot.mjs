// The finished picture of a built page as an image, 1600 by 900 unless a size is given. Prints what a caption needs: the summary,
// the check line and the colours of the page. Usage: node shot.mjs <page.html> <out.png> [width height]
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
const [page, out, width = 1600, height = 900] = process.argv.slice(2);
const exe = ['/opt/pw-browsers/chromium', process.env.CHROMIUM_PATH].find(p => p && fs.existsSync(p));
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], ...(exe ? { executablePath: exe } : {}) });
const p = await browser.newPage({ viewport: { width: Number(width), height: Number(height) } });
await p.goto('file://' + path.resolve(page));
await p.waitForFunction(() => window.__ready, null, { timeout: 30000 });
await p.waitForTimeout(1500);
await p.evaluate(() => window.__seekFrac?.(1)); await p.waitForTimeout(800);
// the picture without the page's controls
await p.addStyleTag({ content: '#params,#transport,#textLink{display:none!important}' }); await p.waitForTimeout(500);
await p.screenshot({ path: out, timeout: 90000 });
console.log(JSON.stringify(await p.evaluate(() => {
  const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const hex = c => { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, 1, 1); ctx.fillStyle = c; ctx.fillRect(0, 0, 1, 1); return [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3).map(n => n.toString(16).padStart(2, '0')).join('').toUpperCase(); };
  const css = getComputedStyle(document.documentElement), color = name => hex(css.getPropertyValue(name).trim() || '#1d2733');
  return { summary: window.__text?.summary || '', check: window.__check || null, colors: { background: hex(getComputedStyle(document.body).backgroundColor), ink: color('--ink'), accent: color('--accent') } };
})));
await browser.close();
