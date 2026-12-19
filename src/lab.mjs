import { readFileSync } from 'node:fs';
import { createRecommender } from './recommend.mjs';

export const read = path => JSON.parse(readFileSync(new URL('../' + path, import.meta.url), 'utf8'));
const catalog = read('kit/libraries.json');
export const keyword = createRecommender(catalog);
export const libraries = catalog.libraries.map(({ id, name, dim, purpose }) => ({ id, name, dim, purpose }));
export function library(id) {
  const item = libraries.find(l => l.id === id);
  if (!item) throw new Error('Unknown library. Use list_libraries for valid IDs.');
  return item;
}
export function details(id) {
  return { ...library(id), notes: catalog.libraries.find(l => l.id === id).notes,
    comparisons: catalog.comparisons.filter(c => [c.a, c.b].includes(id)) };
}
export function compare(a, b) {
  if (a === b) throw new Error('Choose two different libraries.');
  const pair = [library(a), library(b)];
  const comparison = catalog.comparisons.find(c => [c.a, c.b].includes(a) && [c.a, c.b].includes(b));
  return { libraries: pair, comparison: comparison ?? null,
    guidance: comparison?.learn ?? 'No curated comparison for this pair. Compare their purposes and dimensions.' };
}

function lessons() {
  const { order, refs } = read('gallery/gallery.json');
  return order.map(slug => {
    const ref = refs[slug];
    const path = ref ? 'examples/' + ref.example + '/lesson.json' : 'gallery/items/' + slug + '/meta.json';
    const data = read(path);
    const versions = ref ? data.versions : [...'abcdef'].map(k => data[k]).filter(Boolean);
    return { slug, path, title: (ref || data).title, category: (ref || data).category,
      goal: data.goal, libraries: [...new Set(versions.map(v => v.lib))],
      forms: versions.map(v => v.form).filter(Boolean) };
  });
}
let gallery;
export function search({ query, libraryId, limit = 5 }) {
  if (libraryId) library(libraryId);
  gallery ??= lessons();
  const words = [...new Set(query.toLowerCase().match(/[a-z0-9]+/g))];
  if (!words.length) throw new Error('Supply at least one English search term.');
  const results = gallery.filter(l => !libraryId || l.libraries.includes(libraryId)).map(l => {
    const title = (l.title + ' ' + l.slug).toLowerCase();
    const body = [l.category, l.goal, ...l.libraries, ...l.forms].join(' ').toLowerCase();
    const score = words.reduce((n, word) => n + (title.includes(word) ? 3 : body.includes(word) ? 1 : 0), 0);
    return { ...l, score };
  }).filter(l => l.score).sort((a, b) => b.score - a.score);
  return { total: results.length, lessons: results.slice(0, limit) };
}
