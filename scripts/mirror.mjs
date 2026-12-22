#!/usr/bin/env node
// Download the pinned library files into .cdn/ so tests and offline work never depend on jsDelivr.
// The list and the download are in scripts/libfiles.mjs (kit/libraries.json plus the three.js addons used).
// Usage: node scripts/mirror.mjs            (skips files already present)
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { libraryFiles, fetchLibraries } from './libfiles.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, '.cdn');
const { libraries, composition } = JSON.parse(fs.readFileSync(path.join(root, 'kit/libraries.json'), 'utf8'));
const n = await fetchLibraries(libraryFiles(libraries, composition), out, { log: console.log });
console.log(`mirror: ${n.fetched} fetched, ${n.present} already present, ${n.failed} failed -> ${out}`);
if (n.failed) process.exit(1);
