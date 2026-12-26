import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { registerAppTool, registerAppResource, RESOURCE_MIME_TYPE } from '@modelcontextprotocol/ext-apps/server';
import { z } from 'zod';
import { read } from '../src/lab.mjs';
import { configuredAdvisor } from '../src/semantic.mjs';
import { places } from '../src/home.mjs';
import { planningTools, toolOn, READS } from './tools.mjs';
import { comparison, view, VIEW } from './compare.mjs';

const server = new McpServer({ name: 'visualization-lab', version: read('package.json').version });
const tool = toolOn(server);
planningTools(server, configuredAdvisor());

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
