// The comparison in the chat: the page show_comparison names, in a sandboxed frame under the content policy MCP Apps clients use,
// with a small stand-in for the client on the other side of it.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { root, launch, audit, studioProject } from '../helpers.mjs';
import { comparison, view } from '../../mcp/compare.mjs';

const CSP = "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self' data:; connect-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'";
const dir = path.join(root, '.work/compare-e2e');
let browser; before(async () => { browser = await launch(); fs.rmSync(dir, { recursive: true, force: true }); studioProject(dir, 1); }); after(() => browser?.close());
const answer = args => { const { data, picture } = comparison(dir, args); return { structuredContent: data, content: [{ type: 'text', text: JSON.stringify(data) }, ...(picture ? [{ type: 'image', data: picture, mimeType: 'image/png' }] : [])] }; };

async function chat(width, { theme = 'light', tools = true, result = answer({}) } = {}) {
  const page = await browser.newPage({ viewport: { width, height: 900 } }), errors = [], calls = [];
  page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.exposeFunction('callTool', params => { calls.push(params); return answer(params.arguments); });
  await page.setContent('<body style="margin:0"><iframe id="app" title="Comparison" sandbox="allow-scripts" style="border:0;width:100%;height:880px"></iframe>');
  await page.evaluate(({ html, theme, tools, result }) => {
    const frame = document.getElementById('app');
    addEventListener('message', async ({ data: m, source }) => {
      const send = o => source.postMessage({ jsonrpc: '2.0', ...o }, '*');
      if (m.method === 'ui/initialize') send({ id: m.id, result: { protocolVersion: m.params.protocolVersion, hostInfo: { name: 'stand-in', version: '1' }, hostCapabilities: tools ? { serverTools: {} } : {}, hostContext: { theme, styles: { variables: {} } } } });
      else if (m.method === 'ui/notifications/initialized') { send({ method: 'ui/notifications/tool-input', params: { arguments: {} } }); send({ method: 'ui/notifications/tool-result', params: result }); }
      else if (m.method === 'tools/call') tools ? send({ id: m.id, result: await callTool(m.params) }) : send({ id: m.id, error: { code: -32601, message: 'no tools here' } });
      else if (m.id !== undefined && m.method) send({ id: m.id, result: {} });
    });
    frame.srcdoc = html;
  }, { html: view().replace('<head>', '<head><meta http-equiv="Content-Security-Policy" content="' + CSP + '">'), theme, tools, result });
  const app = page.frameLocator('#app'), inner = () => page.frames().find(f => f !== page.mainFrame());
  await app.locator('main > *:not(#wait)').first().waitFor();
  return { page, app, inner, errors, calls };
}

test('the versions show side by side with their pictures, checks and scores, in light and dark, and nothing else can be done there', { timeout: 90000 }, async () => {
  for (const theme of ['light', 'dark']) {
    const { page, app, inner, errors, calls } = await chat(1000, { theme });
    await app.locator('article img').nth(2).waitFor();
    assert.deepEqual(await app.locator('article').evaluateAll(ns => ns.map(n => n.getAttribute('aria-label'))), ['Version A', 'Version B', 'Version C', 'Version D']);
    assert.equal(new Set(await app.locator('article').evaluateAll(ns => ns.map(n => Math.round(n.getBoundingClientRect().top)))).size, 1, 'side by side');
    assert.ok(await app.locator('article img').evaluateAll(ns => ns.every(n => n.complete && n.naturalWidth)), 'the pictures are drawn');
    const text = await app.locator('main').innerText(); for (const part of ['Your pick', '87 / 100 for revision 1', '2 of 2 checks', 'Needs repair', 'boom', 'Still being built', 'Clear <img src=x', 'View only']) assert.ok(text.includes(part), part);
    assert.deepEqual(calls.map(c => [c.name, c.arguments.version]), [['show_comparison', 'A'], ['show_comparison', 'B'], ['show_comparison', 'D']], 'it reads pictures and calls nothing else');
    const first = app.locator('button').first(); await first.click(); assert.equal(await first.getAttribute('aria-pressed'), 'true'); await first.click();
    assert.equal(await app.locator('button:not(.shot), a, input').count(), 0);
    assert.deepEqual(errors, []);
    // what was drawn, audited as a page of its own: the sandbox lets no audit script in
    const drawn = (await inner().evaluate(() => document.documentElement.outerHTML)).replace(/<script[\s\S]*<\/script>/, '').replace(/<meta http-equiv[^>]*>/, '');
    // The view has no background of its own, so the client's shows through. The audit takes a missing one for white: give it the scheme's.
    await page.setContent('<!doctype html>' + drawn); await page.addStyleTag({ content: 'html{background:Canvas}' }); assert.equal(await page.locator('article').count(), 4); assert.deepEqual(await audit(page), [], theme); await page.close();
  }
});
test('it fits a narrow chat, says so when a client passes no pictures on, and shows an error in words', { timeout: 60000 }, async () => {
  const narrow = await chat(340); await narrow.app.locator('article img').nth(2).waitFor();
  assert.ok(await narrow.inner().evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await narrow.page.close();
  const bare = await chat(700, { tools: false }); await bare.app.locator('text=The picture is in the Studio').nth(2).waitFor(); assert.match(await bare.app.locator('main').innerText(), /87 \/ 100/); await bare.page.close();
  const none = await chat(700, { result: { isError: true, content: [{ type: 'text', text: 'There is no comparison yet.' }] } }); assert.equal(await none.app.locator('main').innerText(), 'There is no comparison yet.'); await none.page.close();
});
