# CLAUDE.md

For each milestone, update [ROADMAP.md](ROADMAP.md) and [BACKLOG.md](BACKLOG.md) with the implementation, tests and documentation. Keep unfinished follow-ups unchecked. Verify GitHub merge status before marking a milestone merged. Record the actual changes in [CHANGELOG.md](CHANGELOG.md).

Project context for Claude Code and other agents working in this repository. Keep it short and current; it is read at the start of every session.

## What this is

Visualization Lab: a single-page browser workbench where educators and L&D designers describe a teaching concept, let Claude draft a **spec** (objective, a pure `model(p)`, learner controls, a `check(p)`), then generate the same lesson with two to six different JavaScript libraries (versions A to F) and compare them side by side. A **Get inspired** gallery holds 45 finished lessons. A **toolkit** (`kit/`) builds and verifies standalone lesson pages, and a bake-off skill uses it from agents.

The one idea everything rests on: **one spec, many renderers**. The model owns every number; renderers only draw; the host page owns the controls and the playback clock. Comparing two versions compares libraries, not two AI interpretations.

## Where things are

| Path | Role | Edit? |
| --- | --- | --- |
| `src/vislab.html` | the page, with `/*@…@*/` and `@@…@@` build placeholders | yes |
| `kit/libraries.json` | **single source** for libraries (versions, load order, generator notes), default comparisons and the bake-off skill's default trios | yes |
| `AUTHORING.md` | lesson rules; the `<!-- lab:… -->` blocks become the generator prompts; also the human guide | yes |
| `kit/` | `chart.mjs`, `declarative.mjs`, `builders.mjs` and `pictures.mjs` (bounded inputs: a chart, a flow, a sequence, an architecture diagram, a timeline; and a Pareto chart, a waterfall, shares, key numbers, stacked bars, bars side by side, which are not in the Lab page because of its size budget), `template.html`, `build.mjs`, `verify.mjs`, `check_spec.mjs`, `story3d_kit.js`, `look2d.js` (2D story looks), `reactflow.css`, `offline.js` (libraries inlined into a page), `textview.js` (a lesson's text version, from the model), `transport.js` (play-bar rules: start state, step targets, step chips; shared by the template, the preview frames and the lab's play bars) | yes |
| `examples/<name>/` | the 4 original built-in lessons (`lesson.json`, `model.js`, `check.js`, `a.js`…), and `flows` (toolkit examples plus `weekly.chart.json`, built into the example picker) | yes |
| `gallery/items/<slug>/` + `gallery/gallery.json` | gallery lessons, their order, and the `opener` a first visit shows (inlined by the build) | yes |
| `scripts/` | `build.mjs`, `build_gallery.mjs`, `serve.mjs`, `mirror.mjs`, `libfiles.mjs`, `add_lesson.mjs` (an exported lesson into the gallery), `skill_files.mjs` (the one list of kit files and worked examples the toolkit and the skill carry), `build_skill.mjs` (packs the skill), `release_report.mjs` (what the slow checks measured, as one report), `generation_check.mjs` (goals through the page's own Draft spec and Generate; needs a model key, and a browser test replays an example through it), `fill_check.mjs` (data filled in against drawing code, through the Studio's Claude mode; needs live Claude), `verify_lesson.mjs` (an exported lesson checked like a gallery lesson) | yes |
| `studio/` | the Studio (`npm run studio`): `server.mjs` (local server, token, sandboxed previews), `engine.mjs` (brief to checked versions, both modes; no web code), `claude.mjs` (the only way to a model), `table.mjs` (a pasted table to the kit's input, in the page and on the server) with `numbers.mjs` (decimal commas, units; a number with two readings is asked about, never guessed) and `views.mjs` (which pictures one table supports, in the page and on the server: every number in them comes from the table), `fill.mjs` (Claude gives the data of a diagram, `kit/builders.mjs` draws it), `shot.mjs`, `review.mjs` and `review.html` (the blind scoring page people get, and the report on where they agree with Claude; the key never goes in the page), and the page (`index.html`, `studio.css`, `app.js`). Prompts come from `dist/generator.mjs`, never written here | yes |
| `mcp/`, `bin/vislab.mjs`, `src/home.mjs` | the MCP server (eleven tools; `open_studio` is the only one that is not read-only; `compare.mjs` and `compare.html` are the view-only comparison a chat client can show), the installed command, and where a checkout and an installed copy keep things. The `files` list in `package.json` says what the package carries: never a third-party library file (`test/unit/package.test.mjs`) | yes |
| `docs/contracts.md` | what 1.x may not change: the composition schema, the rubric and the eleven tools' inputs and answers. `test/contracts.mjs` reads its JSON block; a unit test compares it with the code | yes, on purpose only |
| `licenses/` + `THIRD-PARTY-NOTICES.md` | what each shipped library declares (`licenses/notices.json`), its licence texts, and the generated page; `scripts/notices.mjs` refreshes the record from an unpacked package | the record through the script; the page never |
| `test/` | `unit/`, `e2e/`, `gallery/` | yes |
| `docs/ARCHITECTURE.md` | how the pieces fit, with diagrams; names every preview-frame message (a unit test keeps it in step with the harness) | yes |
| `docs/SKILL.lesson-visual-bakeoff.md` | the bake-off skill's text (agent version of the lab); `npm run build:skill` packs it with `kit/`, the examples and the guide into one folder and archive | yes |
| `dist/` | build output, published as the artifact | **never**: regenerate with `npm run build` |
| `.cdn/`, `.work/` | package mirror and scratch | ignored |

Generated and never hand-edited: the prompt text inside the page, the `LIBS`/`RUNTIME`/`PAIRS` constants, the library and comparison tables in `AUTHORING.md` and `README.md`, the trio table in `docs/SKILL.lesson-visual-bakeoff.md`, `THIRD-PARTY-NOTICES.md`, everything in `dist/`.

## Commands

```
npm run build           # dist/ from the sources (fast)
npm run build:gallery   # dist/gallery; only lessons whose inputs changed are rebuilt and verified (all of them: 15-30 min, run it in the background)
npm run build:skill     # dist/skill/lesson-visual-bakeoff/ plus .zip and .skill: the bake-off skill as one self-contained folder
npm test                # build + unit + toolkit + e2e (~10 min)
npm run test:gallery    # every gallery lesson at defaults, min, max, then every version offline; skips lessons that passed with the same inputs (GALLERY_FORCE=1: all; GALLERY_AUDIT=1: with the accessibility audit, as CI runs it)
npm run check:release   # npm test, both gallery sweeps on every lesson with the audit, then scripts/release_report.mjs (about two hours)
npm run studio          # http://localhost:8790: the Studio (Claude mode needs the claude command signed in, or ANTHROPIC_API_KEY)
npm run planner         # the nine planning tools over Streamable HTTP, a pilot; npm run from-plan builds from it (docs/v0.34.md)
npm run gallery         # the shared gallery folder ($VISLAB_GALLERY): says where it is and rebuilds its index (docs/v0.33.md)
npm run review          # blind scoring by people: pack a Studio project or a bake-off file, report on the scores that come back (docs/v0.32.md)
npm pack                # the installable package (builds first); see docs/v0.30.md
npm run serve           # http://localhost:8766/dist/vislab.html
npm run mirror          # pinned packages into .cdn/ (tests never use the network)
npm run add-lesson -- f.lesson.json --category "…"   # publish a lesson exported from the lab to the gallery
```

Chromium: `/opt/pw-browsers/chromium` or `$CHROMIUM_PATH`, else `npx playwright install chromium`.

## The rule for every change

**A feature is not done until the tests and the docs say so.** For each change:

1. **Tests.** Add or extend a test in the layer that would catch a regression: `test/unit/` for sources, specs and the build; `test/e2e/lab.test.mjs` for anything a person clicks; `test/gallery/` is automatic for new lessons. Run `npm test` before committing. A bug fix starts with a failing test.
2. **Docs.** Update what the change touches: `README.md` (user-facing behaviour), `AUTHORING.md` (lesson rules, library notes, contract), `CONTRIBUTING.md` (developer workflow), `CHANGELOG.md` (every user-visible change, under the next version), and this file when the layout or rules change. If a rule the generator must follow changes, change it in `AUTHORING.md`'s marked block, not in the page.
3. **Backlog.** Tick or add items in `BACKLOG.md`.

Do not add a feature without a test, and do not change a prompt rule without updating the guide block it comes from.

The planner and resolver live in `kit/composition.mjs`. Keep CLI, preview and export on this shared resolver. Edit `kit/libraries.json` and regenerate the skill table with `npm run build:skill`. Run `npm run test:lab` and the composite browser test. List every new kit and example filename in the skill setup section.

## Conventions

- The page is a complete HTML document that must look right without the Claude viewer around it, and must keep working with the viewer's base style around it (it hides every `[hidden]` element with `!important`; `iframe.frame[hidden]` is written to win, and a browser test adds the viewer's rule); it has two size budgets (source and built page, `test/unit/build.test.mjs`), and `dist/page-parts.json` says what each inlined part adds.
- Plain modern JavaScript, no framework, no bundler for the page; ES modules for scripts and tests; `node --test` for tests; Playwright for the browser.
- Lesson contract: see `AUTHORING.md` sections 2–6. Renderers never compute, never create inputs, never run their own clock; `seek(t)` is exact and cheap; `destroy()` leaves `root` empty.
- Libraries load from jsDelivr at pinned versions; adding one means `kit/libraries.json` (+ a head), `scripts/mirror.mjs` picks it up, a toolkit test case in `test/unit/toolkit.test.mjs`, a contender row and a notes row in `docs/SKILL.lesson-visual-bakeoff.md` (a unit test checks this), a worked example for it in the skill (`TOOLKIT_EXAMPLES` in `scripts/skill_files.mjs`; a unit test checks this too), its licence recorded with `scripts/notices.mjs` (a unit test fails until the record matches the pinned version), and a row appears in the guide automatically.
- The skill's folder is built, never hand-assembled: its text may only name `kit/` and `examples/` files that `scripts/skill_files.mjs` puts in the folder, and never `gallery/items/…` or a published artifact (`test/unit/skill.test.mjs`). A new file in `kit/` goes in `KIT_FILES` there.
- Every version names its chart form (`form` in `meta.json` and `examples/*/lesson.json`); the names come from the *Chart forms* table in `AUTHORING.md` (`<!-- lab:forms -->`), which also feeds both generator prompts. Add a row before using a new name; a unit test checks.
- The compare step's rubric (`kit/scoring.mjs`, inlined into the page) must match the judge table in `docs/SKILL.lesson-visual-bakeoff.md`; a unit test checks it, so change both together.
- Colours and layout conventions are in the guide's `look` block; white preview background; phone width 420 px must not overflow.
- Everything in the gallery is illustrative data; say so in each lesson's assumptions. No real customer names.
- A spec's `ui` options (`choiceButtons`, `stepChips`, `startPaused`, `hideScrub`) must look the same in the lab's preview and in a downloaded page: the rules live once in `kit/transport.js`, the lab reads the options through `specUi()`, and `test/e2e/lab.test.mjs` has one test per option. A new option goes in all of: `AUTHORING.md` (the `ui` row), `kit/template.html`, `UI_KEYS` in the page, and a test.
- Accessibility is tested: axe-core runs in the e2e tests over every state of the lab and over downloaded pages (`audit()` in `test/helpers.mjs`); a new control must pass it. Scrolling panels get `tabindex="0"`; a lesson's text version comes from its model (`summary`, timed `steps`). Lesson pages have their own audit (`kit/verify.mjs --audit`: axe, the skip link, the text version, Tab stops, reduced motion), run on every gallery version in CI; text on a look's accent colour uses `--on-accent`, never a fixed colour.
- Commit messages: imperative one-liner, then the why. Small, focused commits. Branch for anything larger than a fix.

## CI and hosting

`.github/workflows/test.yml` (test job on every push; gallery job on main and PRs; both remember passed lessons by fingerprint, `scripts/lesson_hash.mjs`, and only check changed ones; a lesson that fails while several browsers share the runner is checked again on its own) and `pages.yml` (deploys `dist/` to GitHub Pages after a green run on main). Keep `with:` blocks in block style, never `{ ... }` with a `${{ }}` inside (unit test). Outside claude.ai the page runs in explore mode (`body.no-claude`): elements marked `data-claude` are hidden.

## Publishing

The artifact is `dist/vislab.html` plus `dist/vendor/`, `dist/gallery/`, `dist/kit/`, `dist/examples/`, `dist/lib/` (the library files, for offline downloads), `dist/README.md`, `dist/AUTHORING.md`, `dist/THIRD-PARTY-NOTICES.md`, `dist/licenses/`, published together (relative paths; the in-app Guide fetches the two .md files from beside the page). Bump `version` in `package.json` and add a `CHANGELOG.md` entry when publishing.

## Known rough spots

Listed per lesson in `gallery/items/<slug>/meta.json` under `caveats`, and project-wide in `BACKLOG.md`.
