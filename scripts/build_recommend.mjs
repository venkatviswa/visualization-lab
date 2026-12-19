import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createRecommender } from '../src/recommend.mjs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const { libraries, trios } = JSON.parse(read('kit/libraries.json'));
const catalog = { libraries: libraries.map(({ id, name, dim, purpose }) => ({ id, name, dim, purpose })), trios };
createRecommender(catalog); // Fail the build if the recommendation rules drift from the kit.
const source = read('src/recommend.mjs').replace('export function createRecommender', 'function createRecommender');
const script = source + '\nconst recommend = createRecommender(' + JSON.stringify(catalog).replaceAll('<', '\\u003c') + ');';
const html = read('src/recommend.html').replace('/*ENGINE*/', () => script);
mkdirSync(new URL('../dist/', import.meta.url), { recursive: true });
writeFileSync(new URL('../dist/recommend.html', import.meta.url), html);
