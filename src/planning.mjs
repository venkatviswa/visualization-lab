// Planning is data only. The standalone kit owns compatibility, mode checks and scoring.
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { read, keyword } from './lab.mjs';
import { createResolver } from '../kit/composition.mjs';
import { rubric, rubricVersion } from '../kit/scoring.mjs';
import { lessonHash } from '../scripts/lesson_hash.mjs';

const catalog = read('kit/libraries.json');
const resolve = createResolver(catalog);
const roles = catalog.composition.roles;
const ids = new Set([...catalog.libraries.map(l => l.id), ...Object.values(roles).flatMap(Object.keys)]);
const root = fileURLToPath(new URL('../', import.meta.url));

export function validate({ composition }) {
  try {
    const resolved = resolve(composition);
    const library = catalog.libraries.find(l => l.id === resolved.lib);
    const assets = [...resolved.scripts];
    if (['three','story3d'].includes(resolved.lib)) {
      const head = catalog.libraries.find(l => l.id === 'three').head;
      const map = JSON.parse(head.match(/<script type="importmap">(.+?)<\/script>/)[1]).imports;
      assets.push(map.three.replace('{{CDN}}',''), map['three/addons/'].replace('{{CDN}}','') + 'controls/OrbitControls.js');
    }
    if (resolved.lib === 'story3d') assets.push('kit/story3d_kit.js');
    if (resolved.lib === 'reactflow') assets.push('kit/reactflow.css');
    return { valid: true, ...resolved, assets, issues: [], missing: [], fixes: [] };
  } catch (error) {
    const parts = typeof composition === 'string' ? { primary: composition } : composition;
    const missing = [parts.primary, parts.layout, parts.animation, parts.style, ...(parts.supporting || [])]
      .filter(id => id != null && !ids.has(id));
    const fixes = ['Start with a registered primary and omit optional roles, then add compatible parts one at a time.'];
    for (const [role, group] of Object.entries(roles)) {
      if (parts[role] !== undefined) fixes.push(role + ' options for ' + parts.primary + ': ' +
        (Object.keys(group).filter(k => group[k].for === '*' || group[k].for.includes(parts.primary)).join(', ') || 'omit this role'));
    }
    return { valid: false, issues: [error.message], missing, fixes };
  }
}

// Choose companion views for the selected objective. Never assume numeric data for a process diagram.
const diagrams = new Set(['architecture','state','protocol','decision','process','algorithm','hierarchy']);
const diagramsPaired = [
  ['reactflow', 'lucide', 'interactive diagram', 'Distinguish roles using labeled icons on the nodes.'],
  ['svg', 'd3', 'step-by-step diagram', 'Use D3 to lay out relationships and SVG to highlight the selected path.'],
  ['d3', 'lucide', 'relationship explorer', 'Group related items in D3 and add labeled symbols for their types.']
];
const measuresPaired = [
  ['svg', 'chartjs', 'annotated chart', 'Use SVG to mark the selected step and Chart.js to compare its values.'],
  ['svg', 'd3', 'interactive small multiples', 'Use D3 scales to align SVG panels and highlight a shared observation.'],
  ['d3', 'chartjs', 'linked detail chart', 'Select a mark in D3 and inspect the corresponding measures in Chart.js.']
];
const checks = ['shared model and check','control extremes','synchronized playback','phone and desktop screenshots',
  'keyboard','text equivalent','reduced motion','runtime errors','size and load time'];

export async function propose(advise, { goal, audience, constraints = {}, intent, mode, spec }) {
  const objective = goal ?? spec.objective;
  const response = await advise({ goal: objective, intent, dimension: constraints.dimension ?? 'any' });
  const focus = response.intent;
  const pool = [];
  function add(primary, form, strategy, supporting, layout, style) {
    if (constraints.allowedLibraries && !constraints.allowedLibraries.includes(primary)) return;
    const dimension = constraints.dimension ?? (catalog.libraries.find(l => l.id === primary).dim === '3D' ? '3D' : '2D');
    const c = { primary, id: [primary,layout,supporting,style].filter(Boolean).join('-'), layout, style, form, strategy,
      constraints: { dimension, offline: constraints.offline, accessible: constraints.accessible },
      ...(supporting ? { supporting: [supporting] } : {}) };
    const result = resolve(c);
    const why = !audience ? strategy : strategy + (/architect|developer|engineer/i.test(audience)
      ? ' Show technical assumptions and let the audience inspect one edge case.'
      : /executive|leadership|board/i.test(audience)
        ? ' Lead with the decision and summarize the impact in one sentence.'
        : ' Introduce the labels before asking the audience to predict the result.');
    pool.push({ ...result, why });
  }
  // A mixed retrieval result can include unrelated fallback intents. Keep the comparison on one objective.
  const picks = focus ? keyword({ goal: objective, intent: focus, dimension: constraints.dimension }).recommendations : [];
  for (const pick of picks) {
    const detail = pick.id === 'echarts' ? (focus === 'hierarchy'
      ? ' Drill into a tile and reconcile its children against the parent total.'
      : ' Select an item to update the linked breakdown and reset to the full population.') : '';
    add(pick.id, pick.form, pick.why + detail);
  }
  if (picks.length && constraints.dimension !== '3D') {
    if (focus === 'math') {
      add('svg', 'number line', 'Render the equation with KaTeX and relate each substituted value to the signed step.', 'katex');
      add('svg', 'number line', 'Sketch the step with Rough.js. Keep exact endpoints and typeset labels. Compare with plain strokes.', 'katex', undefined, 'rough');
    }
    if (focus === 'architecture') add('reactflow', 'architecture diagram',
      'Use ELK to route each integration through a named input or output port. Trace the normal path and the retry path.', undefined, 'elkjs');
    const paired = diagrams.has(focus) ? diagramsPaired : measuresPaired;
    const order = diagrams.has(focus) ? [0, 1, 2] : [2, 0, 1];
    for (const i of order) {
      const [primary, partner, form, strategy] = paired[i];
      add(primary, form, picks[0].why + ' ' + strategy, partner);
    }
  }
  const presets = pool.filter(c => c.buildMode === 'preset');
  const composites = pool.filter(c => c.buildMode === 'composite');
  const common = { intent: focus, objective, audience, retrieval: response.retrieval };
  if (!mode) {
    const list = [presets[0], composites[0], ...presets.slice(1), ...composites.slice(1)].filter(Boolean);
    return { ...common, recommendations: list.slice(0,3), alternatives: list.slice(3),
      question: list.length ? null : response.question || 'Can you broaden the allowed primary libraries?' };
  }
  const selected = { quick: pool.slice(0,1), solo: presets, composite: composites.slice(0,3),
    hybrid: [presets[0], composites[0], presets[1]].filter(Boolean) }[mode];
  const enough = mode === 'quick' ? selected.length === 1 : selected.some(c => c.composition.constraints.dimension === '2D') &&
    (mode === 'hybrid' ? presets.length && composites.length : selected.length === 3);
  if (!enough) return { ...common, mode, contenders: [], question: !focus ? response.question :
    'Insufficient compatible approaches. Allow 2D and more primary libraries or choose Quick.' };
  return { ...common, mode, spec, contenders: selected, question: null,
    checks: constraints.offline ? [...checks, 'network disabled'] : checks,
    judging: mode === 'quick' ? null : { rubricVersion, rubric, minimumEligible: 2, tieBreak: ['simplicity','2D'] } };
}

export function examples({ form, components = [], limit = 5, verifiedOnly = false }) {
  if (!form && !components.length) throw Error('Supply a form or at least one component ID.');
  if (components.some(c => !ids.has(c))) throw Error('Unknown component ID.');
  const gallery = read('gallery/gallery.json');
  const matches = [];
  for (const slug of gallery.order) {
    const ref = gallery.refs[slug];
    const dir = ref ? 'examples/' + ref.example : 'gallery/items/' + slug;
    const meta = dir + (ref ? '/lesson.json' : '/meta.json');
    const data = read(meta);
    const versions = ref ? data.versions : [...'abcdef'].flatMap(k => data[k] ? [{ ...data[k], id: k }] : []);
    for (const v of versions) {
      if (form && !v.form?.toLowerCase().includes(form.toLowerCase())) continue;
      const c = resolve(v.composition ?? v.lib, v.lib).composition;
      const used = [c.primary, c.layout, c.animation, c.style, ...c.supporting,
        ...(roles.layout[c.layout]?.requires ?? []), ...(c.primary === 'story3d' ? ['three'] : [])];
      if (!components.every(k => used.includes(k))) continue;
      const hash = lessonHash(root, slug, gallery, ['scripts/build_gallery.mjs','scripts/lesson_hash.mjs']);
      const verified = ['json','jpg'].every(ext => existsSync(root + '.work/gallery-cache/' + slug + '.' + hash + '.' + ext));
      if (verifiedOnly && !verified) continue;
      matches.push({ slug, title: (ref || data).title, form: v.form, composition: c, verified, meta,
        source: dir + '/' + v.id.toLowerCase() + '.js' });
    }
  }
  return { total: matches.length, examples: matches.sort((a,b) => Number(b.verified) - Number(a.verified)).slice(0, limit) };
}
