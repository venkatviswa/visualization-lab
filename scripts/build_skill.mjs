#!/usr/bin/env node
// Pack the bake-off skill as one self-contained folder and one archive, from what `npm run build` put in dist/:
//   dist/skill/lesson-visual-bakeoff/         SKILL.md, AUTHORING.md, THIRD-PARTY-NOTICES.md, licenses/, VERSION, kit/, examples/
//   dist/skill/lesson-visual-bakeoff.zip      the same folder, to upload where a skill is added as a zip
//   dist/skill/lesson-visual-bakeoff.skill    the same bytes under the name Claude's skill import takes
// The skill needs nothing outside its folder: no repository, no published artifact. Run `npm run build:skill`.
import fs from 'fs';
import path from 'path';
import { zip } from '../src/zip.mjs';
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

// Sorted names and the zip writer's fixed timestamps, so the same sources give the same bytes.
const walk = dir => fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : 1)
  .flatMap(e => e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]);
const files = walk(folder).map(f => ({ name: SKILL_NAME + '/' + path.relative(folder, f).split(path.sep).join('/'), data: fs.readFileSync(f) }));
const packed = zip(files);
for (const ext of ['.zip', '.skill']) fs.writeFileSync(path.join(outDir, SKILL_NAME + ext), packed);

console.log(`built dist/skill/${SKILL_NAME}/ (${files.length} files) and ${SKILL_NAME}.zip / .skill (${Math.round(packed.length / 1024)} KB), from Visualization Lab ${version}`);
