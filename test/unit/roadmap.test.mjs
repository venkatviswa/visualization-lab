import test from 'node:test';
import assert from 'node:assert/strict';
import { read, json, exists } from '../helpers.mjs';

test('release tracker and backlog agree and include the current package milestone', () => {
  const roadmap = read('ROADMAP.md');
  const backlog = read('BACKLOG.md').split('## Milestone checklist')[1].split('## Visualization Studio')[0];
  const tracker = [...roadmap.matchAll(/^\| (\d+\.\d+) \| (Merged|Implemented|In progress|Planned) \|/gm)];
  const tasks = [...backlog.matchAll(/^- \[([ x])\] (\d+\.\d+) · /gm)];
  const current = json('package.json').version.split('.').slice(0,2).join('.');
  assert.ok(tracker.some(([,version]) => version === current), 'Update ROADMAP.md for ' + current);
  assert.deepEqual(tasks.map(m => m[2]), tracker.map(m => m[1]));
  for (const [,version,status] of tracker) {
    const done = ['Merged','Implemented'].includes(status);
    assert.equal(tasks.find(m => m[2] === version)[1] === 'x', done, version);
    if (done) assert.ok(exists('docs/v' + version + '.md'), 'Missing release guide ' + version);
  }
  for (const [,file] of roadmap.matchAll(/\]\((?!https?:)([^)#]+)(?:#[^)]+)?\)/g))
    assert.ok(exists(file), 'Broken roadmap reference ' + file);
});
