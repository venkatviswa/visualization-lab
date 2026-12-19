import { keyword, read } from './lab.mjs';
import { vectors } from './provider.mjs';
import { ollama } from './ollama.mjs';

const samples = Object.entries(read('src/concepts.json')).flatMap(([intent, texts]) =>
  texts.map(text => ({ intent, text })));

export function createAdvisor({ provider, mode = 'keyword', threshold = 0.5 } = {}) {
  if (!['keyword', 'semantic', 'hybrid', 'auto'].includes(mode)) throw new Error('Unknown VISLAB_MODE');
  if (!Number.isFinite(threshold) || threshold < 0 || threshold > 1) throw new Error('Invalid VISLAB_THRESHOLD');
  let cache;
  async function similarities(goal) {
    // Coalesce concurrent requests. A failed initialization is retryable.
    cache ??= vectors(provider, samples.map(s => s.text)).catch(error => { cache = undefined; throw error; });
    const examples = await cache;
    const [query] = await vectors(provider, [goal]);
    if (query.length !== examples[0].length) {
      cache = undefined;
      throw new Error('Changed embedding dimension');
    }
    const scores = new Map();
    examples.forEach((v, i) => {
      const id = samples[i].intent;
      const cosine = v.reduce((s, n, j) => s + n * query[j], 0);
      scores.set(id, Math.max(scores.get(id) ?? -1, cosine));
    });
    return scores;
  }
  return async request => {
    const base = keyword(request); // Validate before sending anything to a provider.
    if (!provider || mode === 'keyword' || (request.intent && request.intent !== 'auto')) return base;
    let scores;
    try {
      scores = await similarities(request.goal);
    } catch {
      return { ...base, retrieval: { requested: mode, used: 'keyword', warning: 'embeddings_unavailable' } };
    }
    // Give a supported lexical match a capped bonus, never count repeated terms.
    const combined = new Map([...scores].filter(([, score]) => score >= threshold));
    if (mode !== 'semantic') {
      for (const match of base.matches) {
        const bonus = Math.min(3, match.terms.length) * 0.12;
        combined.set(match.intent, (combined.get(match.intent) ?? threshold - 0.12) + bonus);
      }
    }
    const ranked = [...combined].sort((a, b) => b[1] - a[1]);
    const retrieval = { requested: mode, used: mode === 'auto' ? 'hybrid' : mode, model: provider.model, threshold,
      candidates: ranked.map(([intent, score]) => ({ intent, score })) };
    if (!ranked.length) return { intent: null, matches: [], recommendations: [], retrieval,
      question: 'Which quantity, interaction or process should the learner follow?' };
    const recommendations = [];
    const matches = [];
    const limit = request.topK ?? 3;
    for (const [intent] of ranked) {
      const group = keyword({ ...request, intent });
      matches.push(...group.matches);
      if (recommendations.length >= limit) continue;
      for (const item of group.recommendations) {
        if (!recommendations.some(r => r.id === item.id)) recommendations.push(item);
        if (recommendations.length === limit) break;
      }
    }
    return { intent: ranked[0][0], matches, recommendations, retrieval,
      question: recommendations.length ? null : 'No matching format. Try allowing either dimension.' };
  };
}

export function configuredAdvisor(env = process.env) {
  const mode = env.VISLAB_MODE || 'keyword';
  return createAdvisor({ mode, threshold: Number(env.VISLAB_THRESHOLD ?? 0.5),
    provider: mode === 'keyword' || (mode === 'auto' && !env.VISLAB_MODEL) ? undefined : ollama({ model: env.VISLAB_MODEL, port: env.VISLAB_PORT }) });
}
