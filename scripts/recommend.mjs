import { readFileSync } from 'node:fs';
import { createRecommender } from '../src/recommend.mjs';

const catalog = JSON.parse(readFileSync(new URL('../kit/libraries.json', import.meta.url), 'utf8'));
const args = process.argv.slice(2);
try {
  const request = args[0] === '--json' ? JSON.parse(args[1]) : { goal: args.join(' ') };
  console.log(JSON.stringify(createRecommender(catalog)(request), null, 2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
