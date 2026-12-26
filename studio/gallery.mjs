// A gallery that needs no repository and no server: a folder with one folder per visual and an index page that anyone can open.
// Point VISLAB_GALLERY at a folder a team already shares (a synced drive, a network folder) and everyone sees the same gallery.
// Each visual keeps to its own folder, so two people can add at the same time. The index is only ever rebuilt from the folders.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { randomBytes } from 'node:crypto';
import { places } from '../src/home.mjs';

const xml = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'), words = (s, n) => typeof s === 'string' ? s.slice(0, n) : '';
const NAME = /^[a-z0-9][a-z0-9-]{0,90}$/;

// What is in the gallery, newest first. Other people write here too, so a folder that is not a whole entry is skipped.
export function entries(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).filter(d => d.isDirectory() && NAME.test(d.name)).flatMap(d => {
    try {
      const a = JSON.parse(fs.readFileSync(path.join(dir, d.name, 'about.json'), 'utf8'));
      if (a.visualizationLabGallery !== 1 || !['index.html', 'picture.png'].every(f => fs.existsSync(path.join(dir, d.name, f)))) return [];
      return [{ folder: d.name, title: words(a.title, 120) || d.name, objective: words(a.objective, 400), form: words(a.form, 60), library: words(a.library, 40), audience: words(a.audience, 40), alt: words(a.alt, 600),
        needsInternet: a.needsInternet === true, updated: words(a.updated, 24), key: words(a.key, 60) }];
    } catch { return []; }
  }).sort((a, b) => b.updated.localeCompare(a.updated) || a.folder.localeCompare(b.folder));
}
export const page = list => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self' file:; style-src 'unsafe-inline'">
<title>Shared gallery</title><style>
:root{color-scheme:light dark;--bg:#f6f7f9;--card:#fff;--ink:#1d2733;--soft:#56616f;--line:#d9dee5;--go:#1f56b8}
@media (prefers-color-scheme:dark){:root{--bg:#12161c;--card:#1b212a;--ink:#e8ecf1;--soft:#a9b4c2;--line:#323b47;--go:#8fb6ff}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 system-ui,sans-serif}main{max-width:1180px;margin:0 auto;padding:28px 20px 60px}
h1{font-size:26px;margin:0 0 2px}p{margin:0}.soft{color:var(--soft)}ul{list-style:none;margin:22px 0 0;padding:0;display:grid;gap:18px;grid-template-columns:repeat(auto-fill,minmax(min(100%,320px),1fr))}
li{background:var(--card);border:1px solid var(--line);border-radius:12px;overflow:hidden;display:flex;flex-direction:column}
img{display:block;width:100%;aspect-ratio:16/9;object-fit:contain;background:#fff;border-bottom:1px solid var(--line)}
.t{padding:14px 16px 16px;display:grid;gap:6px}h2{font-size:17px;margin:0;overflow-wrap:anywhere}a{color:var(--go)}a:focus-visible{outline:3px solid var(--go);outline-offset:2px}.small{font-size:13.5px}
</style></head><body><main><h1>Shared gallery</h1><p class="soft">${list.length === 1 ? '1 visual' : list.length + ' visuals'}, newest first. Each opens on its own.</p>
<ul>${list.map(e => `<li><img src="${xml(e.folder)}/picture.png" alt="${xml(e.alt || 'The finished picture of ' + e.title)}" loading="lazy"><div class="t"><h2><a href="${xml(e.folder)}/index.html">${xml(e.title)}</a></h2><p>${xml(e.objective)}</p><p class="soft small">${[e.form, e.audience && 'for ' + e.audience.toLowerCase(), e.updated.slice(0, 10), e.needsInternet && 'needs internet'].filter(Boolean).map(xml).join(' · ')}</p></div></li>`).join('\n')}</ul></main></body></html>
`;
const replace = (file, data) => { const t = file + '.' + randomBytes(4).toString('hex') + '.tmp'; fs.writeFileSync(t, data); fs.renameSync(t, file); };
export function index(dir) { fs.mkdirSync(dir, { recursive: true }); const list = entries(dir), file = path.join(dir, 'index.html'); replace(file, page(list)); return { file, count: list.length }; }

// key says which project and version it came from, so adding it again replaces the entry instead of making a second one.
export function add(dir, { key, slug, html, picture, lesson, ...about }) {
  fs.mkdirSync(dir, { recursive: true });
  const before = entries(dir).find(e => e.key === key), folder = before?.folder || slug.slice(0, 60).replace(/-+$/, '') + '-' + randomBytes(3).toString('hex'), to = path.join(dir, folder);
  if (!NAME.test(folder)) throw Error('This title gives no folder name. Change the title and try again.');
  fs.mkdirSync(to, { recursive: true });
  replace(path.join(to, 'index.html'), html); replace(path.join(to, 'picture.png'), picture); replace(path.join(to, 'visual.lesson.json'), lesson);
  replace(path.join(to, 'about.json'), JSON.stringify({ visualizationLabGallery: 1, key, ...about, updated: new Date().toISOString() }, null, 2) + '\n');
  return { folder: to, updated: !!before, ...index(dir) };
}

export async function main() {
  const { file, count } = index(places().gallery);
  console.log(`${count === 1 ? '1 visual' : count + ' visuals'} in the gallery. Open ${pathToFileURL(file)}\nTo use a folder that your team shares, set VISLAB_GALLERY to it before you start the Studio.`);
}
if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) await main();
