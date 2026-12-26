// Claude mode without drawing code: Claude writes the data of a flow, a sequence, an architecture diagram or a timeline, and
// kit/builders.mjs validates and draws it. The reply is data only: what the builder refuses is never built.
import { dataLesson, KINDS } from '../kit/builders.mjs';

const RULES = {
  flow: ['{"kind": "flow", "title": "...", "measure": "what the amounts count", "links": [{"from": "...", "to": "...", "amount": n}]}',
    '2 to 32 links between at most 24 stages. Names and measure up to 32 characters. Amounts above 0. Each pair appears once, and the links never go in a circle. What enters a middle stage should equal what leaves it.'],
  sequence: ['{"kind": "sequence", "title": "...", "messages": [{"from": "...", "to": "...", "text": "..."}]}',
    '2 to 32 messages in the order they are sent, between at most 8 participants. Names up to 32 characters, texts up to 80.'],
  architecture: ['{"kind": "architecture", "title": "...", "systems": [{"name": "...", "layer": "..."}], "connections": [{"from": "...", "to": "...", "label": "..."}]}',
    '2 to 32 connections between at most 24 systems. Names and layers up to 32 characters, labels up to 40. List the systems layer by layer, first layer first. "layer" and "label" can be left out. Each pair appears once.'],
  timeline: ['{"kind": "timeline", "title": "...", "tasks": [{"name": "...", "start": "2026-01-05", "end": "2026-01-23"}]}',
    '2 to 32 tasks with different names of up to 48 characters. Dates are YYYY-MM-DD. Leave "end" out for a milestone.']
};
// What the drafting prompt says about forms that need no drawing code.
export const FILL_NOTE = '\nThe Studio already draws four forms from data alone: ' + Object.entries(KINDS).map(([k, form]) => '"' + k + '" (' + form + ')').join(', ')
  + '. When one of them suits the request, make it one of the forms, with library "svg" and one more key, "fill": its name in quotes above. At most one form has "fill".';

export function fillPrompt(kind, spec, request, now, words) {
  const [shape, rules] = RULES[kind];
  return 'Give the data for a ' + KINDS[kind] + '. The Studio draws it, so write no code. Reply with ONLY one JSON object of this shape:\n' + shape + '\n' + rules
    + ' Title up to 100 characters. Plain text only: no web addresses, markup, braces or line breaks. No other keys.'
    + '\nKeep every name and number the request gives.\n\nRequest: ' + JSON.stringify(request.goal) + '\nAudience: ' + request.audience
    + (now ? '\n\nCurrent data:\n' + JSON.stringify(now) + '\n\nChange requested by the designer: ' + words + '\nReturn the full updated data. If the change is about how it looks and not about the data, return {"draw": true}.'
      : '\nTitle of the lesson: ' + spec.title + '\nObjective: ' + spec.objective + '\nThe model every version shares (take names and numbers from here, so that all versions tell the same story):\n' + spec.modelCode);
}
// One request, and one more with the reason when the builder refuses the first answer.
export async function fill(ask, kind, prompt, read) {
  for (let attempt = 0; ; attempt++) {
    const input = read(await ask(prompt));
    if (input.draw === true) return null;
    try { if (input.kind !== kind) throw Error('kind must be "' + kind + '"'); return { input, lesson: dataLesson(input).lesson }; }
    catch (e) { if (attempt) throw Error('Claude\'s data does not fit a ' + KINDS[kind] + ': ' + e.message); prompt += '\n\nYour last answer:\n' + JSON.stringify(input) + '\nIt was refused: ' + e.message + '\nReturn the corrected full object.'; }
  }
}
