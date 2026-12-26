// The course bundle: the folder that a bake-off hands to the masterclass skill, for a version picked in the Studio. Its shape is
// section 7 of docs/SKILL.lesson-visual-bakeoff.md: visual.html, lesson.json, scorecard.md, and fallback.html for a 3D pick.
import { zip } from '../src/zip.mjs';
import { command } from '../src/home.mjs';

// The embed rule, the same words as in kit/verify.mjs, AUTHORING.md and the skill.
export const EMBED_CSS = '.lab-embed{display:block;width:100%;aspect-ratio:16/10;min-height:680px;max-height:85vh;border:0}';
const attr = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;'), tag = s => attr(s).replace(/</g, '&lt;').replace(/>/g, '&gt;');
export const embed = (html, title) => `<style>${EMBED_CSS}</style>\n<iframe class="lab-embed" sandbox="allow-scripts" title="${tag(title)}" srcdoc="${attr(html)}"></iframe>\n`;
const HOW = ['Embed visual.html unchanged, one sandboxed iframe per visual, with srcdoc. embed.html holds that rule and iframe, ready to paste.',
  `<style>${EMBED_CSS}</style>`, 'Never edit or restyle the visual. To change it, make a new revision in the Studio and export it again.',
  'Write the narration, quizzes and recap from this file: objective, assumptions, learnerPrompts and check.', 'speakerNotes are for the presenter and are not in the visual.'];

// versions: every version that passed, as { id, form, library, score: { total, why } | null }; picked is the id of the one exported.
export function bundle({ slug, spec, notes = '', check, picked, versions, revision, visual, fallback = null, picture, code, lesson, offline }) {
  const scored = versions.filter(v => v.score), ranked = [...scored].sort((a, b) => b.score.total - a.score.total), mine = versions.find(v => v.id === picked);
  const best = ranked[0], by = !scored.length ? 'Picked by a person in the Studio. The versions were not scored.'
    : !mine.score ? 'Picked by a person in the Studio. This version was not scored.'
      : best.score.total > mine.score.total ? `Picked by a person in the Studio, over version ${best.id}, which scored higher.` : mine.score.why;
  const data = { title: spec.title, objective: spec.objective, assumptions: spec.assumptions || [], units: spec.units || {},
    params: spec.params, learnerPrompts: spec.learnerPrompts || {}, check: check || null, mode: 'studio', winner: picked, form: mine.form, library: mine.library, revision,
    runnerUp: ranked.find(v => v.id !== picked)?.id || null, ...(scored.length && { scores: Object.fromEntries(ranked.map(v => [v.id, v.score.total])) }), judgeWhy: by,
    fixesApplied: [], ...(notes && { speakerNotes: notes }), needsInternet: !offline, fallback: fallback ? 'fallback.html' : null, embed: HOW };
  const card = `# ${spec.title}\n\nPicked: version ${picked}, ${mine.form} (${mine.library}), revision ${revision}.\n\n${by}\n\n| Version | Form | Drawn with | Score / 100 |\n| --- | --- | --- | --- |\n`
    + [...ranked, ...versions.filter(v => !v.score)].map(v => `| ${v.id} | ${v.form.replace(/\|/g, '/')} | ${v.library} | ${v.score ? v.score.total + (v.score.revision !== undefined && v.id === picked && v.score.revision !== revision ? ` (revision ${v.score.revision})` : '') : 'not scored'} |`).join('\n')
    + `\n\nEvery version here passed the automatic checks. Made with the Studio (${command('studio')}).\n`;
  const files = { 'visual.html': visual, 'embed.html': embed(visual, spec.title), 'lesson.json': JSON.stringify(data, null, 2) + '\n', 'scorecard.md': card, 'picture.png': picture,
    'spec.json': JSON.stringify(spec, null, 2) + '\n', 'renderer.js': code, [slug + '.lesson.json']: lesson, ...(fallback && { 'fallback.html': fallback }) };
  return zip(Object.entries(files).map(([name, data]) => ({ name: slug + '/' + name, data })));
}
