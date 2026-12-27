# Backlog

Use [the release roadmap](ROADMAP.md) for release order, dependencies and acceptance criteria. Keep individual product tasks here. Tick an item in the commit that finishes it, with its test and documentation update (see CLAUDE.md).

## Milestone checklist

Check a box when the implementation and its tests are in the branch. Use the [release tracker](ROADMAP.md#release-tracker) for merge status and acceptance criteria.

- [x] 0.16 · Offline recommendations
- [x] 0.17 · Local MCP, optional embeddings and hybrid retrieval
- [x] 0.18 · Composition schema and presets
- [x] 0.19 · Dependency resolution, browser preview and offline export
- [x] 0.20 · Four bake-off modes, eligibility and shared scores
- [x] 0.21 · Four planning tools and eight additional intents
- [x] 0.22 · Vega-Lite, bounded chart input and three-way comparison
- [x] 0.23 · ELK.js ports, Mermaid states and Cytoscape dependencies
- [x] 0.24 · ECharts drill-down and linked analytical views
- [x] Publish a [library selection guide](LIBRARIES.md) in the README and Lab Guide.
- [x] 0.25 · Offline geography and ranked regional comparisons
- [x] 0.26 · KaTeX and optional illustrated styling
- [x] 0.27 · Remaining gallery forms, library coverage and packaged examples
  - [ ] A second D3 Sankey gallery lesson: *where the tokens go* on the context-window lesson (sources: system prompt, user turns, tool results, replies; fates: still verbatim, folded into the summary, gone). Left out of 0.27.
- [x] 0.28 · Verification and evaluation a machine can measure: gallery, offline archive, accessibility, generation checks, retrieval benchmark
  - [ ] Run the generation check with a model key and record the first figures (`ANTHROPIC_API_KEY=… npm run check:generation`).
  - [ ] Run semantic and hybrid retrieval with a local embedding model (`node scripts/release_report.mjs --ollama`).
- [x] 0.29 · Visualization Studio, run from a checkout
  - [ ] Run Claude mode with a live sign-in on several briefs and record how often first answers pass.
- [x] 0.30 · Installable local package: the MCP server and the Studio, with a tool that opens the Studio
  - [ ] Owner's decision on passing on GSAP, p5 and ELK, then npm publication (`"private": true` blocks it until then).
- [x] 0.31 · Direct builders: flow, sequence, architecture and timeline from a table or CSV, with no model
  - [ ] Run `npm run check:fill` with live Claude (about 32 calls) and put its table in the [guide](docs/v0.31.md#what-it-saves).
  - [ ] Open the comparison in a chat client that renders MCP Apps and look at it.
- [ ] 0.32 · Studio round two: user test with three people, real-reviewer judging, the Hybrid default decided
  - [x] Blind scoring page, agreement report, facilitator script and findings log ([guide](docs/v0.32.md)).
  - [ ] Three people run the Studio on goals of their own ([script](docs/user-test.md)).
  - [ ] Two or more people score the versions Claude scored; put the report in the guide.
  - [ ] Decide the Hybrid default from at least three reviewed comparisons.
- [x] 0.33 · Outputs and hand-offs: slides export, course embed, save to a shared gallery ([guide](docs/v0.33.md))
  - [ ] Open a saved slide in PowerPoint, Keynote and Google Slides and look at it.
  - [ ] Run the masterclass skill on a course bundle from the Studio.
- [x] 0.34 · Remote planning pilot with local rendering ([guide](docs/v0.34.md))
  - [ ] Owner's decision on hosting it: where, who may call and how they sign in ([what is open](docs/v0.34.md#before-anyone-hosts-it)).
- [ ] 0.35 · 1.0 candidate: library major upgrades, frozen contracts, screen-reader walkthrough, documentation
- [ ] 0.36 · Lessons that travel: three new gallery lessons, links that open one lesson, image and clip export
  - [ ] **MCP tool calling** (first, with the most care): who asks, who answers, what the model sees. Done when the sequence, the story and the who-has-seen-what table pass at every mix of controls and the check fails on a leak from server to model.
  - [ ] **Medallion layers**: what bronze, silver and gold each add to one customer's records. Done when gold matches a total worked out by hand and every raw row is accounted for in silver.
  - [ ] **Evals**: a suite catching a regression that the average hides. Done when the ship or block decision follows from the counted cases at every mix of controls.
  - [ ] **Deep links** (product task 4 below).
  - [ ] **Image and clip export** (product task 5 below).
  - [ ] Someone who teaches MCP looks at the lesson and says what a newcomer would misread.
  - [x] **0.36.1, numbers read as written**: a decimal comma is asked about, mixed units are refused, and a column that is not drawn is named ([guide](docs/v0.36.1.md)).
- [x] 0.37 · Direct mode from your own table: several real pictures of the same numbers, and a choice of the columns ([guide](docs/v0.37.md))
  - [x] **0.37.1, totals that are always checked**: each column against its own total, exactly and before scaling, no gap rounded away, and averages named simple averages ([guide](docs/v0.37.1.md)).
- [ ] 0.38 · Independent check from the pasted table to the finished picture, for every version
  - [ ] Keep the table as pasted, apart from the choices made about it.
  - [ ] Check reading, grouping, arithmetic, the values shown, and that all versions agree.
  - [ ] A small report for each measure: source rows, sums, unexplained difference, and Verified, Warning or Failed.
- [ ] 0.39 · Easier installation, Windows included
  - [ ] One `npx` command that opens the Studio (needs the owner's decision on npm, see 0.30).
  - [ ] A guided setup for the MCP server.
  - [ ] Direct mode complete without Claude Code installed.
- [ ] 0.40 · Larger tables, prepared on your computer
  - [ ] More input rows, then filter, group and calculated columns. The picture still takes 2 to 32 rows.
  - [ ] Weighted average, and a ratio worked out from two sums.
- [ ] 0.41 · Why each picture is recommended, and why the others are not

Where the open tasks below land: *Automated generation check* (9) and *Verify lab-built lessons* (10) in 0.28; *Bring your own data* (14) in 0.31; *User test of the generation flow* (8) in 0.32; *Save to gallery from the page* and the Google Slides export in 0.33; *Generation on your own host* after 1.0 (0.34 plans on another computer and generates on yours); *Major-version upgrades* and *Accessibility, next* in 0.35; *Deep links* (4) and *Image and video export* (5) in 0.36. Gallery lessons are a standing track of two or three a release (see *Gallery balance*).

Waiting for people: the 0.32 user test, the 0.35 walkthrough with a screen-reader user, and opening by hand the files that 0.36 saves (image, clip and link). None of them has been done.

Not scheduled, from the outside reviews of 0.36 and 0.37:

- Course authoring from several lessons, quizzes built from a lesson, and an instructor view.
- Distribution inside a company.
- Desktop installers for Mac and Windows, if people ask for them after 0.39.
- An optional color theme by meaning (loaded, removed, in review, failed). Color never carries the meaning alone.
- A tighter layout for key numbers.
- A small, versioned file format, so that a result from another tool can be opened here.

Also not scheduled: lesson ideas for a subject, and the MCP lesson's assumptions shown beside the animation (this host asks before every call; the token counts are illustrative). They are only in the assumptions today.

## Visualization Studio

Scheduled for 0.29, run from a Node.js checkout; 0.30 packages it with the MCP server. Reuse the same planning, build, verification and scoring logic.

Decided (December 20, 2026): the mockups are reworked around the prototype and agreed before any build; Claude is the only model for now; the Studio offers two modes, **Claude** and **Direct** (the MCP tools with no model).

Decided (December 21, 2026): 0.30 includes an MCP tool that opens the Studio.

Decided (December 21, 2026): the reworked mockups are agreed and get tweaked in use. Built as drawn: no separate plan step, Direct as it stands today, no slide export. The Studio uses the Claude Code sign-in on the machine first, then an API key.

- [x] Rework the mockups around the prototype: four steps (Describe, Compare, Inspect, Refine and export), each shown in Claude mode and in Direct mode.
- [x] Agree the mockups.
- [x] Two modes, chosen up front: Claude drafts the spec and writes the versions; Direct plans with the MCP tools and builds only what needs no model (verified gallery matches, declarative charts from the user's data), and says what it cannot do.

- [x] Launch a local browser UI from a Node.js checkout (0.29).
- [x] Launch it from the packaged server (0.30).
- [x] Open it from the MCP server: one tool that starts the local Studio and returns its address, which works in every client, Claude Code included (0.30, agreed December 21, 2026).
- [x] Show the comparison inside the chat as an MCP App (`ui://` resource) in clients that render them (0.31, agreed December 23, 2026). View only at first: the versions side by side, with no refining or saving from the chat. Use the official `@modelcontextprotocol/ext-apps` package, 1.7.x while the server is on MCP SDK 1.x (2.x needs SDK 2). `open_studio` stays the route in clients that do not render MCP Apps.
- [ ] Let the host's model write the versions from that in-chat view (proposed, after the view-only comparison).
- [x] Capture the goal, audience, constraints, optional data and desired output.
- [x] Show comparable previews in a grid with evidence, reviewer identity, criterion scores and reasons.
- [x] Let the user refine a candidate, choose a winner and save interactive HTML or a static image.
- [x] Export to Google Slides with an image and a link to the interactive version: a PowerPoint file that Google Slides imports (0.33). Google Slides keeps web links only, so the page needs an address first.
- [x] Direct builders (0.31): a flow from sources, targets and amounts; a sequence from actors and messages; an architecture diagram from nodes and edges; a timeline from tasks and dates. Each takes a pasted table or a CSV file, validates it like `chartLesson` does, and is verified like any lesson.
- [x] Let Claude mode fill the same specifications in place of drawing code (0.31).
- [ ] Measure its cost and pass rate against written renderers: `npm run check:fill` is ready and needs live Claude (0.31).

## Product tasks by theme

The numbers below preserve existing task references. Work on publishing, generation quality and authoring can proceed alongside the roadmap.

**Getting a visual out of the lab**

1. [x] **Bake-off skill kit sync** (0.15.0): the skill is now packed from this repository (`npm run build:skill`: the skill text, `kit/`, the examples and the guide as one folder and one archive), so there is no second kit to keep in step. The skill's extra examples are in the build: `flows` as a toolkit-only example, `oauth` and `routes` copied from their gallery lessons, plus `records` and `hires` so Plotly and D3 have one too. The skill gained a quick mode (one visual, no rivals, no judge).
   - [ ] **Puzzle-story format** (`puzzle`: a jigsaw that assembles piece by piece, for parts that only work together): it exists only in the masterclass plugin's copy of the skill (`kit/puzzle_kit.js`, `kit/add_puzzle.mjs`, `examples/agent.spec.json`, `examples/agent_puzzle.js`, a `puzzle` library and a *Parts of a whole* trio). Bring those files into `kit/`, `examples/` and `kit/libraries.json`, with the skill's notes row and a toolkit test, so the packed skill has it. Until then the plugin's copy and this one differ: the plugin's has puzzle and calls the Sankey library `sankey`; this one has the 0.15.0 kit and calls it `d3sankey`.
   - [ ] **The skill archive on the hosted copy** (small): have the Pages workflow run `npm run build:skill` and link `skill/lesson-visual-bakeoff.zip` from the README and the in-app Guide, so the skill can be downloaded without cloning.
   - [ ] **Republish the artifact's `examples/`** with the next publish: it still carries `flows_sankey.js` (now `flows_d3sankey.js`) and lacks `records` and `hires`.
2. [x] **The hosted copy leaned on the Claude viewer's wrapper** (0.27.1): the page is now a complete document (doctype, `lang`, viewport, its own body margin) with one rule that keeps anything marked `hidden` from being displayed, preview frames excepted. A browser test reads the computed display with a lesson open, after New lab and in Get inspired, and checks standards mode; a unit test holds the document's shape.
3. [ ] **Gallery as one file per lesson** (medium): `gallery/data.js` is a single 1.2 MB file, so adding two lessons means republishing all 39, and every publish of it has to be read in full first. Write a small index plus one file per lesson, loaded when a card is opened or the gallery is searched; a republish then sends only the lessons that changed. The published artifact carries the 0.14.0 file with all 39 lessons (republished whole on 2026-12-12). Its `lib/` folder still lacks the newer library bundles (9 MB of minified code, the same read-before-publish cost), so **Works offline** there falls back to "needs internet" for three.js, Chart.js, React Flow, Cytoscape, Mermaid and the story libraries; it works for p5, D3, Sankey, Plotly and the word cloud. With one file per lesson, the opener (42 KB of the built page) could also load on a first visit instead of being inlined, which is the cheapest way to make room in the page: see the size budgets in `CONTRIBUTING.md`.
4. [x] **Deep links** (0.36, small): a URL that opens one gallery lesson, and optionally one version of it full screen; a **Copy link** button per gallery card and per version. Inside Claude only a plain `#name` reaches the page (no query string, no `#key=value`), so the link is a hash of letters, digits and hyphens: `#ea-identity-resolution`, `#ea-identity-resolution-b`. The hosted copy takes the same hash, plus a query string for the look and control values (`?look=studio&matchRule=2`). Today no URL opens anything but the last lesson, so a slide, an article or a README cannot point at the view it is talking about. Test: a lesson, a lesson and version, an unknown name, `hashchange`, and the replace guard when the browser holds the designer's own work.
5. [x] **Image and video export from a version** (0.36, medium): **Save image** (PNG of the current frame, and the key frames `t35`, `t70`, `t100` that `kit/verify.mjs` already takes from the command line) and **Save clip** (GIF or WebM of one play-through, made by stepping the host's clock frame by frame so it is exact, not a screen recording). Inside Claude a page cannot start a download itself, so both save through the `downloads` capability the lesson export already uses. For decks, and for articles on platforms that take an image but not an embedded page. Decide first how frames are captured from a sandboxed preview (SVG serialisation and canvas `toDataURL` posted to the host cover most libraries; HTML overlays need another route) and say which libraries are covered. *Decided in 0.36:* the version runs once more in a frame of its own; pages that are only canvases are copied, every other page is redrawn from its own markup and styles through an SVG `foreignObject`, which covers HTML overlays too. `src/clip.js` writes the GIF, WebM and MP4 files, with no new library. The [0.36 guide](docs/v0.36.md) lists what is covered.
6. [ ] **A "My lessons" shelf** (medium): more than one lesson kept in the browser (IndexedDB), listed with title, date and thumbnail, with rename, duplicate and delete. Today the browser holds one lesson and drafting a new one replaces it. The step before *Save to gallery from the page*.
7. [ ] **Hover previews** on gallery cards (below).

**Trusting what the lab generates**

8. [ ] **User test of the generation flow** (below).
9. [x] **Automated generation check** (0.28): `scripts/generation_check.mjs` runs goals (the starters, or a file of them) through the page's own Draft spec and Generate in headless Chromium and reports the first-answer pass rate per library and the failures by kind; a browser test replays an example through it. It needs an API key outside claude.ai, so the first live run is an open item under 0.28 in the checklist above. Still to add to its goal list: the gallery prompts and the user test's failures.
10. [x] **Verify lab-built lessons** in headless Chromium (0.28): `npm run verify-lesson -- your.lesson.json` builds each version of an exported lesson and checks it like a gallery lesson, with the accessibility audit. Documented in the README as the step before publishing.
11. [ ] **Let Claude see the picture** (medium): send a screenshot of each preview with *Ask which teaches better*, the rubric's first pass and "what might learners misread?"; today Claude judges from the code, errors and check results only, and the README says so. First check that the viewer's `sample` capability accepts an image; if it does not, this waits.

**Authoring depth**

12. [ ] **Narration and speaker notes per step** (medium): an optional `notes` line per step in the model, shown under the visual in a presenter view and in the Text tab, and read aloud on request (`speechSynthesis`, off by default). Steps are already timed and named, so nothing else has to change in a renderer.
13. [ ] **A learner question, and completion tracking** (medium): one answerable question in Export for course (predict, choose, reveal, with the model's check as the answer key), and an optional SCORM or xAPI wrapper that reports it. The README says tracking is not built in; an L&D team will ask for it first.
14. [ ] **Bring your own data** (medium): paste a table or drop a CSV into a data story; the model reads it in place of its illustrative numbers, and the check runs against it. Stays in the browser; the *Don't paste confidential material* note applies as soon as Claude is asked about it.
15. [ ] **Save to gallery from the page**, **Writeup split into four parts**, **Accessibility, next**, **Generation on your own host** (below), in that order.

Track library and gallery work against the milestones below. The roadmap also covers composition, scoring, MCP tools and distribution.

## Libraries

- [x] **Vega-Lite (0.22)**. Validate JSON specs and compare the same lesson across Chart.js, Vega-Lite and D3. Revisit Observable Plot only for a distinct statistical authoring need.
- [x] **ELK.js (0.23)**. Add automatic layout to React Flow and extend Mermaid and Cytoscape examples.
- [x] **ECharts (0.24)**. Test a drill-down hierarchy and linked analytical views against D3 and Vega-Lite.
- [x] **KaTeX and optional Rough.js (0.26)**. The [gradient descent lesson](docs/v0.26.md) synchronizes the equation with both controls and compares straight and sketched arrows.
- [x] **Third-party notices** (0.27.1): `THIRD-PARTY-NOTICES.md` and the licence texts under `licenses/` ship beside the library files and in the skill folder; a unit test fails when a library is added or its version changes until its licence is recorded again.
- [ ] **Decide how GSAP is passed on**. GSAP is free of charge but not open source, and its licence speaks of use on sites and apps, not of handing its file on inside another product. Today `gsap.min.js` is in `dist/lib/` and inside every **Works offline** story page. Read the terms ([GSAP Standard License](https://gsap.com/standard-license)) and choose: keep it, load it from the CDN only, or ask GSAP. p5 (LGPL-2.1) and ELK (EPL-2.0) are worth the same look before a commercial hand-off. Needs the owner's call, not a code change.
- [ ] **Major-version upgrades**, one library at a time, each with its generator notes in `kit/libraries.json` re-read against the new API and a full gallery run. p5 2.4.0 and Plotly 4.4.0 are in (0.35) and wait for the full gallery run on GitHub.
- [ ] **Held major versions** (0.35, [why](docs/v0.35.md#why-three-are-held)), as of 2026-12-26: Mermaid 13.0 (clearing the svg's inline style now removes its colors, which every saved Mermaid lesson does; ours no longer do), d3-cloud 2.0 (an ES module with a class in place of `d3.layout.cloud`) and React Flow 13.1 with React 19.3 (no browser build of either). Take one only with a way for saved lessons to keep the version they were written for.

## Gallery balance

45 lessons. Enterprise architecture 11, ML and LLM 10, Enterprise process 6, Physics 5, Data stories 6, Vocabulary 3, Math 3, Using the lab 1. The lab's stated subjects are vocabulary, enterprise process, data stories and ML and LLM, with very little math.

- [ ] **Vocabulary first** (3 lessons, the thinnest of the four stated subjects, and the kind built most often): three more, each in a different form. Candidates: terms that get confused, side by side (PII and PHI, authentication and authorization, a model and an agent); the words of one method in the order a newcomer meets them (a term timeline); an acronym decoder for one domain.
- [ ] **Topics with no lesson yet**, one lesson each of two or three versions (medallion layers, MCP tool calling and evals were added in 0.36): multi-agent hand-offs; embeddings (why near means similar); token cost (where the money goes in one request); intent → spec → plan → tasks (the spec-driven delivery flow). The delivery flow also serves as a course visual.
- [ ] **Physics is paused** at 5 lessons: the four open items under *Physics* below wait until the two items above are done.

## Next up (small, high value)

- [x] **Guide button** in the header that opens README.md / AUTHORING.md in the app; a "?" next to Draft spec with the spec rules.
- [x] **Draft-spec guard** (and New lab): a second click is needed when the lesson holds the designer's own work.
- [x] **Export / import a lesson as JSON** (spec + versions + chat), so lessons move between browsers and people without a backend.
- [x] **2D themes for story versions**: the Look now re-colours 2D stories too (`kit/look2d.js`).
- [x] **"Export for course" button**: one standalone HTML with the chosen version, the learner prompts and the check, ready to embed in an LMS page.
- [x] **D3 in the bake-off skill's instructions**: D3 and the word cloud are contenders with library notes; the skill's kit refreshed (looks, `--course`).
- [x] **A version came back from the Code tab as "Preview looks empty" inside Claude** (0.27.2): the viewer's `[hidden]{display:none!important}` beat `.frame[hidden]`, so the hidden preview frame lost its size. The rule is now `iframe.frame[hidden]` with `!important`, and a browser test adds the viewer's rule before and after the page's styles. The published copy no longer carries the viewer's base style.
- [x] **README Libraries table** (0.27.2): Vega-Lite and Apache ECharts added; a unit test counts a row for every library in `kit/libraries.json`.
- [x] **A CSS typo in *Is the agent healthy?***, version A (0.27.1): `border-chTop` is `border-top` again, so the footer has its top border. A unit test now reads every `border-…` name in the lessons and the kit.

## Then

- [x] **Spec `ui` options in the lab's preview** (`choiceButtons`, `stepChips`, `startPaused`, `hideScrub`): the lab's controls, both play bars and the preview frames honour them, so a lesson like *Fewest hops* looks the same in the lab as in its download. The play-bar rules live once in `kit/transport.js`, shared by the template and the harness, with an e2e test per option.
- [ ] **User test of the generation flow** (for the Studio: [docs/user-test.md](docs/user-test.md), 0.32; for the Lab page: the doc *Visualization Lab: user test of the generation flow*): three people run Draft spec and Generate on new goals; collect where the spec or code came back wrong; tighten the prompts (edit the `AUTHORING.md` blocks). Everything in the gallery was built through the toolkit, so the in-lab prompts have only been exercised on the examples.
- [x] **Publish a lab lesson to the gallery**: Export lesson, then `npm run add-lesson` and a push; CI and the pages workflow do the rest. The lesson chip says when a lesson is only imported.
- [ ] **Save to gallery from the page** (a shared team store, no git), so a team gallery grows without a repository step. Done from the Studio in 0.33, into a folder the team syncs. The Lab page still cannot: a page in a browser has nowhere to write.
- [x] **Toolkit review fixes**: examples pass `check_spec`; verify gates for phone overflow, embed clipping and slider extremes, exit code, status text; one embed rule everywhere; lock file for CI.
- [x] **More than three versions** per lesson: six, A to F, with rows D to F added on request.
- [x] **Scoring rubric in the compare step** (teach, faithful, clarity, interaction, visual, robustness: the bake-off skill's rubric), Claude fills a first pass, the designer adjusts.
- [x] **Laptop layout pass**: every version screenshotted full width and in the 700×560 preview pane; identity-resolution labels, PHI grid headers, data platform band label and flashcard stepper fixed; preview panes 540 px on tall screens. Accepted: wide stories scale to about 0.7 in the pane (full screen exists); React Flow diagrams are small there.
- [x] **Phone layout pass**: every version screenshotted inside the phone embed; compact layouts for the squeezed stories, a narrow mode for the pipeline scene, overlaps and clipping fixed; the kit's bars tighter on narrow screens and the embed minimum raised to 680 px. Still rough: label overlaps in the two three.js versions (git branches, RAG) at phone width.
- [x] **Verify lab-built lessons** in headless Chromium the way gallery lessons are (0.28: `npm run verify-lesson`, documented as the step before publishing; not yet reachable from Ask Claude).
- [x] **Architecture note**: `docs/ARCHITECTURE.md`, with diagrams of the build, the page at run time, the preview frame protocol and a lesson's life; a unit test keeps its message list in step with the harness.
- [ ] **Hover previews** on gallery cards (short animation instead of a still).
- [ ] **Writeup split into four parts** (foundations; 2D toolbox; 3D toolbox; decision matrix and shipping), reusing the same three examples throughout.

## Hosting

- [x] **GitHub Pages**: `.github/workflows/pages.yml` builds `dist/` after a green test run on main (reusing the cached gallery) and deploys it with `actions/deploy-pages`. The page runs in explore mode there: the chat and Claude-only buttons are hidden.
- [x] **CI that fits**: cached verified gallery, gallery sweep only when its inputs change, timeouts that fit, screenshots kept on failure, workflow files guarded by a unit test.
- [x] **Faster CI**: lessons remembered one by one by a fingerprint of their inputs, so only changed lessons are built and checked, in parallel; the remembered set is saved before the tests run.
- [x] **Sturdier screenshots in `kit/verify.mjs`**: 90 s per screenshot and one retry per shot, so a heavy 3D page under load does not time out. Shipped with the `kit/transport.js` change (any edit to `kit/` re-checks every lesson, ~1 hour on CI).
- [x] **Offline download**: **Works offline** on Download HTML and Export for course inlines the libraries (`kit/offline.js`, also `kit/build.mjs --offline`); a hosted copy ships the library files in `lib/` and its previews load them first.
- [x] **Accessibility pass**: a Text tab per version and a text version in every downloaded page, built from the model (`kit/textview.js`); the current step announced while playing or stepping; labelled previews and figures; arrow-key tabs; a skip link; axe-core in the e2e tests over every state of the lab and over downloaded pages.
- [ ] **Accessibility, next**: a screen-reader walkthrough with a real user (NVDA or VoiceOver). The [script and findings log](docs/screen-reader-walkthrough.md) are ready.
- [x] **Text versions that read as words** (0.35): a model returns `textNames` where its own names are short (projectile's "Vx" is "Horizontal speed, m/s"), and a unit test keeps bare symbols out of every lesson's text.
- [x] **Pipeline example wording**: "Salesforce metadata", the "production org" and a "dev-sandbox" org replace the placeholder names; a unit test keeps placeholders out of the lessons.
- [x] **Plain-language library failures**: jsDelivr then unpkg, "Couldn't load …" with Retry, no Fix errors for a missing library.
- [ ] **Generation on your own host**: a `sample` adapter in the page that, when `window.claude` is absent, calls a small serverless function (Vercel, Netlify or Cloudflare Workers) holding the API key and a per-session limit; never put a key in the page. README note on the two deployments.

## Physics

Paused: see *Gallery balance*. Lessons for the physics audience the four built-in examples started. Each has a textbook check, a control that changes the outcome qualitatively, and a picture-versus-plot comparison.

- [x] **Pendulum and resonance**: a pivot shaken at a chosen frequency; p5 swing, Chart.js response curve; check against the closed-form amplitude and the peak at √(1 − 2ζ²).
- [x] **Orbits and escape (Newton's cannon)**: launch speed, angle and planet mass; p5 top view with the closed-form ellipse as a guide, Plotly 3D globe; check energy conservation, periapsis and apoapsis against the closed form, Kepler's period.
- [x] **Collisions**: mass ratio, elasticity and speed; p5 carts with momentum and energy bars, Chart.js velocity-time and totals; check momentum exact, energy loss ½ μ (1 − e²) Δv².
- [ ] **Waves and interference**: two sources, slit spacing and wavelength; a heatmap of the field and a cross-section; check the fringe spacing λL/d. Reuses the heatmap form; the picture of signals adding in a noisy channel.
- [ ] **Heat diffusion**: a bar with a hot end cooling; ridge plot or heatmap over time; check energy conservation and the diffusion length √(αt). The metaphor for cache warm-up and load spreading.
- [ ] **Buoyancy and density**: a block in a fluid with both densities as controls; floats, sinks or hovers; check Archimedes exactly. A one-minute class opener.
- [ ] **Random walk and diffusion**: many particles stepping at random, the spread growing as √n; connects to gradient descent and Monte Carlo in the ML lessons; check the variance growth.

## Chart forms to cover

A pass over the common chart families against the lab's audiences (enterprise process, architecture, data flow, LLM and agents). Each item is one gallery lesson of two or three versions; the form each version takes goes in its `form` field so it shows on the card and in the filter. Forms already in the gallery: timeline, Gantt timeline, flow story, force-directed graph, heatmap, scatter with regression, matrix grid, word cloud, bar and column, probability bars, step-by-step story.

- [x] **Kit: Sankey for D3**. Add `d3-sankey` to `kit/libraries.json` (D3 core has chord, arc, hierarchy and Voronoi layouts but not Sankey); Plotly draws Sankey natively, so a Sankey lesson can compare the two.
- [x] **Where the records go** (Sankey / alluvial, enterprise architecture). Record volumes from five sources through ingest, consent, de-duplication and activation; the flow width is the count, the drop-offs are labelled. Controls: consent rate, duplicate rate, filter on/off. Check: flows out of every node equal flows in minus the labelled drop. Versions: Plotly Sankey, D3 Sankey, a story that counts records through the same stages. A second use of the same form: where the tokens go in a context window (system prompt, history, retrieved chunks, answer).
- [x] **One claim, four desks** (swimlane timetable, enterprise process). A claim moving across lanes for member, intake, adjudication, payment and appeals, with hand-offs and waiting time drawn as gaps; the standard business-process picture. Controls: auto-adjudication rate, reviewer capacity, appeal on/off. Check: elapsed time equals the sum of the step durations and the waits. Versions: React Flow swimlanes, a Gantt timeline per lane (Chart.js), a story.
- [x] **Is the agent healthy?** (control chart, time-series anomaly, latency distributions; observability for AI). Latency and error rate of an agent over a day with control limits, a drift after a model or prompt change, and the latency distribution as p50 against p99 (ridge, violin or box). Controls: traffic, the change time, the alert threshold. Check: the first breach is reported at the first point outside the limits. Versions: Chart.js control chart, Plotly violin and box, D3 ridge plot.
- [x] **Before and after** (slope chart, dot plot with ranges, cohort chart; for leaders publicising a new way of working). The same teams measured before and after adopting a method: a slope chart of each team's metric, a dot-and-range plot with uncertainty (this absorbs the poll-chart item below), and a cohort chart of adoption by start month. Controls: effect size, sample size, number of teams. Check: the slope sign matches the effect sign and the range width shrinks with sample size. Versions: D3, Chart.js, plain SVG.
- [x] **The data model comes alive** (ER diagram, org chart; architecture). Objects of a health or financial data model appear and link as a process touches them (member, policy, claim, provider, case), then the same picture as an org chart of data owners. Controls: process (enrolment, claim, appeal), show ownership on/off. Check: every object in the process's path is on screen when the process ends. Versions: React Flow, D3 dendrogram, a story.
- [x] **Who talks to whom** (chord and arc diagrams; architecture). The integration dependencies of the spaghetti-hub lesson as a chord diagram and an arc diagram, before and after the hub, so a third renderer can be added to that lesson rather than a new one. Check: the chord count equals the integration count.
- [x] **Where the minutes go, again** (waterfall). A waterfall version of the CI timeline and of the context-window budget, as a renderer added to those two lessons. Check: the bars sum to the total.
- [x] **Which option?** (radar, parallel coordinates, bullet graph). Architecture options scored on cost, latency, compliance and effort as a radar and as parallel coordinates; KPIs against targets as bullet graphs beside the gauges executives ask for, from one spec, so the lesson teaches why the bullet is the better picture. The bake-off rubric could render the same way.
- [x] **Smaller forms for existing lessons (0.27)**: a treemap and icicle of an agent trace (agent loop), a Voronoi of nearest-neighbour retrieval (RAG), a Venn or Euler view of identity resolution, a cumulative-flow stacked area of the ticket backlog, a fishbone for an incident review, a journey map of Maria's day (address change).
- [x] **Geospatial (0.25)**. Compare a bundled D3 map and a ranked table. The [Leaflet trial](docs/v0.25.md) favored keeping all six states visible.
- [ ] Revisit Leaflet when a lesson needs county detail or switchable layers.
- [x] **Poll charts**: a dot-and-range lesson in the newspaper style (estimate dot, margin-of-error bar, sample size as a control). Folded into *Before and after* above.

## Done

- [x] 0.19 dependency resolution, shared view lifecycle, preview, HTML, course and offline builds, and contender-specific output names.
- [x] 0.18 composition schema, capability catalog, preset normalization and planning CLI.

- [x] Identity-resolution lesson as a second architecture story (shipped with the four enterprise architecture stories).
- [x] Gallery split out of the page; loads on demand.
- [x] Lesson authoring guide; its blocks feed the generator prompts.
- [x] Library registry (`kit/libraries.json`) drives the page, the toolkit and the docs; default comparisons included.
- [x] Git repository, build, test suite, CI, contributing guide, changelog.
- [x] Lesson registry (`gallery/gallery.json` + per-item `meta.json` caveats).
