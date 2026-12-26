// The nine planning tools: bounded data in, data out. They read the catalog and the gallery's own files, and never run submitted
// code, write a file, start anything or publish. The stdio server and the remote planner (mcp/remote.mjs) register the same nine,
// so a plan is the same from either.
import { z } from 'zod';
import { read, libraries, details, compare, search } from '../src/lab.mjs';
import { propose, validate, examples } from '../src/planning.mjs';

const id = z.enum(libraries.map(l => l.id));
const intent = z.enum(['auto', ...Object.keys(read('src/concepts.json'))]);
export const READS = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
export const toolOn = server => function tool(name, description, schema, run, annotations = READS) {
  server.registerTool(name, {
    description, inputSchema: z.strictObject(schema), annotations
  }, async args => {
    try {
      const result = await run(args);
      return { structuredContent: result, content: [{ type: 'text', text: JSON.stringify(result) }] };
    } catch (error) {
      // A system error names files of the computer it happened on, which a remote caller must not see.
      return { isError: true, content: [{ type: 'text', text: error.code && error.syscall ? 'The planner could not read its own files.' : error.message }] };
    }
  });
};

export function planningTools(server, advise) {
  const tool = toolOn(server);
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
}
