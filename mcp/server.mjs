import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { registerAppTool, registerAppResource, RESOURCE_MIME_TYPE } from '@modelcontextprotocol/ext-apps/server';
import { z } from 'zod';
import { read, libraries, details, compare, search } from '../src/lab.mjs';
import { configuredAdvisor } from '../src/semantic.mjs';

import { propose, validate, examples } from '../src/planning.mjs';
import { places } from '../src/home.mjs';
import { comparison, view, VIEW } from './compare.mjs';

const advise = configuredAdvisor();
const server = new McpServer({ name: 'visualization-lab', version: read('package.json').version });
const id = z.enum(libraries.map(l => l.id));
const intent = z.enum(['auto', ...Object.keys(read('src/concepts.json'))]);
const READS = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
function tool(name, description, schema, run, annotations = READS) {
  server.registerTool(name, {
    description, inputSchema: z.strictObject(schema), annotations
  }, async args => {
    try {
      const result = await run(args);
      return { structuredContent: result, content: [{ type: 'text', text: JSON.stringify(result) }] };
    } catch (error) {
      return { isError: true, content: [{ type: 'text', text: error.message }] };
    }
  });
}

tool('recommend_visualization', 'Rank visual forms for a learning goal. Set intent for a known concept, otherwise leave it on auto.', {
  goal: z.string().max(2000).trim().min(1), intent: intent.optional(),
  dimension: z.enum(['any', '2D', '3D']).optional(), topK: z.int().min(1).max(3).optional()
}, advise);
tool('list_libraries', 'List supported library IDs, purposes and dimensions.', {}, () => ({ libraries }));
tool('get_library', 'Read library notes and curated comparisons.', { id }, args => details(args.id));
tool('compare_libraries', 'Compare two distinct libraries. Returns curated trade-offs when available.',
  { a: id, b: id }, ({ a, b }) => compare(a, b));
tool('search_gallery', 'Find existing lessons by English keywords and optional library ID.', {
  query: z.string().trim().min(1).max(250), libraryId: id.optional(), limit: z.int().min(1).max(10).optional()
}, search);
const short = z.string().trim().min(1).max(100);
const goal = z.string().max(2000).trim().min(1);
const limits = {
  dimension: z.enum(['2D','3D']).optional(), offline: z.boolean().optional(), accessible: z.boolean().optional()
};
const options = {
  audience: z.string().trim().min(1).max(300).optional(), intent: intent.optional(),
  constraints: z.strictObject({ ...limits, allowedLibraries: z.array(id).min(1).max(libraries.length).optional() }).optional()
};
tool('recommend_composition', 'Rank supported approaches and alternatives. allowedLibraries limits primary renderers.',
  { goal, ...options }, args => propose(advise, args));
tool('validate_composition', 'Resolve a preset or proposed composition and report incompatible or missing components.',
  { composition: z.union([short, z.strictObject({
    primary: short, schemaVersion: z.int().optional(), id: short.optional(), form: short.optional(), strategy: goal.optional(),
    layout: short.optional(), animation: short.optional(), style: short.optional(),
    supporting: z.array(short).max(12).optional(), constraints: z.strictObject(limits).optional()
  })]) }, validate);
tool('plan_bakeoff', 'Prepare contender briefs and shared checks for a teaching objective. No code execution or judging.',
  { ...options, mode: z.enum(['quick','solo','composite','hybrid']).default('solo'),
    spec: z.strictObject({ objective: goal, assumptions: z.array(goal).max(12).optional(),
      controls: z.array(short).max(12).optional(), learnerPrompts: z.strictObject({ predict: goal, explain: goal }).optional() })
  }, args => propose(advise, args));
tool('get_composition_examples', 'Find matching gallery versions with source paths. verifiedOnly requires a matching local gallery verification cache.',
  { form: short.optional(), components: z.array(short).min(1).max(10).optional(),
    limit: z.int().min(1).max(10).optional(), verifiedOnly: z.boolean().optional() }, examples);

// The Studio runs inside this process and ends with it. It is loaded on the first call, so the other tools start without it.
let running = null;
async function studio() {
  const { start } = await import('../studio/server.mjs');
  const s = await start();
  // An open page would keep this process alive after the client has gone: stop the work and leave when the client does.
  const leave = () => { s.engine.stopAll(); process.exit(0); };
  process.stdin.once('end', leave).once('close', leave); process.once('SIGTERM', leave).once('SIGINT', leave);
  return s;
}
tool('open_studio', 'Start the Visualization Studio, a local web page where the user describes something, compares one to five checked visuals, refines one and saves it. Returns its address, which works only in a browser on the computer that runs this server: give the user the link. Calling it again returns the same Studio. Set openBrowser only when the user asks to have it opened for them. It runs until this server stops.',
  { openBrowser: z.boolean().optional() }, async ({ openBrowser = false }) => {
    const alreadyRunning = !!running;
    running ??= studio().catch(error => { running = null;
      throw error.code === 'ERR_MODULE_NOT_FOUND' && /generator\.mjs/.test(error.message) ? Error('The Studio is not built yet. Run npm run build in the checkout, then try again.') : error; });
    const s = await running;
    return { url: s.url, alreadyRunning, browserOpened: openBrowser && await (await import('../studio/server.mjs')).openBrowser(s.url),
      modes: { direct: true, claude: !!s.claude.ask }, claude: s.claude.label, projects: s.engine.dir };
  }, { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false });

// The Studio's Compare step in the chat, view only. A client that renders MCP Apps shows the page; any other reads the same text.
registerAppTool(server, 'show_comparison', {
  title: 'Compare the versions',
  description: 'Show the versions the user built in the Visualization Studio side by side in the chat: their pictures, checks, scores and which one was chosen. View only. Without a project it shows the newest. Set version to get that version with its picture. To build, refine or save one, use open_studio.',
  inputSchema: z.strictObject({ project: z.uuid().optional(), version: z.enum(['A', 'B', 'C', 'D', 'E']).optional() }), annotations: READS, _meta: { ui: { resourceUri: VIEW } }
}, async args => {
  try {
    const { data, picture } = comparison(places().projects, args);
    return { structuredContent: data, content: [{ type: 'text', text: JSON.stringify(data) }, ...(picture ? [{ type: 'image', data: picture, mimeType: 'image/png' }] : [])] };
  } catch (error) { return { isError: true, content: [{ type: 'text', text: error.message }] }; }
});
registerAppResource(server, 'Comparison of the Studio\'s versions', VIEW, { description: 'The versions side by side, view only.' },
  async () => ({ contents: [{ uri: VIEW, mimeType: RESOURCE_MIME_TYPE, text: view(), _meta: { ui: { prefersBorder: false } } }] }));
await server.connect(new StdioServerTransport());
