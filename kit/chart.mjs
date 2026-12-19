// JSON only. Write the resulting importable comparison to stdout.
import fs from 'node:fs';
import { chartLesson } from './declarative.mjs';
try {
  const file = process.argv[2];
  if (!file || fs.statSync(file).size > 65536) throw Error('Supply a chart JSON file up to 64 KiB');
  const lesson = chartLesson(JSON.parse(fs.readFileSync(file, 'utf8')));
  console.log(JSON.stringify(lesson, null, 2));
} catch (e) { console.error(e.message); process.exitCode = 1; }
