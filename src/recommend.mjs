// Keep the matching policy here. Library names, alternatives and order live in kit/libraries.json.
const rules = [
  ['volume', 'Flows and volumes', /\b(sankey|volumes?|funnels?|budgets?|allocations?|attrition|throughput|drop offs?|rejected|deduplicat\w*|reconciliation|\d+(?: million| billion|k|m)? records|where .* go)\b/g,
    'Trace how much reaches each destination. Check that totals balance at each split.'],
  ['protocol', 'Protocol', /\b(api calls?|apis?|oauth\w*|handshakes?|protocols?|messages?|webhooks?|request response|sequence diagram|retries)\b/g,
    'Follow one request through the participants and identify who responds next.'],
  ['algorithm', 'Algorithms', /\b(algorithms?|sort\w*|trees?|graphs?|shortest path|traversal|bfs|dfs|dijkstra|nodes?|edges?)\b/g,
    'Show the changing state after each operation and mark the next choice.'],
  ['physics', 'Physics', /\b(physics|motion|forces?|gravity|projectiles?|pendulum|orbits?|velocity|acceleration|simulation)\b/g,
    'Change one physical parameter and predict how the trajectory changes.'],
  ['math', 'Math', /\b(math\w*|geometry|equations?|functions?|derivatives?|integrals?|calculus|vectors?|trigonometry|parabola)\b/g,
    'Vary a parameter and connect the equation to the change in shape.'],
  ['terms', 'Vocabulary', /\b(vocabulary|terms?|buzzwords?|keywords?|word cloud|word frequencies|glossary|topics?)\b/g,
    'Show which terms dominate. Use bars when exact comparisons matter.'],
  ['trend', 'Data story', /\b(trends?|over time|growth|sales|revenue|monthly|quarterly|time series|yearly|compar\w*|distribution|percentages?)\b/g,
    'Use consistent scales to compare values and call out the largest change.'],
  ['process', 'Process', /\b(process\w*|pipelines?|workflows?|architectur\w*|stages?|steps?|journeys?|migration|migrate|integration|systems?|dependencies|lifecycle|data flow)\b/g,
    'Follow one example through the stages and mark the handoffs.']
];

export function createRecommender(catalog) {
  const libs = new Map(catalog.libraries.map(l => [l.id, l]));
  const groups = rules.map(([id, prefix, pattern, guidance]) => {
    const matches = catalog.trios.filter(t => t.concept.startsWith(prefix));
    if (matches.length !== 1) throw new Error('Expected one catalog group for ' + id);
    const picks = matches[0].picks;
    for (const pick of picks) for (const a of pick.alt) {
      if (!libs.has(a.id)) throw new Error('Unknown library ' + a.id);
    }
    return { id, pattern, guidance, picks };
  });

  // Plotly supports 3D surfaces, but its Sankey and time-series picks here are planar.
  const dimensions = (g, lib) => lib.id === 'plotly' && g.id !== 'math' ? '2D' : lib.dim;

  return function recommend({ goal, intent = 'auto', dimension = 'any', topK = 3 } = {}) {
    if (typeof goal !== 'string' || !goal.trim() || goal.length > 2000)
      throw new TypeError('Describe the goal in 1–2000 characters.');
    if (!Number.isInteger(topK) || topK < 1 || topK > 3) throw new RangeError('topK must be 1–3.');
    if (!['any', '2D', '3D'].includes(dimension)) throw new RangeError('Unknown dimension.');
    if (intent !== 'auto' && !groups.some(g => g.id === intent)) throw new RangeError('Unknown intent.');

    const clean = goal.toLowerCase().replace(/[^a-z0-9]+/g, ' ');
    const ranked = groups.map(g => ({ ...g, hits: [...new Set(clean.match(g.pattern) || [])] }))
      .filter(g => intent === 'auto' ? g.hits.length : g.id === intent)
      .sort((a, b) => b.hits.length - a.hits.length);
    if (!ranked.length) return { intent: null, matches: [], recommendations: [],
      question: 'What should someone follow or compare? Try a workflow, message order, quantities, or a trend.' };

    const recommendations = [];
    for (const g of ranked) {
      for (const pick of g.picks) {
        const choice = pick.alt.find(a => {
          const lib = libs.get(a.id);
          return (dimension === 'any' || dimensions(g, lib).split('/').includes(dimension))
            && !recommendations.some(r => r.id === a.id);
        });
        if (!choice) continue;
        const lib = libs.get(choice.id);
        recommendations.push({ id: lib.id, name: lib.name, intent: g.id,
          form: choice.as || lib.purpose, why: g.guidance, dimension: dimensions(g, lib) });
        if (recommendations.length === topK) break;
      }
      if (recommendations.length === topK) break;
    }
    return { intent: ranked[0].id, matches: ranked.map(g => ({ intent: g.id, terms: g.hits })),
      recommendations, question: recommendations.length ? null : 'No matching format. Try allowing either dimension.' };
  };
}
