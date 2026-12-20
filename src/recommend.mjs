// Keep the matching policy here. Library names, alternatives and order live in kit/libraries.json.
const rules = [
  ['volume', 'Flows and volumes', /\b(sankey|volumes?|funnels?|budgets?|allocations?|attrition|throughput|drop offs?|rejected|deduplicat\w*|reconciliation|\d+(?: million| billion|k|m)? records|where .* go)\b/g,
    'Trace how much reaches each destination. Check that totals balance at each split.'],
  ['protocol', 'Protocol', /\b(api calls?|apis?|oauth\w*|handshakes?|protocols?|messages?|webhooks?|request response|sequence diagram|retries)\b/g,
    'Follow one request through the participants and identify who responds next.'],
  ['hierarchy', 'Hierarchy', /\b(hierarch\w*|org charts?|reports? to|reporting lines?|subordinates?|organizational charts?|drill downs?|drilldowns?|treemaps?|sunbursts?|parent child|taxonom\w*)\b/g,
    'Follow a parent to its children and check how each branch contributes to the whole.'],
  ['geospatial', 'Geospatial', /\b(geospatial|geograph\w*|choropleths?|maps? by|counties|(?:by|each|per) (?:region|state|district|county|zip code|province)|latitudes?|longitudes?|regional rates|boundary maps?|map of)\b/g,
    'Use bundled boundaries and a common denominator. Offer a ranked comparison for small regions.'],
  ['statistics', 'Statistical analysis', /\b(statistic\w*|spread of|(?:measurements|observations|values) vary|margin of error|histograms?|box plots?|confidence intervals?|outliers?|percentiles?|variance|standard deviation|quartiles?|density plots?)\b/g,
    'Compare spread and center. Label the sample size and uncertainty.'],
  ['planning', 'Temporal planning', /\b(gantt|launch dates?|task dependencies|delivery dates?|roadmaps?|milestones?|critical path|project plans?|scheduling|schedules?|project timeline|deadlines?)\b/g,
    'Align start and end dates and highlight the task that delays delivery.'],
  ['decision', 'Decision logic', /\b(decision (trees?|tables?|logic|rules?)|eligibility|if then|branching rules?|business rules?|rule engines?)\b/g,
    'Trace one input through the rules and test a boundary case.'],
  ['state', 'State transitions', /\b(state (machines?|diagrams?|transitions?|charts?)|finite states?|transitions? between|statecharts?|allowed transitions?|reopen(?:ed|ing)? (?:a |the )?(?:ticket|case)|status changes?)\b/g,
    'Show the current state, permitted events and an invalid transition.'],
  ['multivariate', 'Multivariate exploration', /\b(multivariate|linked views?|linked charts?|linked selection|parallel coordinates|scatterplot matrix|scatter plot matrix|multiple variables|many dimensions|correlation matrix|multiple dimensions)\b/g,
    'Link the same observation across axes. Explain scales before comparing patterns.'],
  ['algorithm', 'Algorithms', /\b(algorithms?|sort\w*|trees?|graphs?|shortest path|traversal|bfs|dfs|dijkstra|nodes?|edges?)\b/g,
    'Show the changing state after each operation and mark the next choice.'],
  ['physics', 'Physics', /\b(physics|motion|forces?|gravity|projectiles?|pendulum|orbits?|velocity|acceleration|simulation)\b/g,
    'Change one physical parameter and predict how the trajectory changes.'],
  ['math', 'Math', /\b(math\w*|gradient descent|learning rates?|geometry|equations?|functions?|derivatives?|integrals?|calculus|vectors?|trigonometry|parabola)\b/g,
    'Vary a parameter and connect the equation to the change in shape.'],
  ['terms', 'Vocabulary', /\b(vocabulary|terms?|buzzwords?|keywords?|word cloud|word frequencies|glossary|topics?)\b/g,
    'Show which terms dominate. Use bars when exact comparisons matter.'],
  ['trend', 'Data story', /\b(trends?|over time|growth|sales|revenue|monthly|quarterly|time series|yearly|compar\w*|distribution|percentages?)\b/g,
    'Use consistent scales to compare values and call out the largest change.'],
  ['process', 'Process', /\b(process\w*|pipelines?|workflows?|stages?|steps?|journeys?|migration|migrate|integration|systems?|dependencies|lifecycle|data flow)\b/g,
    'Follow one example through the stages and mark the handoffs.'],
  ['architecture', 'Architecture', /\b(architectur\w*|microservices?|system context|integration layers?|service boundaries|trust boundar(?:y|ies)|deployment diagrams?|component diagrams?)\b/g,
    'Follow one request across system boundaries and identify who owns each handoff.']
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
