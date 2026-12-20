import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { read, libraries, details, compare, search } from '../src/lab.mjs';
import { configuredAdvisor } from '../src/semantic.mjs';

const server = new McpServer({ name: 'visualization-lab', version: read('package.json').version });
const id = z.enum(libraries.map(l => l.id));
const intent = z.enum(['auto', 'volume', 'process', 'terms', 'protocol', 'physics', 'math', 'trend', 'algorithm']);
function tool(name, description, schema, run) {
  server.registerTool(name, {
    description, inputSchema: z.strictObject(schema),
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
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
}, configuredAdvisor());
tool('list_libraries', 'List supported library IDs, purposes and dimensions.', {}, () => ({ libraries }));
tool('get_library', 'Read library notes and curated comparisons.', { id }, args => details(args.id));
tool('compare_libraries', 'Compare two distinct libraries. Returns curated trade-offs when available.',
  { a: id, b: id }, ({ a, b }) => compare(a, b));
tool('search_gallery', 'Find existing lessons by English keywords and optional library ID.', {
  query: z.string().trim().min(1).max(250), libraryId: id.optional(), limit: z.int().min(1).max(10).optional()
}, search);
await server.connect(new StdioServerTransport());
