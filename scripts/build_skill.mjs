#!/usr/bin/env node
// Pack the bake-off skill as one self-contained folder and one archive, from what `npm run build` put in dist/:
//   dist/skill/lesson-visual-bakeoff/         SKILL.md, AUTHORING.md, THIRD-PARTY-NOTICES.md, licenses/, VERSION, kit/, examples/
//   dist/skill/lesson-visual-bakeoff.zip      the same folder, to upload where a skill is added as a zip
//   dist/skill/lesson-visual-bakeoff.skill    the same bytes under the name Claude's skill import takes
// The skill needs nothing outside its folder: no repository, no published artifact. Run `npm run build:skill`.
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { fileURLToPath } from 'url';
import { KIT_FILES, SKILL_NAME } from './skill_files.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
if (!fs.existsSync(path.join(dist, 'examples'))) { console.error('dist/examples is missing: run npm run build first (npm run build:skill does both)'); process.exit(1); }

const version = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version;
const outDir = path.join(dist, 'skill'), folder = path.join(outDir, SKILL_NAME);
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(path.join(folder, 'kit'), { recursive: true });
fs.mkdirSync(path.join(folder, 'examples'), { recursive: true });

fs.copyFileSync(path.join(root, 'docs/SKILL.lesson-visual-bakeoff.md'), path.join(folder, 'SKILL.md'));
fs.copyFileSync(path.join(root, 'AUTHORING.md'), path.join(folder, 'AUTHORING.md'));
// The skill carries no library files, but the pages it builds load them, and --offline copies them in: say whose they are.
fs.copyFileSync(path.join(root, 'THIRD-PARTY-NOTICES.md'), path.join(folder, 'THIRD-PARTY-NOTICES.md'));
fs.cpSync(path.join(root, 'licenses'), path.join(folder, 'licenses'), { recursive: true });
fs.writeFileSync(path.join(folder, 'VERSION'), `${SKILL_NAME}, built from Visualization Lab ${version}\n`);
for (const f of KIT_FILES) fs.copyFileSync(path.join(root, 'kit', f), path.join(folder, 'kit', f));
for (const f of fs.readdirSync(path.join(dist, 'examples')).sort()) fs.copyFileSync(path.join(dist, 'examples', f), path.join(folder, 'examples', f));

// Every kit/ and examples/ file the skill text names must be in the folder, or an agent following it stops half way.
const skill = fs.readFileSync(path.join(folder, 'SKILL.md'), 'utf8');
const named = new Set([...skill.matchAll(/\b(?:bakeoff\/)?((?:kit|examples)\/[A-Za-z0-9_.-]+\.(?:mjs|js|json|html|css))\b/g)].map(m => m[1]));
const missing = [...named].filter(f => !fs.existsSync(path.join(folder, f)));
if (missing.length) { console.error('SKILL.md names files the folder does not have: ' + missing.join(', ')); process.exit(1); }

// ---- a small zip writer (deflate, no dependencies). Fixed timestamps and sorted names, so the same sources give the same bytes.
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = buf => { let c = 0xffffffff; for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const walk = dir => fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : 1)
  .flatMap(e => e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]);
const files = walk(folder).map(f => ({ name: SKILL_NAME + '/' + path.relative(folder, f).split(path.sep).join('/'), data: fs.readFileSync(f) }));
const DOS_TIME = 0, DOS_DATE = (2026 - 1980) << 9 | 1 << 5 | 1;   // 2026-01-01 00:00
const local = [], central = []; let offset = 0;
for (const f of files) {
  const name = Buffer.from(f.name, 'utf8'), body = zlib.deflateRawSync(f.data, { level: 9 }), crc = crc32(f.data);
  const head = Buffer.alloc(30);
  head.writeUInt32LE(0x04034b50, 0); head.writeUInt16LE(20, 4); head.writeUInt16LE(0x0800, 6); head.writeUInt16LE(8, 8);
  head.writeUInt16LE(DOS_TIME, 10); head.writeUInt16LE(DOS_DATE, 12); head.writeUInt32LE(crc, 14);
  head.writeUInt32LE(body.length, 18); head.writeUInt32LE(f.data.length, 22); head.writeUInt16LE(name.length, 26);
  const cen = Buffer.alloc(46);
  cen.writeUInt32LE(0x02014b50, 0); cen.writeUInt16LE(3 << 8 | 20, 4);   // made on Unix, so the file mode below applies
  cen.writeUInt16LE(20, 6); cen.writeUInt16LE(0x0800, 8); cen.writeUInt16LE(8, 10);
  cen.writeUInt16LE(DOS_TIME, 12); cen.writeUInt16LE(DOS_DATE, 14); cen.writeUInt32LE(crc, 16);
  cen.writeUInt32LE(body.length, 20); cen.writeUInt32LE(f.data.length, 24); cen.writeUInt16LE(name.length, 28);
  cen.writeUInt32LE(0o100644 << 16 >>> 0, 38); cen.writeUInt32LE(offset, 42);
  local.push(head, name, body); central.push(cen, name);
  offset += head.length + name.length + body.length;
}
const cenSize = central.reduce((n, b) => n + b.length, 0), end = Buffer.alloc(22);
end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10);
end.writeUInt32LE(cenSize, 12); end.writeUInt32LE(offset, 16);
const zip = Buffer.concat([...local, ...central, end]);
for (const ext of ['.zip', '.skill']) fs.writeFileSync(path.join(outDir, SKILL_NAME + ext), zip);

console.log(`built dist/skill/${SKILL_NAME}/ (${files.length} files) and ${SKILL_NAME}.zip / .skill (${Math.round(zip.length / 1024)} KB), from Visualization Lab ${version}`);
