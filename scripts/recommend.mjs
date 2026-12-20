import { configuredAdvisor } from '../src/semantic.mjs';

const args = process.argv.slice(2);
try {
  const request = args[0] === '--json' ? JSON.parse(args[1]) : { goal: args.join(' ') };
  console.log(JSON.stringify(await configuredAdvisor()(request), null, 2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
