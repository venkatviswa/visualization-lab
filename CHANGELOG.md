# Changelog

## 0.37.1 — a total that does not add up is always told (in progress)

- **Every column is held against its own total.** Orders could add up while Revenue was 150 short, and nothing said so. **Shared data** and the picture now name each column that misses its total, and both sums, whichever column comes first.
- **A gap is never rounded away.** One record missing from two billion was reported as a table that adds up. Tables are now compared as written, before they are scaled to millions, and added up exactly. Notes, waterfall, Sankey, key numbers and the text version show the difference, and shares and the Pareto chart are left out. A pasted flow says where a step passes on less than it receives.
- **No false alarm on decimals.** 0.1 and 0.2 add up to 0.3.
- **Small shares** read *under 0.1%*, not 0%, and one that is almost everything *over 99.9%*, not 100%.
- **Simple average.** An average is called that wherever you read it, because every row counts the same.
- A number with more than 15 digits is refused with its row named, because it cannot be kept exactly.
- The stacked example uses fulfilled, cancelled and pending orders, which cannot overlap. See the [0.37.1 guide](docs/v0.37.1.md).

## 0.37.0 — several pictures of your own table (in progress)

- **Direct mode draws your table several ways.** One table of names and numbers gives a waterfall, shares of the total, a Pareto chart, key numbers, a flow from the total to the rows, and bars or a line. Two or more columns give bars side by side and stacked bars. A flow, sequence, architecture diagram or timeline also gets charts counted from its rows. Every version is **Built from your table**.
- **A form is offered only when the table supports it.** Rates get no total, a table that does not add up gets no shares, and the Studio says how many pictures the table gives and why others are missing. **Shared data** lists them before you build.
- **Verified examples no longer fill the gaps by themselves.** Tick a box to have them. Without a table they appear as before.
- **Columns.** Choose the names, the numbers and up to three more columns. Rows with the same name are added up or averaged, on your word. A total row in the table is taken as the total: the pictures show whether the rows reach it, and what is not accounted for.
- **Flow names on two lines** no longer touch the next name on a narrow screen.
- Claude mode gets the chosen columns and the table's own total too. See the [0.37 guide](docs/v0.37.md).

## 0.36.1 — numbers are read as you wrote them (in progress)

- **A number is never guessed.** "1,5" was read as 15. The Studio now asks when a number such as 1,5 or 1.234 can be read in two ways, and **Number format** holds your choice. Decimal commas, semicolon CSVs and Indian grouping are read as written.
- **One unit in a column.** A table that mixes 20% with 3, or dollars with euros, is refused with both rows named. The picture names the unit.
- **Columns that are not drawn are named**, in **Shared data** and above the versions.
- Both modes and the amounts of a flow are covered. See the [0.36.1 guide](docs/v0.36.1.md).

## 0.36.0 — lessons that travel (in progress)

- **Three gallery lessons.** *An MCP tool call, end to end* follows one question through the model, the host and the server, with a bad argument the model corrects and a call you turn down. *Bronze, silver, gold* follows one customer record through the three layers. *An eval suite catches a regression* shows a better average hiding cases that broke. The gallery now has 45 lessons.
- **Links that open one lesson.** **Copy link** on a gallery card or a version gives an address that opens it, with the look and the control values. A link never replaces your own work without asking.
- **Save image or clip.** A PNG of any moment, or the whole lesson as a video (MP4 or WebM, by browser) or a GIF. No recording, no new library.
- See the [0.36 guide](docs/v0.36.md).

## 0.35.0 — the 1.0 candidate (in progress)

- **p5 moves to 2.4.0 and Plotly to 4.4.0,** each on its own, with the notes Claude writes from read again. A saved lesson that uses `preload()`, `curveVertex` or a plain-string Plotly title may need **Fix errors** once; the [0.35 guide](docs/v0.35.md) lists what to change. Pages you already downloaded stay as they are. p5 2 asks the network for translated error messages while it loads; the page keeps it from asking, so a **Works offline** page still loads nothing.
- **Three new major versions are held:** Mermaid 13, d3-cloud 2 and React Flow 13. Each would break lessons people have saved or needs a bundle of our own. The guide says why.
- **What stays the same in 1.0** is written down: the composition schema, the rubric and the eleven tools, with every input and answer. See [docs/contracts.md](docs/contracts.md). Tests fail when the code and the page differ.
- **Lessons read better as text.** Short field names such as "Vx" now read "Horizontal speed, m/s" in the Text tab and in downloaded pages. A model can return `textNames` to name its own.
- **A script for the screen-reader walkthrough.** [docs/screen-reader-walkthrough.md](docs/screen-reader-walkthrough.md) has the tasks, the targets and the findings log.
- **Not done yet.** The full gallery run in a browser with the new libraries, and the walkthrough itself.

## 0.34.0 — plan there, build here

- **A remote planner, as a pilot.** `npm run planner` serves the nine planning tools over Streamable HTTP, with a token per caller, limits a minute and a day, and a log that holds no words. It uses no model and passes nothing on. Nothing here hosts it. See the [0.34 guide](docs/v0.34.md).
- **Build from its plan.** `npm run from-plan` asks a planner for the forms, then writes, builds, checks and scores them on your computer and saves the course bundle. Your table, the code and the pictures stay with you.
- **For developers.** `mcp/tools.mjs` registers the planning tools for both servers, so their contracts cannot drift apart. The local server's eleven tools are unchanged.

## 0.33.0 — take it with you

- **Save a slide.** The Studio saves a PowerPoint slide with the title, a picture, the speaker notes and a link to the interactive page. Give it the page's web address, or leave that empty and get the slide and the page together in one zip. Google Slides imports the file and keeps web links only. See the [0.33 guide](docs/v0.33.md).
- **Save for a course.** One zip in the layout the masterclass skill takes: the page, an embed to paste, the facts to write slides from, the scorecard, a picture and, with a 3D pick, a 2D fallback.
- **Add to a shared gallery.** A folder with an index page, no repository and no server. `VISLAB_GALLERY` points it at a folder your team syncs, and `npm run gallery` or `visualization-lab gallery` writes the index again.
- **Each one saves the revision on screen,** including an earlier one.
- **For developers.** `src/zip.mjs` writes every zip, the skill's included. No dependency was added.

## 0.32.0 — tested by people (in progress)

- **People can score the versions blind.** In Claude mode, **Ask people to score** on the Compare step saves one HTML page to send to reviewers. It shows the versions in a mixed order, with no library, form or score, and asks the eight questions Claude answers. `npm run review -- report` reads their files and counts where they agree with Claude and with each other. See the [0.32 guide](docs/v0.32.md).
- **The same for a bake-off.** `npm run review -- pack --lesson` makes the page from a Solo, Composite or Hybrid file, and the report sets the better baseline against the better combination.
- **A script for the user test.** [docs/user-test.md](docs/user-test.md) has the tasks, the targets and the findings log.
- **Not done yet.** Nobody has scored or tested anything so far. Solo stays the default bake-off mode until people have.

## 0.31.0 — your data, more forms

- **Direct mode draws four more pictures from your own table.** Paste a table or open a CSV and the Studio builds a flow, a sequence, an architecture diagram or a timeline, with no model and nothing sent out. The headings decide which: From, To and an amount make a flow; Task, Start and End make a timeline. See the [0.31 guide](docs/v0.31.md) for tables to try.
- **Compare in the chat.** An eleventh MCP tool, `show_comparison`, shows the versions of your newest Studio project side by side inside a chat client that renders MCP Apps, view only. Other clients get the same facts as text. `open_studio` works as before.
- **Claude can give data instead of code.** For those four pictures, Claude mode now asks Claude for names and amounts and draws them with the same builders. A table you paste is drawn as it is, with no call for that version. If the data does not fit twice, Claude writes the version as before. What this saves has not been measured with live Claude yet: `npm run check:fill` does it.
- **From the command line and in the Lab.** `kit/chart.mjs` and **Import lesson** take the same four inputs as JSON. Web addresses, markup and unknown fields are refused before anything is drawn.
- **For developers.** The builders are in `kit/builders.mjs`. The server depends on the official `@modelcontextprotocol/ext-apps`, 1.7.x. The Studio keeps the tokens and seconds of every Claude call in `job.json`.

## 0.30.0 — one package

- **The Lab installs as one package.** `visualization-lab mcp` runs the MCP server, `visualization-lab studio` opens the Studio and `visualization-lab setup` fetches Chromium and the drawing libraries once. No checkout is needed. It is packed with `npm pack` and is not on npm yet. See the [0.30 guide](docs/v0.30.md).
- **Open the Studio from a chat.** A tenth MCP tool, `open_studio`, starts the Studio on your computer and returns its address. It works in every client, reuses a Studio it already started and stops with the client. The other nine tools stay read-only.
- **Your work stays out of the package.** An installed copy keeps projects and libraries in `~/.visualization-lab/`, or the folder `VISLAB_HOME` names. A checkout keeps using `.work/` and `.cdn/`.
- **Clearer when something is missing.** Without Chromium the Studio names the command that installs it. When its port is taken it suggests a free one.
- **Direct mode reads more tables.** The preview reads a table with the same code that charts it, so a number column in front or a € sign no longer shows as "not readable", and a table it cannot use says why. Names over 32 characters are shortened and symbols such as `<30 days` become words. Values over a billion are charted in millions, billions or trillions. The page says when it changed a name or a unit. Only real month and day names make a line, so "Monday" does and "Marketing" does not.
- **Titles from a brief are readable.** Direct mode cuts a long brief at a whole word and leaves out line breaks and web addresses, which used to fail the build. An address in the middle of a sentence leaves its site's name.
- **Stop works while Claude makes a change, too,** and a call with no answer ends after ten minutes. `VISLAB_STUDIO_TIMEOUT` sets another limit, in seconds.
- **Scores stay after a change.** Compare keeps the review and says which revision it scored.
- **Speaker notes travel with saved pages.** The interactive page and the lesson page carry them in a closed section at the bottom, so clear them before you send a page to learners.
- **Clearer errors.** A failed build shows the reason instead of only a Node.js version, and a CSV that is too large says so.
- **Node 20 to 22.12 work in Claude mode.** Those versions name the lock that Claude's code runs under differently.
- **For developers.** CI also runs the Studio's and the MCP server's unit tests on Node 20 and 22.12. Playwright and axe-core are now dependencies, because the Studio checks pages with them. The package carries no third-party library file, and a test holds its contents and imports to that.

## 0.29.0 — Visualization Studio

- **The Studio.** `npm run studio` opens a local page: describe something, compare one to five versions, inspect one, refine it and save it as an interactive page, a lesson page, a PNG or a lab lesson file. Each version is built and checked by the kit. See the [0.29 guide](docs/v0.29.md).
- **Two modes.** Claude drafts one shared model, writes the versions and scores the ones that pass, through the Claude Code sign-in on the computer or an API key. Direct uses no model: it charts your table, shows the nearest verified examples for other forms and sends nothing out.
- **Charts from a table read better.** Category labels use the room they have instead of stopping at 12 characters, and the summary line writes 1,846,000, not 1846000. This applies to `kit/chart.mjs`, the lab's imported charts and the Studio.
- **For developers.** The build writes `dist/generator.mjs`, the lab's own prompts and spec rules as a module, so the Studio sends exactly what the lab sends. The accessibility helper in the tests now works on pages with a strict content policy.

## 0.28.0 — measured, not assumed

- **Fixed: dark text on a dark accent in the Studio and Paper looks.** The play button, a pressed choice button, the current step chip and the *Text version* skip link had near-black text on the look's accent colour, which is dark blue in Studio and brown in Paper, so they failed contrast (about 3:1). Every gallery lesson and every download in those two looks was affected. Each look now names the text colour that reads on its accent (`--on-accent`).
- **Fixed: two lessons.** *Regional rates* A: each state on the map is a button, and its spoken name ("Nevada 6.2%") did not contain the text drawn on it ("NV 6.2%"), which breaks voice control; the name is now "NV 6.2%, Nevada". *The context window* B: an empty table header cell is now a plain cell.
- **Fixed: the React Flow attribution link** was light grey (#999) on a light canvas. `kit/reactflow.css` darkens it; that is the one local edit to the library's stylesheet.
- **An accessibility audit for lesson pages.** `node kit/verify.mjs <shots> <pages> --audit` adds to each page's line: axe-core's findings on the finished picture, whether the first Tab stop is the text version, whether the text version has content, whether every control is a Tab stop, and whether the page starts paused and still passes its check under reduced motion. It reports and does not change `pass`. The gallery sweep runs it on every version (`GALLERY_AUDIT=1`, set in CI) and fails a lesson whose version is not ok; the toolkit tests run it on the built-in examples and on all seven looks.
- **Every gallery version is opened offline.** `npm run test:gallery` now also builds each version with its libraries inside the page and opens it from disk with the network switched off. Until now that was tested once per library family, which could not catch a lesson that fetches something of its own.
- **Check a lesson you built in the lab.** `npm run verify-lesson -- your.lesson.json` builds each version of an exported lesson and checks it the way gallery lessons are checked, with the audit, and prints one line per version.
- **A generation check.** `npm run check:generation` runs goals through the page's own Draft spec and Generate and counts how often a first answer passes, per library and by kind of failure. It needs a model key, so no figure is published yet; a browser test replays an example through the same path, which is the first test of Draft spec and Generate.
- **A release report.** `npm run report:release` gathers what the slow checks measured (pass rates, page size and load time by library, audit findings, offline results) and the retrieval benchmark into `.work/release/report.md`. `npm run check:release` runs everything first.
- **What it measured** is in the [0.28 guide](docs/v0.28.md): 98 of 98 gallery versions pass at their defaults and extremes, offline, and under the audit; a page that works offline is 47 KB in plain SVG and about 5 MB in Mermaid or Plotly; the keyword recommender reads a request that names its form (38 of 40) and misses one that describes it in other words (0 of 80).
- **Roadmap.** The order from 0.28 to 0.35 is written into `ROADMAP.md` with a section on what gates each release. The parts of 0.28 that need people move to 0.32.

## 0.27.2 — a version that comes back from the Code tab

- **Fixed: inside Claude, a version could come back from its Code tab as "Preview looks empty".** The viewer hides every element marked `hidden`, and that beat the lab's rule that keeps a hidden preview frame laid out, so the frame lost its size while the code was open. The lab's rule now wins whichever comes first. The published copy also carried the viewer's rule inside the page itself; it has been removed there.
- The README's Libraries table lists Vega-Lite and Apache ECharts (it stopped at 13 of the 15), and no longer counts the built-in examples.
- Lesson code: a comment in *Is the agent healthy?* and four expressions that did nothing (in *One member, five sources*, *The data model comes alive*, *Collisions* and *Why a support backlog explodes*) are tidied. Nothing drawn changes.
- **Roadmap order.** The Visualization Studio is 0.29, run from a checkout, with two modes: Claude, and Direct (the MCP tools with no model). The installable package moves to 0.30 and carries the Studio with the MCP server. The remote planning pilot moves to 0.31.

## 0.27.1 — closing out what is built

- **The page is a complete document.** Served on its own (GitHub Pages, a file), it used to open in quirks mode, lay out at desktop width on a phone, keep the browser's 8 px margin and show the controls panel after New lab, because it leaned on what the Claude viewer wraps around a page. It now has its own doctype, language, viewport and margin, and one rule that keeps anything marked `hidden` from being displayed.
- **Third-party notices.** `THIRD-PARTY-NOTICES.md` lists every library file the project ships, with its version and licence, and the licence texts are under `licenses/`. Both travel with a hosted copy and with the skill. GSAP (free of charge, not open source), p5 (LGPL-2.1) and ELK (EPL-2.0) carry a plain-language note; read them before passing on a page that carries a library.
- **Room in the page.** The single size ceiling (the page was 1,900 characters under it) is replaced by two budgets, one for the hand-written source and one for the built page, and the build reports what each inlined part adds.
- Fixed the footer border of *Is the agent healthy?*, version A (`border-chTop` for `border-top`).
- The roadmap now shows 0.18 to 0.27 as merged, as GitHub records it.

## 0.27.0 — six more forms, on lessons you already have

- Added eight versions to seven gallery lessons, so the six chart forms still marked planned each have a working example. See [the guide](docs/v0.27.md).
  - Cumulative flow on *Why a support backlog explodes*, in Vega-Lite and in Apache ECharts (the second gallery example for each).
  - Voronoi on *How RAG finds the right policy passages* (D3).
  - Venn diagram on *Who is Maria? Identity resolution* (plain SVG).
  - Icicle on *Watch an agent resolve a billing dispute* (D3), with illustrative step times.
  - Journey map on *One address change, eight systems* (SVG with Lucide icons, a composition).
  - Fishbone on *Is the agent healthy?* (SVG with the sketch style, a composition).
  - Word cloud on *Data governance terms and how they connect*, sized by how many terms each links to.
- Each lesson's model returns what its new form draws, and each check holds the new fields to the rest of the model. No renderer computes.
- The skill's examples gain `journey.lesson.json` and `incident.lesson.json` as worked composites.
- Steadied two browser tests that failed at random on CI: the Hybrid score test now waits for the restored score, and the built-in examples test prints each version's problems when one fails.
- Not included: a second D3 Sankey gallery lesson, and the new subjects in the backlog (vocabulary, medallion layers, MCP tool calling, evals).

## 0.26.0 — equations and illustrated steps

- Added optional KaTeX and Rough.js components for equation and illustration work.
- Added [gradient descent](docs/v0.26.md) with a plain loss curve, an interactive number line and an offline MathML equation.
- Included both SVG contenders in one packaged lesson and added math recommendations to the composition planner.
- Fixed *Orbits and escape*: a launch above escape speed at an upward angle was called a crash ("Crashes after 0 min") because the low point of its open path lies below the surface. The body is already past that point and never returns, so the lesson now says it escapes, as the integrated path always showed. A closed orbit that dips below the surface still crashes. The check failed at those settings, but nothing ran it there until 0.20 made verify test every control's extremes; this was the failure in the gallery job since then.
- A unit test now runs every gallery lesson's check at every combination of its controls' minimum, default and maximum (445 combinations, in Node, a few seconds), so a wrong corner is caught without the browser sweep.

## 0.25.0 — offline geography

- Added [regional rejection rates](docs/v0.25.md) with bundled outlines, a ranked table and two synthetic quarters.
- Added the lesson to the skill package and updated recommendations for state comparisons.
- Improved gallery count contrast and reused the text and playback helpers to keep the Lab inside its existing size budget.

## 0.24.0 — linked charts and migration drill-down

- Added Apache ECharts to the Lab, MCP catalog, offline mirror and packaged examples.
- Compared [migration errors](docs/v0.24.md) across ECharts, D3 and Vega-Lite using shared counts and playback.
- Published a [library guide](LIBRARIES.md) in the README and the Lab.

## 0.23.0 — architecture layouts and delivery states

- Added ELK.js as an optional React Flow layout. Direct and replay edges use different named ports and follow the computed route.
- Added a [provider directory lesson](docs/v0.23.md) with Mermaid states and an inspectable Cytoscape dependency graph. The gallery and standalone skill use the same sources.
- Added a [release tracker](ROADMAP.md) and linked [backlog](BACKLOG.md). Gallery regression tests now pass composition settings to the builder.

## 0.22.0 — Vega-Lite and inline charts

- Added Vega-Lite 6.5.0 and Vega 6.4.3 to the catalog, local mirror, skill and offline exports.
- Added [Weekly handoffs](docs/v0.22.md) and one chart validator for the Lab and Node CLI. Bar, point and line inputs generate a Chart.js, Vega-Lite and D3 comparison with a shared control.
- Added checks for forbidden input, synchronized updates, responsive rendering, offline pages and course downloads.

## 0.21.0 — read-only composition planning

- Added four MCP tools for recommendation, validation, bake-off briefs and gallery references.
- Expanded the CLI, MCP, offline chooser and standalone skill to 16 intents using existing libraries.
- Preserved the original 200 evaluation prompts and added a separately reported [40-prompt extension](docs/v0.21.md).

## 0.20.0 — compare presets and composites

- Added four bake-off modes, eligibility checks, independent judge packets and contender-based scorecards.
- Shared eight weighted criteria across the Lab and packaged skill. Older lessons keep their historical scores.
- Added the [Hybrid example and walkthrough](docs/v0.20.md). Verification now records load timing and checks all control extremes.

## 0.19.0 — render a composition

- The CLI, gallery, live preview, course download and standalone skill resolve approved components against the same library pins. Browser lesson export retains the plan.
- Added a paired SVG and Chart.js lesson with synchronized playback and selection. Try the [worked example](docs/v0.19.md).
- Use distinct contender IDs to build two versions with the same renderer. Missing assets stop offline composite exports. Single-library commands remain supported.

## 0.18.0 — composition planning

- Added a versioned input schema, a capability catalog and a dependency-free planner. All existing library IDs remain valid.
- The standalone skill now carries the planner and a generated compatibility table. The site build exports a JSON catalog and input schema.
- See [the composition guide](docs/v0.18.md) for the distinction between buildable presets and proposed combinations. The existing renderer and MCP interfaces are unchanged.

## 0.17.2 — hybrid ranking and evaluation

- Combine keyword and local semantic evidence with dimension filtering and deduplication. Added a 200-prompt benchmark, including abstention cases. See [setup and results](docs/v0.17.md).

## 0.17.1 — optional Ollama provider

- Classify goals using 24 local examples across eight concepts. Cache only example vectors in memory. Report keyword fallback when the model is unavailable.

## 0.17.0 — local MCP server

- Expose five read-only tools over stdio, backed by the existing catalog and gallery. Includes SDK integration tests and an embedding provider interface.

## 0.16.0 — offline visual recommendations

- Added a shared recommendation function, JSON CLI and standalone browser page. Both use the existing library catalog and concept trios.
- Added explicit focus and dimension filters, clarification for unmatched goals, and unit and browser tests. See [the specification](docs/v0.16.md).

## 0.15.0 — the bake-off skill as one folder

- **`npm run build:skill`** packs the bake-off skill into `dist/skill/lesson-visual-bakeoff/` and into `lesson-visual-bakeoff.zip` and `.skill` beside it: the skill text, the whole toolkit, the worked examples, the authoring guide and a `VERSION` line. The folder works on its own, so the skill can be added to a Claude account that cannot read this repository or the published lab; the skill no longer has a second copy of the kit to keep in step. The archive has fixed timestamps, so the same sources give the same bytes.
- **Quick mode** in the skill (section 8): one visual, built and verified, with no rivals and no judge, for when one visual is all that is wanted, time or tokens are short, or the session has no sub-agents. `lesson.json` says `"mode": "quick"` and the scorecard says nothing was compared.
- **A worked example for every library.** The toolkit's `examples/` gains `flows` (where 1,000 customer conversations go with an AI agent: a D3 Sankey against Chart.js stacked bars, step by step; it existed only in the published lab's files), and four gallery lessons copied at build time: `oauth` (Mermaid, story), `routes` (Cytoscape.js, React Flow), `records` (Plotly, D3 Sankey, story) and `hires` (Chart.js, D3). The skill's library notes point at these files instead of gallery folders the skill does not carry.
- The skill text takes back its section on being called by the masterclass skill, and says what to do when a copy of the skill arrives without its folders.
- `scripts/skill_files.mjs` is the one list of the kit's files and the examples; `scripts/build.mjs` and `scripts/build_skill.mjs` both read it.
- Tests: `test/unit/skill.test.mjs` checks the list against `kit/` and `examples/`, the folder against the sources, every file the skill text names, the archive entry by entry and its reproducibility; then unpacks the archive and, from that folder alone, runs `check_spec` on every example, builds every example with every library, and verifies the two `flows` pages in Chromium.
- Not in this release: the puzzle-story format (`puzzle`), which so far exists only in the masterclass plugin's copy of the skill (BACKLOG).

## 0.14.0 — the lab shows a lesson the way its download does

- **Spec `ui` options in the lab's preview.** `choiceButtons`, `stepChips`, `startPaused` and `hideScrub` were honoured by downloaded and toolkit pages only, so a lesson like *Fewest hops* looked different in the lab than in its download. Now a control with named values is a row of choice buttons under **Explore**; the shared play bar and each version's bar carry one named button per step (from the renderer's `markerLabels`), with the current step marked and announced as such; a lesson that opens paused waits on its first step, also after a control changes; and the scrub bar, time and speed are hidden when the spec says so. The spec summary lists the options that are on, and editing them under **Edit spec and model** rebuilds the previews.
- **One copy of the play-bar rules**: `kit/transport.js` (where playback starts, what ← and → land on, how step buttons are named and grouped, where a button seeks). The page template, the lab's preview frames and the lab's play bars all use it; the template's and the page's private copies are gone. The template's behaviour is unchanged. The bake-off skill's kit needs this file on its next sync.
- `validateSpec` keeps only the four known `ui` options, as `true`; anything else under `ui` is dropped when a spec is drafted, edited or imported.
- `kit/verify.mjs`: screenshots allow 90 s and are tried once more before a page fails, so a heavy 3D page on a busy runner no longer times out (the backlog's *Sturdier screenshots*, shipped with this kit change as planned).
- Tests: `test/unit/transport.test.mjs` (the rules, and that all three places use them); six e2e tests in `test/e2e/lab.test.mjs` (the defaults, one per option, and *Fewest hops* opened from the gallery), with axe-core over the new controls and a check that the downloaded page shows the same step buttons and seek target as the lab.
- The published artifact is rebuilt from this version: it had stayed at 0.12 (36 lessons, no Mermaid or Cytoscape, the older library pins) while the repository moved to 0.13.

## 0.13.0 — the bake-off skill's kit, back in step

The kit and the bake-off skill had drifted apart; this brings over what the skill (the `lesson-visual-bakeoff` skill in the masterclass plugin) added, and the skill takes the lab's text version, offline builds and accessibility in return.

- Library pins move to the latest release within each major version: three.js r186 (was r169), Chart.js 4.6.1, d3-cloud 1.2.9, Lucide 1.61.0, React Flow (`@xyflow/react`) 12.12.0 with its stylesheet in `kit/reactflow.css`. `scripts/libfiles.mjs` reads the three.js version from `libraries.json` instead of a hard-coded r169, and lists `three.core.js`, which `three.module.js` imports from r160 on.
- `build.mjs --offline` resolves a relative import that sits outside every import-map prefix against the CDN (three r186's `./three.core.js` was left unresolvable).
- Spec `ui` options for downloaded and toolkit pages: `choiceButtons` (labelled controls as segmented buttons), `stepChips` (one named button per step, from the renderer's `markerLabels`), `startPaused` and `hideScrub`. The guide has the matching spec and renderer rules for step-based lessons. The lab's preview does not show them yet (BACKLOG).
- verify adds `embeds` (which embed, phone or slide column, scrolled; `embedClipped` stays one true or false), `deadBar` (a play bar showing on a page with no `seek`), screenshots of both embeds, and drives choice buttons through `__setParams` for the min and max shots. The template has `[hidden]{display:none !important}`, so author CSS cannot show a hidden play bar.
- Two gallery lessons, so every library in the kit has one: *OAuth sign-in* (Enterprise architecture; a Mermaid sequence diagram against a story with a "who holds what" panel) and *Fewest hops* (Math; breadth-first search against Dijkstra, a Cytoscape.js graph laid out by hop count against a hand-placed React Flow map). New chart forms: sequence diagram, layered graph, network map.
- The bake-off skill's contender table (`docs/SKILL.lesson-visual-bakeoff.md` section 2) is generated from `libraries.json` "trios" by `npm run build`, and the skill text is the skill's current version: Mermaid and Cytoscape.js contenders and notes, the d3sankey pick, step-based lessons, the ResizeObserver and phone rules, and the full disqualification list.

## 0.12.3 — a second attempt for lessons that time out on CI

- A lesson that fails while several browsers share the CI runner is checked again on its own before the job fails (gallery build and gallery sweep). On the first full run five 3D lessons timed out taking a screenshot with four software-rendering browsers on four CPUs; the 31 that passed were kept, so the retry only checks the failures. A lesson that fails alone too still fails the run.

## 0.12.2 — faster CI

- The gallery build and the gallery sweep remember every lesson that passed, by a fingerprint of its inputs (its files, the kit and the checking script; `scripts/lesson_hash.mjs`), and only build and check lessons that changed. A change to one lesson checks one lesson; a change to the kit checks them all. What has to be checked runs in parallel browsers (`--jobs`, `GALLERY_JOBS`; default the number of CPUs, at most 4).
- CI restores the latest remembered set even when some inputs changed, and saves it right after the gallery step, pass or fail, so a later failing test no longer throws away half an hour of gallery work. The Pages build reuses the lessons the test run checked.
- A failed run also puts each failing test and its error on the public run page as an annotation (`ci_summary.mjs --annotate`), readable without signing in.
- Fixed a flaky browser test on GitHub's runners: tests that edit code waited a fixed 1.2 s for the code editor (CodeMirror loads on first use) and failed with `CM is not defined` when it took longer. They now wait for the editor itself (`openEditor()` in `test/e2e/lab.test.mjs`).

## 0.12.1 — wording and the architecture note

- CI: a failed run now says which tests failed, with their errors, on the run page (job summary from `scripts/ci_summary.mjs`), and uploads the test log and screenshots (the earlier upload silently skipped them: `.work/` is a hidden folder). The browser tests wait for the previews to settle (up to 30 s) instead of fixed sleeps, for slower runners.
- The agentic pipeline example says what it means: the planner reads Salesforce metadata, and the deploy goes to a dev sandbox (`dev-sandbox`), never the production org. The placeholder names "Sourceprimary" and "deploytarget" are gone from the goal, the model, the check and both renderers, and a unit test keeps such placeholders out of the lessons.
- `docs/ARCHITECTURE.md`: how the lab is built and run, with four diagrams (sources to the published lab, the page at run time, the preview frame protocol, a lesson's life from export to the gallery) and a table of every message between the page and a preview. A unit test fails when the harness gains a message the note does not describe.

## 0.12.0 — publishing a lesson to the gallery

- `npm run add-lesson -- <file>.lesson.json --category "<subject>"` turns a lesson exported from the lab into a gallery lesson: it checks the spec, the libraries, the chart forms and the subject, writes `gallery/items/<slug>/`, places it in `gallery/gallery.json` (after the last lesson of its subject, or where `--after` says), verifies every version in Chromium, and prints the commit and push that publish it. Options pick versions, correct forms, set the title and slug, and replace an existing lesson.
- Gallery lessons can have up to six versions (A to F), like the lab.
- New subject *Using the lab* and its first lesson, *From the lab to the gallery: import or publish?*: the two ways a lesson leaves the lab, with the way out of Export lesson, a failing test and who opens the site as controls; a plain SVG swimlane, a Chart.js Gantt timeline of the real minutes, and a React Flow decision diagram of who ends up seeing it. It was added to the gallery with `add-lesson` itself.
- An imported lesson says so: the lesson chip reads *imported, in this browser only*, and the Export and Import buttons explain temporary versus permanent. README section *Temporary or permanent*.

## 0.11.0 — offline downloads and accessibility

- **Works offline**: a tick box beside Download HTML and Export for course puts the libraries inside the downloaded file, so it runs with no internet (a workshop, a classroom, a locked-down network). Classic libraries become inline scripts and three.js modules become data: URLs in the import map, including the addons the code uses. Files grow by 0.1 MB (Chart.js) to 4.6 MB (Plotly) and end in `.offline.html`. The toolkit has the same as `build.mjs --offline [--libdir dir]`; tests open an offline page for every library family with the network switched off.
- A hosted copy carries the library files in `lib/` beside the page (copied from the mirror by `npm run build`; GitHub Pages workflow mirrors them) and its previews load them first, then jsDelivr, then unpkg.
- **Text version** of every lesson, built from the model (`kit/textview.js`): a **Text** tab on each version in the lab, and in every downloaded page a **Text version of this visual** link as the first Tab stop (a section at the bottom of course pages). It holds the summary, the check, the steps with their times, the key numbers and small tables.
- Screen readers hear the step the lesson is on while it plays or steps (one polite live region, debounced), in the lab and in downloaded pages.
- Labels and keyboard: previews are labelled with the lesson, library and form; downloaded visuals are labelled figures in a main landmark with a heading; a pane's tabs follow the ARIA tabs pattern (arrow keys, Home, End); a **Skip to the versions** link; scrolling panels are keyboard-reachable.
- axe-core findings fixed: the page's language, heading order, the Get inspired landmark, a chip count's contrast, the code comment colour, the Guide dialog's role.
- axe-core runs in the e2e tests over the lab (light, dark, phone; scores, Text, How it works, Edit code, Guide, empty lab, library failure, Get inspired) and over downloaded plain and course pages.
- The authoring guide's model rules ask for `summary` and timed `steps: [{t, title, note}]` with plain field names, since the text version reads them; the projectile example gains its summary.

## 0.10.0 — chart forms, a bigger gallery, physics, explore mode and GitHub Pages

- Encoding: the page declares UTF-8 itself, so opened as a file or from a static host it no longer shows garbled characters (â€” and similar). On claude.ai the wrapper did this already, which is why it only showed elsewhere.
- The compare banner no longer prints the word "null" under **Score the versions** when the scores are hidden.
- Library failures: previews load their libraries from jsDelivr and switch to unpkg for the rest of the session when jsDelivr can't be reached. When neither can, the version says *Couldn't load p5.js* (or whichever library) over the preview, in plain words, with a **Retry** button that tries both servers again; **Fix errors** is not offered, since the code is not at fault, and the technical detail stays in the console. Previously the first message was "mount() failed: p5 is not defined".
- Explore mode: without Claude in the viewer (a file, GitHub Pages), the Ask Claude panel and the Claude-only buttons are hidden and the versions get the width; the note under Draft spec says what works here.
- CI: the test workflow parses again (an expression inside a one-line mapping stopped every job from starting), the verified gallery is cached so it is rebuilt only when a lesson, example or the kit changes, the gallery sweep runs on main and pull requests only when its inputs changed, job timeouts fit the work, and failed runs keep their screenshots. A unit test guards the workflow files.
- Hosting: `.github/workflows/pages.yml` deploys the lab to GitHub Pages after a green run on main; README section *Hosting it yourself*.
- The rocket example's chart forms were swapped (p5 is the 2D simulation, Chart.js the line chart).
- Docs: CONTRIBUTING and CLAUDE.md timings brought up to date (gallery build 25-30 minutes, `npm test` about 10); the README's masterclass note no longer says the ML and LLM subject has five lessons.
- First visit: the lab opens on a gallery lesson instead of the projectile example. `gallery/gallery.json` names it (`opener`, now *From spaghetti to hub: why an integration layer*, three forms of one model: ring network, line chart, chord diagram) and the build inlines that lesson into the page, so the first paint needs no gallery download; the lesson chip says it came from the gallery. A returning visitor still gets the lesson they last worked on.
- Gallery, *Physics*: three lessons with a textbook check each. *Pendulum and resonance* (a shaken pivot; p5 swing with a ring-up meter, Chart.js response curve with the drive marked), *Orbits and escape: Newton's cannon* (launch speed, angle and planet mass; p5 top view with the closed-form ellipse as a guide, Plotly 3D globe) and *Collisions: momentum balances, energy leaks* (mass ratio, elasticity, speed; p5 carts with momentum and energy bars, Chart.js velocities and totals). Four more physics lessons are in the backlog.
- Header: the four example buttons are one **Load an example…** picker (with the same replace guard), the lab's empty state offers the examples as chips and a link to the gallery, and the freed space holds two things that were missing: a chip naming the lesson in the lab (title, versions, where it came from) and a **Search lessons** box that filters the gallery by title, topic, library or chart form from anywhere in the app. The projectile and rocket examples join the gallery under a new *Physics* subject, so every built-in lesson now has a card.
- Gallery: *Which option? Scoring architecture choices*, three or four options scored on five criteria with a weighting profile and a target; a Chart.js radar with weighted axes, Plotly parallel coordinates with the weighted score as the last axis, and plain SVG bullet graphs beside the gauges executives ask for.
- Toolkit: `verify.mjs` ignores Chromium's benign "ResizeObserver loop completed" warning, which a busy machine raises on pages that relayout in a resize callback.
- Third versions for three lessons: a D3 chord diagram for *From spaghetti to hub*, a Plotly waterfall of where the minutes go for *One push, one workflow, one deploy*, and a Plotly waterfall of the token budget for *The context window is the model's desk*.
- Gallery: *The data model comes alive*, a health plan's core data model as a React Flow entity diagram that enrolment, a claim or an appeal walks through, a D3 org chart of the owning teams with the hand-offs drawn as arcs, and a record-card story. Controls: process, show ownership, generic or Salesforce names.
- Gallery: *Before and after: did the new way of working work?*, a staggered rollout to several teams as a D3 slope chart, a Chart.js dot plot with 95 % ranges (the newspaper poll chart) and a plain SVG cohort grid that fills as the calendar runs. Controls: true improvement, measurements per team, number of teams. This covers the deferred poll-chart item.
- Gallery: *Is the agent healthy?*, one day of an AI agent's latency and error rate with a prompt or model change that drifts both upward; a Chart.js control chart with limits and breaches, Plotly violins with boxes per three-hour window, and a D3 ridge plot. Controls: traffic, the hour the change ships, the alert threshold in σ.
- Gallery: *One claim, four desks*, a health claim across the member, intake, adjudication, payment and appeals desks, with the waits between desks as the lesson; React Flow swimlanes, a Chart.js Gantt by lane and a desk-and-day-strip story. Controls: automatic or manual adjudication, reviewers on duty, approved / denied / appealed.
- Gallery: *Where the records go*, a month of member records from up to five sources through a customer data platform's quality check, identity resolution and consent gate, with the width of each flow as the count; Plotly Sankey, D3 + d3-sankey, and a counter story. Controls: sources connected, duplicate rate, marketing consent, quality filter. New library `d3sankey` (D3 + d3-sankey 0.12.3) in the kit, the skill and the guide; Plotly's first gallery lesson.
- Chart forms: every version now names its form (Gantt timeline, swimlane, heatmap, step-by-step story, node-link graph and so on). Gallery cards show "library · form" per version, **Get inspired** gains a Chart form filter, the version pane header and the Explain tab show the form, and the code generator returns one for every version it writes (kept by Export / Import lesson). The authoring guide has the vocabulary as a *Chart forms* table (form, what it fits, which libraries draw it, which lesson shows it, which are planned) and both prompts draw their names from it; the README gallery table gains a forms column. A unit test keeps every gallery and example version's form in the table.
- Backlog: a chart-forms pass against the common chart families for the enterprise, architecture, data-flow and LLM audiences, written up as grouped lessons (Sankey data flow, swimlane process, agent observability, before-and-after, the data model comes alive, dependency chord, waterfall, option scoring) plus a d3-sankey kit item; the poll-chart item folds into before-and-after.
- Laptop layout pass: every gallery version was screenshotted full width (1280×720) and in the lab's own preview pane (700×560) and the collisions fixed: the identity-resolution match graph labels only the variant names (nickname, typo, odd casing) fanned outward when its rings are squeezed, the PHI grid shortens its hop headers in tight columns, the data platform story's band label moves to the band corner clear of the stage cards, and the flashcard stepper shows all names or all numbers, never a mix. The lab's preview, code and explain panes grow from 440 px to 540 px on screens at least 900 px tall.
- Phone layout pass: every gallery version was screenshotted inside the standard phone embed and the ones that shrank or overlapped were reworked. Stories that used to scale down on a short root now switch to a compact layout (address change, data platform, GitHub workflow), the pipeline story gains a vertical station list for phones, the agent loop drops its trace panel when there is no room, the PHI story trims its hop text, and smaller fixes land in the word cloud, the identity-resolution links, the spaghetti chart and the CI timeline. The kit's control and playback bars are tighter below 480 px and the embed rule's minimum height is 680 px, so a phone gives the visual about 480 px. The authoring guide's phone rules say to drop secondary panels rather than shrink the picture.
- Gallery: *One push, one workflow, one deploy*, an enterprise process story of a git push through a GitHub Actions workflow (fresh runner, install, build, unit and Playwright tests, conditional deploy) with the target branch, a failing test, the dependency cache and branch protection as the controls; a story and a Chart.js timeline of where the minutes go. Kit template: a very long option label wraps instead of overflowing a narrow frame.
- Gallery: *One member, five sources, one profile*, an enterprise architecture story of data moving into and through a customer data platform (Data 360 with Salesforce names): ingest, harmonise, unify, calculate, activate, with the sources connected, the claims feed's speed and marketing consent as the controls; story, 3D story and React Flow versions. The README's deck story points at it.
- README: *Building a course around a new way of working*, a section for leaders turning a new method into a course: outline as concepts, prompts and check as the questions and answer key, form per concept, consistency, the bake-off skill for scale, hand-over.
- README: a second audience. The opening names architects and technology leaders alongside educators, and a new section, *A story for your next deck*, walks a data-flow story (identity resolution in a customer data platform, an agent loop) from prompt to live presentation to shipped file, pointing at the gallery lessons to start from.
- Toolkit hardening after an external review. `verify.mjs` now fails a page that overflows at phone width or scrolls inside the standard embed (390×844 phone and a 560 px column; course pages excluded), reports the text status line, screenshots every control at its min and max (`x-<param>-min/max.png`), and exits 1 when any page fails. `check_spec.mjs` probes the model at every slider extreme (NaN fails; empty data there is a warning). The page template gets a hidden live status line with the model's summary for screen readers, a `__setParams` hook, and controls that no longer overflow narrow frames. The four built-in examples carry `expectAtDefaults` and pass `check_spec`, which the unit tests now run on them. One embed rule (`.lab-embed`, min-height 640 px) is shared by the README, the authoring guide, the skill and verify. `package-lock.json` added so `npm ci` works in CI.
- Up to six versions per lesson: step 4 gains **Add another version** (rows D to F, each with its own library picker and a × to remove it); the compare banner, its comparison lines, the rubric, the chat's REFINE buttons and the lesson file all take A to F.
- Scoring rubric in the compare step: the bake-off judge's six criteria and weights, 1–5 per version, weighted score out of 100 and the winner; Claude fills a first pass on request; scores clear when a version's code changes and travel with Export / Import lesson.
- Bake-off skill (`docs/SKILL.lesson-visual-bakeoff.md`): D3 and the word cloud join the contender table (data stories, vocabulary) with library notes; a note on when to pick D3 over Chart.js; the seven looks; the `--course` page in the hand-over; the bundled kit and examples refreshed to match the repository. A unit test keeps the skill in step with `kit/libraries.json`.
- Export for course: one self-contained lesson page per version (objective, predict prompt, the visual with controls and play bar, a live check line, explain prompt, assumptions), `kit/build.mjs --course` produces the same page. Download HTML now uses the kit template too (play bar and Look included).
- 2D story versions follow the Look: a display-time re-colouring of the palette literals (`kit/look2d.js`), in the lab and in pages built by the toolkit. Seven looks for 2D: Night sky, Studio, Blueprint, Slate, Graphite, Forest, Paper; 3D stories map the new ones to their nearest scene.
- Export lesson / Import lesson: the whole lesson as one JSON file (`<title>.lesson.json`), drag-and-drop import, validation with clear errors; imported lessons are protected by the replace guard.
- Guide drawer in the app: the README and the authoring guide, with a `?` next to Draft spec that opens the spec rules; keyboard `?` toggles it.
- Replace guard on Draft spec and New lab: a second click is needed when the lesson is the designer's own work (the gallery already had it).

## 0.9.0 — repository and test suite

- Project restructured as a git repository: page template in `src/`, toolkit in `kit/`, built-in lessons in `examples/`, gallery lessons in `gallery/items/`, build scripts in `scripts/`, output in `dist/`.
- Build (`scripts/build.mjs`) assembles the page from the single sources: `AUTHORING.md` rule blocks become the generator prompts; `kit/libraries.json` drives the library list, runtime notes, default comparisons, `kit/build.mjs` and the doc tables.
- Gallery build (`scripts/build_gallery.mjs`) verifies every version in Chromium and renders the thumbnails.
- Test suite: unit (sources, specs, build, toolkit), e2e (the lab in Chromium: examples, sliders, playback, mismatch flag, comparison lines, editor, console, full screen, gallery, phone, dark mode, reload), gallery (every lesson at defaults, min and max).
- Harness reports the new playback position immediately after play, pause, seek or replay instead of on the next animation frame.

## Earlier (published versions 1–18 of the artifact)

- v18 default comparisons sourced from `kit/libraries.json`
- v17 generator prompts sourced from `AUTHORING.md`; `kit/libraries.json` introduced
- v16 gallery split into `gallery/data.js` + thumbnails loaded on demand; `AUTHORING.md`
- v15 five lessons from the masterclass: gradient descent, context window, ReAct agent, attention, git branches
- v14 four enterprise architecture stories with a Generic / Salesforce names switch
- v13 Get inspired gallery (13 lessons)
- v12 word cloud library (d3-cloud), key terms example and vocabulary comparison
- v11 README
- v10 editable code tab (CodeMirror), error line jumps, console per version
- v9 D3 library, default comparisons, live "what this comparison teaches" lines
- v8 view/library mismatch flag
- v7 toolkit and examples published beside the lab; lesson-visual-bakeoff skill
- v1–v6 the lab: spec → generate → explore → inspect → compare, A/B/C versions, host-owned playback, 3D story kit with themes, full screen, Ask Claude
