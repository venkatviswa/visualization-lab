import { readFileSync } from 'node:fs';
import { createPlanner, createResolver, inputSchema } from './composition.mjs';

const [option, arg, ...extra] = process.argv.slice(2);
try {
  const source = JSON.parse(readFileSync(new URL('libraries.json', import.meta.url), 'utf8'));
  const { catalog } = createPlanner(source);
  const plan = createResolver(source);
  const takesArg = ['--json', '--file'].includes(option);
  if (!option || takesArg !== (arg !== undefined) || extra.length)
    throw new Error('Usage: node kit/compose.mjs <library> | --file path | --json object | --catalog | --schema');
  let result;
  if (option === '--catalog') result = catalog;
  else if (option === '--schema') result = inputSchema(catalog);
  else if (option === '--file') result = plan(JSON.parse(readFileSync(arg, 'utf8')));
  else if (option === '--json') result = plan(JSON.parse(arg));
  else result = plan(option);
  console.log(JSON.stringify(result, null, 2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
