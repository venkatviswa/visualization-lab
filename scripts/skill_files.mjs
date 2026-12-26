// What the toolkit and the bake-off skill are made of, in one place. scripts/build.mjs publishes these beside the page
// (dist/kit/, dist/examples/) and scripts/build_skill.mjs packs the same files into the skill's folder.

// The four lessons built into the page (examples/<name>/ with a "constant" in lesson.json), in picker order.
export const BUILT_IN = ['projectile', 'rocket', 'pipeline', 'terms'];

// Examples the toolkit and the skill carry beyond the built-in four, so every library has a worked example to imitate:
//   fromExamples: examples/<name>/ folders that are not lessons in the page (no "constant")
//   fromGallery:  <example name>: <gallery slug>, copied from gallery/items/<slug>/ at build time (one source, checked by the gallery tests)
export const TOOLKIT_EXAMPLES = {
  fromExamples: ['flows'],
  lessons: { delivery: 'provider-delivery', migration: 'migration-errors', regions: 'regional-rates', descent: 'descent-step', journey: 'ea-address-change', incident: 'agent-observability' },
  fromCharts: { weekly: 'examples/flows/weekly.chart.json', ...Object.fromEntries(['amounts', 'signin', 'systems', 'plan'].map(n => [n, 'examples/flows/' + n + '.chart.json'])) },
  fromGallery: { regions: 'regional-rates', migration: 'migration-errors', delivery: 'provider-delivery', oauth: 'oauth-sign-in', routes: 'fewest-hops', records: 'ea-record-flow', hires: 'regional-hires' }
};

// Every file in kit/. A unit test fails when kit/ gains a file that is not listed here.
export const KIT_FILES = ['template.html', 'build.mjs', 'verify.mjs', 'check_spec.mjs', 'story3d_kit.js', 'reactflow.css', 'libraries.json', 'compose.mjs', 'composition.mjs', 'scoring.mjs', 'bakeoff.mjs', 'chart.mjs', 'declarative.mjs', 'builders.mjs', 'pictures.mjs', 'look2d.js', 'offline.js', 'textview.js', 'transport.js'];

export const SKILL_NAME = 'lesson-visual-bakeoff';
