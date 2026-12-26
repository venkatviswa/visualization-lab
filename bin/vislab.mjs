#!/usr/bin/env node
// The installed package's one command. `mcp` speaks the protocol on stdout, so nothing here prints before it.
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { read } from '../src/lab.mjs';
import { places } from '../src/home.mjs';

const HELP = `Visualization Lab ${read('package.json').version}

  visualization-lab setup     once: Chromium for the checks, and the drawing libraries
  visualization-lab studio    open the Studio in a browser    [--port 8790] [--no-open]
  visualization-lab review    blind scoring by people         pack [project] | report [folder]
  visualization-lab gallery   the shared gallery's address    set VISLAB_GALLERY to a folder a team shares
  visualization-lab mcp       the MCP server, over stdio      (your MCP client runs this one)
  visualization-lab planner   the planning tools, over HTTP   [--port 8791] a pilot, for this computer
  visualization-lab from-plan plan there, build here          --planner <address> --goal "what to explain"

Studio projects are kept in ${places().projects}
The shared gallery is in    ${places().gallery}
`;
const [name, ...args] = process.argv.slice(2);

async function setup() {
  // The package's own Playwright, so the browser it downloads is the build that this version looks for.
  const cli = path.join(path.dirname(createRequire(import.meta.url).resolve('playwright/package.json')), 'cli.js');
  console.log('Chromium, which opens and checks each visual:');
  const browser = spawnSync(process.execPath, [cli, 'install', 'chromium'], { stdio: 'inherit' }).status === 0;
  console.log(browser ? 'ready' : 'not installed');
  const { libraryFiles, fetchLibraries } = await import('../scripts/libfiles.mjs'), { libraries, composition } = read('kit/libraries.json');
  const out = places().libraries, files = libraryFiles(libraries, composition);
  console.log(`\nDrawing libraries, from jsDelivr into ${out}\nEach keeps its own licence, listed in THIRD-PARTY-NOTICES.md in this package:`);
  const n = await fetchLibraries(files, out, { log: line => console.log('  ' + line) });
  console.log(n.failed ? `${n.failed} of ${files.length} files did not download. Run setup again.` : `ready (${files.length} files)`);
  if (!browser || n.failed) process.exitCode = 1;
}

if (name === 'mcp') await import('../mcp/server.mjs');
else if (name === 'studio') await (await import('../studio/server.mjs')).main(args);
else if (name === 'review') await (await import('../studio/review.mjs')).main(args).catch(e => { console.error(e.message); process.exitCode = 1; });
else if (name === 'gallery') await (await import('../studio/gallery.mjs')).main();
else if (name === 'planner' || name === 'from-plan') await (await import(name === 'planner' ? '../mcp/remote.mjs' : '../studio/planned.mjs')).main(args).catch(e => { console.error(e.message); process.exitCode = 1; });
else if (name === 'setup') await setup();
else if (['-v', '--version'].includes(name)) console.log(read('package.json').version);
else if (!name || ['help', '-h', '--help'].includes(name)) console.log(HELP);
else { console.error('Unknown command: ' + name + '\n\n' + HELP); process.exitCode = 1; }
