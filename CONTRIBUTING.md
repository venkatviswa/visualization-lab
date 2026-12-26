# Working on the Visualization Lab

For each milestone, update [ROADMAP.md](ROADMAP.md) and [BACKLOG.md](BACKLOG.md) with the implementation, tests and documentation. Keep unfinished follow-ups unchecked. Verify GitHub merge status before marking a milestone merged. Record the actual changes in [CHANGELOG.md](CHANGELOG.md).

## Layout

```
src/vislab.html        the page, with build placeholders (/*@LIBS@*/, @@SPEC_RULES@@ …)
src/starters.json      the starter chips in step 1
src/clip.js            Save image or clip: reads a version back as pictures and writes PNG, GIF, MP4 and WebM (loaded when first opened)
kit/                   the toolkit: template.html, build.mjs, verify.mjs, check_spec.mjs, story3d_kit.js, look2d.js, reactflow.css, libraries.json,
                       offline.js (inlines libraries into a page), textview.js (the text version of a lesson),
                       transport.js (play-bar rules shared by the template and the lab's previews)
examples/<name>/       the four built-in lessons: lesson.json + model.js + check.js + a.js, b.js, c.js
gallery/items/<slug>/  the Get inspired lessons: spec.json + meta.json + a.js … f.js (two to six versions)
gallery/gallery.json   gallery order, the cards that point at built-in lessons, and the opener (the lesson a first visit shows, inlined into the page)
vendor/                CodeMirror bundle for the Edit code tab
scripts/               build.mjs, build_gallery.mjs, serve.mjs, mirror.mjs
test/                  unit (sources, specs, build, toolkit), e2e (the lab in Chromium), gallery (every lesson at defaults/min/max)
README.md              user guide (published beside the lab)
AUTHORING.md           lesson authoring guide; its marked blocks are the generator's prompts
docs/ARCHITECTURE.md   how the pieces fit: build, run time, the preview frame protocol, gallery, CI (with diagrams)
dist/                  build output (ignored by git); publish from here
```

## Single sources

| Change | Edit | Then |
| --- | --- | --- |
| A rule the generator follows (spec, model, check, renderer, look, phone) | the matching `<!-- lab:… -->` block in `AUTHORING.md` | `npm run build` |
| A library (version, load order, notes, purpose), a default comparison or the bake-off skill's default trios | `kit/libraries.json` | `npm run build` (also regenerates the doc tables, including the trio table in `docs/SKILL.lesson-visual-bakeoff.md`) |
| The page itself (UI, behaviour, styles) | `src/vislab.html` | `npm run build` |
| A built-in lesson | `examples/<name>/` | `npm run build` |
| What the toolkit and the bake-off skill carry (the kit's files, the worked examples) | `scripts/skill_files.mjs`; a toolkit-only example is an `examples/<name>/` folder without a `constant`, a gallery lesson is named there by its slug | `npm run build` |
| The bake-off skill's text | `docs/SKILL.lesson-visual-bakeoff.md` | `npm run build:skill` writes the folder and the archive to `dist/skill/` |
| A gallery lesson | `gallery/items/<slug>/` (+ `gallery/gallery.json` for a new one) | `npm run build:gallery` |
| A library's licence record (after adding a library or changing its version) | fetch the package and run `node scripts/notices.mjs --from <dir>` (the script's first lines say how); it updates `licenses/` | `npm run build` regenerates `THIRD-PARTY-NOTICES.md` |

Never edit `dist/`, the generated tables, `THIRD-PARTY-NOTICES.md`, or the prompt text inside the page: the next build overwrites them.

### Page size

The built page is the hand-written `src/vislab.html` plus what the build inlines (the kit, the built-in examples, the opener lesson). A unit test holds two budgets, 175,000 characters for the source and 520,000 for the built page, and `dist/page-parts.json` lists what each inlined part adds, so a failure names the part that grew. At 0.27.1 the source is about 153,000 and the page about 448,000; the built-in examples (92,000) and the opener (42,000) are the largest parts. The budgets are tripwires against accidental bloat. Raise one on purpose, in the test, and say why in the commit.

### Composition changes

The [0.19 guide](docs/v0.19.md) covers the resolver, shared views and `--lesson` builds. Run `node --test test/e2e/composite.test.mjs` after building with mirrored assets. Keep the sample renderer in `examples/flows/paired.js` synchronized with its generated lesson in `scripts/build.mjs`.

Edit roles and presets in `kit/libraries.json`. Keep renderer asset pins in the existing library entries. The planner in `kit/composition.mjs` is shared by the CLI and the metadata build. Run `npm run build:skill` after catalog edits and include the generated skill table. Run `npm run test:lab` and add positive and negative cases to `test/unit/composition.test.mjs`. See [the composition guide](docs/v0.18.md).

## Setup

```
npm ci                      # Playwright (tests and gallery thumbnails), pinned by package-lock.json
npx playwright install chromium   # unless a Chromium is at /opt/pw-browsers/chromium or $CHROMIUM_PATH
npm run mirror              # downloads the pinned packages into .cdn/ so tests never touch the network
```

## Everyday commands

```
npm run build               # dist/vislab.html + kit + examples + docs (fast, no browser)
npm run build:gallery       # dist/gallery/data.js + thumbnails; checks only lessons that changed (all versions the first time), in parallel
npm run serve               # http://localhost:8766/dist/vislab.html
npm test                    # build, then unit + toolkit + e2e (about 10 minutes; needs dist/gallery from one build:gallery)
npm run test:gallery        # every gallery lesson at defaults, min and max, then every version built offline; skips lessons that passed with the same inputs
npm run verify-lesson -- f.lesson.json   # a lesson exported from the lab, checked like a gallery lesson (build, verify, audit)
npm run check:generation    # goals through the page's own Draft spec and Generate, with a model key (ANTHROPIC_API_KEY); see below
npm run check:fill          # Claude mode's two ways to draw a diagram, filling in data and writing code, on eight briefs; about 32 calls to live Claude
npm run planner             # the planning tools over HTTP, for this computer; from-plan builds what they plan (docs/v0.34.md)
npm run gallery             # where the shared gallery folder is, and its index written again (docs/v0.33.md)
npm run review -- pack      # a blind scoring page for people; `-- report` counts where they agree with Claude (docs/v0.32.md)
npm run report:release      # .work/release/report.md and .json from what the gallery tests left behind, plus the retrieval benchmark
npm run check:release       # npm test, both gallery sweeps on every lesson with the accessibility audit, then the report (about two hours)
```

Tests run against the local mirror in `.cdn/`, never against jsDelivr. Every library in `kit/libraries.json` is in the mirror, Plotly included; if jsDelivr is blocked where you are, `npm pack` the package and unpack it under `.cdn/<name>@<version>/`. The e2e tests point the fallback server (unpkg) at the mirror too; to play a server that is down they point it at a folder that does not exist, because Playwright's request routing does not see requests from the sandboxed preview frames.

## Accessibility and offline pages

The e2e tests run axe-core (WCAG 2.1 A and AA plus best practices; `audit()` in `test/helpers.mjs`) over the lab in light, dark and phone layouts, with the scores, the Text, How it works and Edit code tabs, the Guide, the empty lab, the library-failure message, Get inspired, and over a downloaded plain page and course page. A new control, panel or tab that fails axe fails the build. The preview frames themselves are not audited: their accessible content is the text version (`kit/textview.js`), built from the model, so a lesson's model must return `summary` and, if it plays in steps, `steps: [{t, title, note}]` (AUTHORING.md, model rules).

Lesson pages have their own audit: `node kit/verify.mjs <shots> <pages> --audit` adds an `audit` object to each page's line. It holds axe-core's findings on the finished picture, whether the first Tab stop is the text version, whether the text version has content, whether every control in the two bars is a Tab stop, and whether the page starts paused and still passes its check under `prefers-reduced-motion`. `audit.ok` is false when a structural item fails or axe reports a serious or critical finding. It does not change `pass`, so a page that was passing still passes. `GALLERY_AUDIT=1 npm run test:gallery` runs it on every version at its defaults and fails a lesson whose version is not ok; CI sets it. A toolkit test runs it on a page with choice buttons and step chips in all seven looks.

`kit/offline.js` turns a page's library tags into inline scripts (and an import map's modules into data: URLs). The toolkit test builds an offline page for every library family and opens it with the network switched off; the e2e test does the same with the lab's **Works offline** downloads, and `test/gallery/offline.test.mjs` (part of `npm run test:gallery`) does it for every version of every gallery lesson, which is what catches a lesson that fetches something of its own. A request for a web font is counted but allowed, because the page falls back to a system font. `scripts/libfiles.mjs` lists the library files; `npm run mirror` fetches them into `.cdn/` and `npm run build` copies them into `dist/lib/`.

## Generation check

`scripts/generation_check.mjs` opens the built page in headless Chromium with a stand-in for the Claude viewer's `sample` capability, so the prompts under test are the ones the page sends (the `AUTHORING.md` blocks, as built). For each goal it runs New lab, Draft spec and Generate for versions A and B, and records each version's status with no repair, because the number wanted is how often a first answer works. `ANTHROPIC_API_KEY=… npm run check:generation` runs the page's eight starter goals (pass a file of goals, one per line, for others; `--limit n`; `--model id`), prints one line per goal and writes `.work/generation/report.json`, which the release report includes. Run it before and after changing a prompt block. `test/e2e/generation.test.mjs` replays the rocket example through the same path, so Draft spec and Generate are tested without a model.

`scripts/fill_check.mjs` asks another question: what does it save when Claude gives a diagram's data and the kit draws it? Each brief in `bench/fill.json` is drafted once and drawn both ways in the Studio's own Claude mode, then checked and scored blind. `npm run check:fill -- --limit 2` tries two briefs first. It writes `.work/fill/report.json`, which the release report picks up, and prints the table for the guide.

## Continuous integration

`.github/workflows/test.yml` runs on every push and pull request. The **test** job builds the gallery and runs `npm test`. The **gallery** job (main and pull requests) runs `npm run test:gallery` with `GALLERY_AUDIT=1`.

Both remember lessons one at a time. `scripts/lesson_hash.mjs` fingerprints a lesson's inputs: its own files (or its example folder), the whole kit, and the script that checks it. `build:gallery` keeps every lesson that passed in `.work/gallery-cache/<slug>.<fingerprint>.json` (+ its thumbnail) and only builds and verifies lessons without an entry; the gallery sweep keeps a record per passed lesson in `.work/gallery-passed/`. CI restores the latest saved set by prefix (`restore-keys`), so after a change to one lesson only that lesson is checked, and saves it again right after the step (`if: always()`), so a test failing later does not throw the work away. A change to the kit changes every fingerprint and checks everything. Lessons that do need checking run in parallel (`--jobs N` or `GALLERY_JOBS`, default the number of CPUs up to 4). `--no-cache` / `GALLERY_FORCE=1` check everything regardless. If a lesson fails while several browsers share the runner (a 3D screenshot can run out of time), CI checks the failed lessons again one browser at a time (`--jobs 1`, `GALLERY_JOBS=1`) before failing the job; a real failure fails both attempts. A failed run lists the failing tests and their errors on the run page itself (`scripts/ci_summary.mjs` writes them to the job summary), and keeps the test log and screenshots as a downloadable artifact for a week (`include-hidden-files`, because `.work/` is a hidden folder). The e2e tests wait for the previews to settle rather than trusting fixed sleeps (`statuses()` in `test/helpers.mjs` polls up to 30 s), and for anything that loads on first use (`openEditor()` waits for CodeMirror), so a slower runner does not fail them: wait for the thing itself, not a fixed pause. `.github/workflows/pages.yml` deploys `dist/` to GitHub Pages after a green test run on main (README, *Hosting it yourself*).

Keep the workflow files' `with:` blocks in block style. A one-line `{ ... }` mapping cannot hold a `${{ }}` expression: the braces end the mapping, the file does not parse, and GitHub starts no jobs at all ("No jobs were run"). A unit test checks this; `npx @action-validator/cli <file>` checks a workflow against the schema before you push.

## Adding a gallery lesson

**From the lab:** build the lesson in the lab on claude.ai, click **Export lesson**, then `npm run add-lesson -- <file>.lesson.json --category "<subject>"`. The script (`scripts/add_lesson.mjs`) refuses a spec that fails `check_spec`, an unknown library, a chart form that is not in the guide's table and a subject that is not in the page's `GAL_CATS`; it writes `gallery/items/<slug>/`, places the slug in `gallery/gallery.json`, verifies every version in Chromium (needs `.cdn/`) and prints the commit and push that publish it. `test/unit/add_lesson.test.mjs` runs it against a scratch copy of the sources; the e2e round trip exports a lesson from the lab and feeds it to the script.

**By hand:**

1. Read `AUTHORING.md`. Write `spec.json`, the renderers and `meta.json` under `gallery/items/<slug>/` (the builder brief in `gallery/BUILDER_BRIEF.md` is the agent-facing version of the same rules).
2. `node kit/check_spec.mjs gallery/items/<slug>/spec.json` must print `"ok": true`.
3. Add the slug to `gallery/gallery.json` in the position you want.
4. `GALLERY_ONLY=<slug> npm run test:gallery`, then look at the screenshots under `.work/gallery-test/shots/`.
5. `npm run build:gallery` to regenerate `dist/gallery/`.

## Publishing

The published artifact is `dist/vislab.html` plus `dist/clip.js`, `dist/vendor/`, `dist/gallery/`, `dist/kit/`, `dist/examples/`, `dist/README.md`, `dist/AUTHORING.md`, `dist/THIRD-PARTY-NOTICES.md` and `dist/licenses/`. Publish all of them together; the page loads `vendor/codemirror.min.js`, `gallery/data.js` and `clip.js` by relative path, each the first time it is needed.

After publishing, read the first lines of the stored page. The artifact service can put the page inside a small outer document with a base style of its own (a font, a body margin and `[hidden]{display:none!important}`); it says so in a warning. The page needs none of it: delete that first `<style>` element from the stored page. The lab's own rules hold either way (a browser test adds the viewer's rule before and after the page's styles), so this is tidiness, not a fix.

## Before you start a change

Read `CLAUDE.md`: it states the rule that every feature lands with its tests and its doc updates, and `BACKLOG.md` is the list of open items.

## Conventions

- Plain modern JavaScript, no build step for the page beyond the placeholder fill; no framework.
- Every lesson follows the contract in `AUTHORING.md`; the tests enforce the parts that can be checked automatically.
- Commit messages: a one-line summary in the imperative, then why if it is not obvious.
