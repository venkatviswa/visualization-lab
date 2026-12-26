// JSON only: a chart, or a flow, sequence, architecture or timeline (builders.mjs). Write the importable lesson to stdout.
import fs from 'node:fs';
import { dataLesson } from './builders.mjs';
try {
  const file = process.argv[2];
  if (!file || fs.statSync(file).size > 65536) throw Error('Supply a JSON file up to 64 KiB');
  const lesson = dataLesson(JSON.parse(fs.readFileSync(file, 'utf8')));
  console.log(JSON.stringify(lesson, null, 2));
} catch (e) { console.error(e.message); process.exitCode = 1; }
