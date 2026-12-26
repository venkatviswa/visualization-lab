// The library files the lessons load at run time, as paths under the CDN (e.g. "p5@2.4.0/lib/p5.min.js").
// Derived from kit/libraries.json (every src="{{CDN}}..." and import-map URL) plus the three.js addons the kit and
// examples use. Shared by scripts/mirror.mjs (downloads them into .cdn/), scripts/build.mjs (copies them into dist/lib/), the
// Studio (looks for a complete set) and the package's setup command (downloads them for one user).
// three.module.js (r160 and later) imports ./three.core.js, so that file is listed beside it.
import fs from 'node:fs';
import path from 'node:path';

export const THREE_ADDONS = ['examples/jsm/controls/OrbitControls.js', 'examples/jsm/geometries/RoundedBoxGeometry.js', 'build/three.core.js'];
export const CDN = 'https://cdn.jsdelivr.net/npm/';
export function libraryFiles(libraries, composition) {
  const three = (libraries.find(l => l.id === 'three') || {}).head || '';
  const v = (three.match(/three@([\d.]+)\//) || [])[1];
  const files = new Set(v ? THREE_ADDONS.map(f => 'three@' + v + '/' + f) : []);
  for (const l of libraries) for (const m of (l.head || '').matchAll(/\{\{CDN\}\}([^"'\s}]+)/g)) if (!m[1].endsWith('/')) files.add(m[1]);
  for (const group of Object.values(composition.roles))
    for (const part of Object.values(group)) if (part.asset) files.add(part.asset);
  return [...files];
}
// Download the files that are not in `out` yet. Each is written under another name first, so a stopped download leaves no half file.
export async function fetchLibraries(files, out, { base = CDN, log = () => {} } = {}) {
  const n = { fetched: 0, present: 0, failed: 0 };
  for (const f of files) {
    const dest = path.join(out, f);
    if (fs.existsSync(dest)) { n.present++; continue; }
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    try {
      const r = await fetch(base + f);
      if (!r.ok) throw new Error(r.status + ' ' + r.statusText);
      fs.writeFileSync(dest + '.part', Buffer.from(await r.arrayBuffer())); fs.renameSync(dest + '.part', dest); n.fetched++;
      log('fetched ' + f);
    } catch (e) { n.failed++; log('FAILED ' + f + ' ' + e.message); }
  }
  return n;
}
