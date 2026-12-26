// Reads the frozen contracts from docs/contracts.md, and holds real answers and announced inputs against them.
import assert from 'node:assert/strict';
import { read, json } from './helpers.mjs';

export const contracts = JSON.parse(read('docs/contracts.md').match(/```json\n([\s\S]+?)\n```/)[1]);

// What a tool announces (JSON Schema), in the words of the document.
const libraries = json('kit/libraries.json').libraries.map(l => l.id).join('|'), intents = Object.keys(json('src/concepts.json')).join('|');
export function describe(s) {
  if (s.anyOf) return s.anyOf.map(describe);
  if (s.enum) { const ids = s.enum.join('|'); return ids === libraries ? 'library' : ids === 'auto|' + intents ? 'intent' : ids + (s.default === undefined ? '' : ' = ' + s.default); }
  // an unlimited whole number is announced with the largest one JavaScript holds, or with nothing
  const limit = n => n === undefined || Math.abs(n) >= Number.MAX_SAFE_INTEGER ? '' : n;
  if (s.type === 'integer') return 'whole number' + (limit(s.minimum) === '' ? '' : ' ' + s.minimum + '-' + limit(s.maximum));
  if (s.type === 'boolean') return 'true/false';
  if (s.type === 'string') return s.format || 'text' + (s.minLength === undefined && s.maxLength === undefined ? '' : ' ' + (s.minLength ?? 0) + '-' + (s.maxLength ?? ''));
  if (s.type === 'array') return 'list ' + (s.minItems ?? 0) + '-' + (s.maxItems === undefined || s.items.enum?.length === s.maxItems ? '' : s.maxItems) + ' of ' + describe(s.items);
  assert.equal(s.type, 'object'); assert.equal(s.additionalProperties, false, 'an unknown input is refused');
  return Object.fromEntries(Object.entries(s.properties || {}).map(([k, v]) => [k + (s.required?.includes(k) && v.default === undefined ? '' : '?'), describe(v)]));
}

// An answer has every field the document promises, of that kind, and none it does not name.
export function matches(value, shape, at) {
  if (typeof shape === 'object') {
    assert.ok(value && typeof value === 'object' && !Array.isArray(value), at + ' is an object');
    const known = Object.keys(shape).map(k => k.replace('?', ''));
    assert.deepEqual(Object.keys(value).filter(k => value[k] !== undefined && !known.includes(k)), [], at + ' has only documented fields');
    for (const [k, kind] of Object.entries(shape)) {
      const name = k.replace('?', '');
      if (value[name] === undefined) assert.ok(k.endsWith('?'), at + '.' + name + ' is always there');
      else matches(value[name], kind, at + '.' + name);
    }
  } else if (shape.endsWith(' or null')) { if (value !== null) matches(value, shape.slice(0, -8), at); }
  else if (shape.startsWith('list of ')) { assert.ok(Array.isArray(value), at + ' is a list'); value.forEach((v, i) => matches(v, shape.slice(8), at + '[' + i + ']')); }
  else if (contracts.shapes[shape]) matches(value, contracts.shapes[shape], at);
  else assert.equal(value === null ? 'null' : typeof value, { text: 'string', number: 'number', 'true/false': 'boolean', object: 'object' }[shape], at + ' is ' + shape);
}
export const answers = (tool, value) => matches(JSON.parse(JSON.stringify(value)), contracts.tools[tool].answer, tool);
