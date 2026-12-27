# Architecture

How Visualization Lab is put together: what is built from what, what runs where, and how the pieces talk. For the file-by-file map see `CLAUDE.md`; for the lesson rules see `AUTHORING.md`; for the developer workflow see `CONTRIBUTING.md`.

Everything rests on one rule: **one spec, many renderers**. A lesson's spec holds a pure `model(p)` that computes every number and a `check(p)` that tests the lesson's claim. Each version (A to F) is a renderer for one library that only draws what the model returns. The host page owns the controls and the playback clock. Two versions therefore differ only in how they draw, never in what they say.

## 1. From sources to the published lab

Single sources feed one build. Nothing in `dist/` is edited by hand, and the generator prompts inside the page are assembled from the guide, so a rule changes in one place.

```mermaid
flowchart LR
  subgraph sources["Single sources (edit these)"]
    guide["AUTHORING.md<br/>lab: blocks = prompt rules,<br/>chart forms table"]
    libs["kit/libraries.json<br/>libraries, load order,<br/>notes, comparisons"]
    page["src/vislab.html<br/>the page, with placeholders"]
    kit["kit/<br/>template, build, verify,<br/>check_spec, offline, textview,<br/>look2d, story3d kit"]
    ex["examples/<br/>4 built-in lessons"]
    gal["gallery/items/ +<br/>gallery/gallery.json"]
  end
  mirror[(".cdn/<br/>package mirror")]
  build["scripts/build.mjs"]
  gbuild["scripts/build_gallery.mjs<br/>builds and verifies<br/>every version"]
  subgraph dist["dist/ (generated)"]
    vislab["vislab.html<br/>prompts, libraries, examples,<br/>opener and kit code inlined"]
    galdata["gallery/<br/>data.js + thumbnails"]
    rest["kit/, examples/, lib/,<br/>README.md, AUTHORING.md"]
  end
  guide --> build
  libs --> build
  page --> build
  kit --> build
  ex --> build
  gal -- "opener" --> build
  mirror -- "lib/" --> build
  build --> vislab
  build --> rest
  gal --> gbuild
  ex --> gbuild
  kit --> gbuild
  mirror --> gbuild
  gbuild --> galdata
  dist --> artifact["claude.ai artifact<br/>Claude in the viewer:<br/>generation on"]
  dist --> pages["GitHub Pages<br/>(pages.yml after a green test run)<br/>explore mode"]
```

`scripts/build.mjs` fills the page's `/*@…@*/` and `@@…@@` placeholders: the library heads and notes (`LIBS`, `RUNTIME`), the default comparisons (`PAIRS`), the four examples, the gallery's opener lesson, the kit code the page needs at run time (`template.html`, `look2d.js`, `offline.js`, `textview.js`, `transport.js`, the 3D story kit) and the two generator prompts (spec rules and renderer contract, from `AUTHORING.md`'s marked blocks, plus the chart-forms vocabulary). An unfilled placeholder fails the build. It also copies the library files from the mirror into `dist/lib/`.

`scripts/build_gallery.mjs` builds every gallery version with `kit/build.mjs`, checks it in headless Chromium with `kit/verify.mjs` (errors, the check, a blank preview, phone overflow, embed fit, every control at its minimum and maximum), and writes `dist/gallery/data.js` and a thumbnail per lesson. Any failing version fails the build.

## 2. Inside the page at run time

```mermaid
flowchart TB
  user(["Designer"])
  subgraph host["Host page (vislab.html)"]
    setup["Lesson setup<br/>goal, view, library"]
    spec["Spec<br/>objective, model, controls, check"]
    explore["Explore<br/>shared controls + playback clock"]
    panes["Version panes A to F<br/>Preview · Text · Edit code · How it works"]
    chat["Ask Claude"]
    store[("localStorage: the lesson,<br/>this browser only")]
  end
  claude["Claude<br/>(window.claude sample,<br/>only inside claude.ai)"]
  specframe["Spec check frame<br/>(hidden, sandboxed)"]
  frames["Preview frames<br/>(sandboxed iframes,<br/>one per version)"]
  cdn["Library servers<br/>lib/ beside the page,<br/>then jsDelivr, then unpkg"]
  gallery["gallery/data.js<br/>(loaded on demand)"]
  user --> setup
  setup -- "spec prompt" --> claude
  claude -- "spec JSON" --> spec
  spec -- "model + check" --> specframe
  specframe -- "probe, check" --> spec
  spec -- "renderer prompt per library" --> claude
  claude -- "renderer code" --> panes
  panes -- "srcdoc: harness + textview<br/>+ library head + model, check<br/>+ renderer" --> frames
  cdn -- "library files" --> frames
  explore -- "params, play, pause,<br/>seek, speed, replay" --> frames
  frames -- "boot, check, text, time,<br/>error, log, libload" --> panes
  chat <--> claude
  gallery -- "Open in lab" --> spec
```

**Generation.** Draft spec sends the spec prompt and the goal to Claude through the `sample` capability that claude.ai gives the page (`window.claude`). The page validates the JSON (`validateSpec`) and runs the model and check in a hidden sandboxed frame: the frame's probe walks the model's output for empty arrays and NaN, and the check runs at the defaults. A spec that fails can be sent back with the problems (`fixModel`). Generate sends the renderer prompt (the contract, the look, the phone rules, that library's notes, the spec) once per version; Refine and Fix errors send the current code with the change or the errors. Without `window.claude` (a file, GitHub Pages) the page runs in explore mode: everything except generation and chat works, and those controls are hidden.

**Previews.** Each version runs in an `<iframe sandbox="allow-scripts">` built from a `srcdoc` string, so it has an opaque origin: it cannot read the page, its storage or the user's session. The document is the harness, `kit/textview.js`, `kit/transport.js` (with the spec's `ui` options as `window.LAB_UI`), the library's `<head>` tags, the model and check, the renderer, and a boot call. Library URLs point at the first library server that works this session: `lib/` beside the page on a hosted copy, otherwise jsDelivr, then unpkg. A library that cannot load is reported as `libload`, and after the last server the pane says *Couldn't load* with a Retry button instead of an error from the renderer.

**State.** The lesson (spec, versions, chat, scores, look) lives in the browser's `localStorage` under `vislab:v1`. Export lesson writes it to a `.lesson.json` file; Import lesson reads one back into this browser only.

## 3. The preview frame protocol

The host owns time. A renderer never runs its own clock or creates controls: it exposes `window.lab = { mount, update, destroy, duration, seek(t), markers }`, and the harness inside the frame drives it from the host's messages.

```mermaid
sequenceDiagram
  participant H as Host page
  participant F as Preview frame (harness)
  participant R as Renderer (window.lab)
  H->>F: srcdoc (harness, textview, library head, model, check, renderer)
  F->>H: boot
  F-->>H: libload (a library failed to load, nothing is mounted)
  F->>F: probe: model(params) has data, no NaN
  F->>H: probe
  F->>R: mount(root, params)
  F->>H: check {pass, detail}
  F->>H: text (the text version, from the model)
  F->>H: timeline {duration, markers, labels}
  loop every animation frame while playing
    F->>R: seek(t)
    F-->>H: time {frac, playing} (about 8 a second)
  end
  H->>F: params (a slider moved)
  F->>R: update(params)
  F->>H: check, text, timeline
  H->>F: play / pause / seek / speed / replay
  F-->>H: error / log (console, exceptions, with line numbers)
  F->>H: ready {hasContent} (after 1.8 s: is anything drawn?)
```

| Direction | Message | Meaning |
| --- | --- | --- |
| frame → host | `boot` | the harness is running |
| frame → host | `probe` | issues found in the model's output at these params |
| frame → host | `check` | the result of `check(params)` |
| frame → host | `text` | the text version of the model's output (`kit/textview.js`) |
| frame → host | `timeline` | the renderer has a timeline: duration, step markers and their names (`markerLabels`, for the step buttons of spec `ui.stepChips`); where it starts follows `kit/transport.js` (`ui.startPaused`, reduced motion) |
| frame → host | `time` | the playback position, while playing or after a seek |
| frame → host | `ready` | whether anything visible was drawn |
| frame → host | `error`, `log` | exceptions and console output, with line numbers into the version's code |
| frame → host | `libload` | a library file failed to load; the version is not mounted |
| host → frame | `params` | new control values: `update(params)` |
| host → frame | `play`, `pause`, `seek`, `speed`, `replay` | the shared playback clock |
| host → frame | `capture` | only in the frame of **Save image or clip**: send back the picture at this moment |
| frame → host | `frame` | the answer: the pixels, or why there are none |

With **Keep versions in sync** on, the host sends the same params and clock to every frame, so all versions show the same moment of the same model.

**Save image or clip** (`src/clip.js`, loaded the first time it is opened) runs the version once more, in a frame of its own at the chosen size and with the same sandbox. The host sends `seek`, then `capture`, and waits for the `frame` before it asks for the next one, so a clip does not depend on how fast the computer is. A page that is only canvases is copied canvas by canvas; any other page is redrawn from its own markup and styles as an SVG picture. The same file writes the GIF, and puts the frames that the browser's video encoder returns into an MP4 or WebM file.

## 4. Downloads, the text version and accessibility

Download HTML and Export for course fill `kit/template.html`: the spec without its code fields, the model, the check, the renderer and the library head, with the template's own controls and playback (the same harness ideas, outside a sandbox). With **Works offline**, `kit/offline.js` replaces the library tags with the files themselves (classic scripts inline, ES modules as data: URLs in the import map), read from `lib/` beside the page or a CDN. `kit/build.mjs` does the same from the command line (`--course`, `--offline`).

Every preview and every downloaded page also carries a text version built from the model alone by `kit/textview.js`: the summary, the check, the steps with their times, the key numbers and small tables. A model with short field names returns `textNames`, which gives each its label or leaves it out. It is the Text tab in the lab, the first Tab stop in a downloaded page, and the source of the step announcements for screen readers. The e2e tests run axe-core over the lab's states and over downloaded pages.

## 5. The gallery and the lesson's life

Gallery lessons live in `gallery/items/<slug>/` (spec, meta, one file per version) and are listed in `gallery/gallery.json`; four entries point at the built-in examples instead, and `opener` names the lesson a first visit shows (inlined into the page). The page loads `gallery/data.js` the first time Get inspired opens.

```mermaid
flowchart LR
  lab["Lesson in the lab<br/>(claude.ai)"] --> export["Export lesson<br/>.lesson.json"]
  export -- "temporary" --> import["Import lesson<br/>one browser's localStorage"]
  export -- "permanent" --> add["npm run add-lesson<br/>checks + verifies,<br/>writes gallery/items/"]
  add --> push["git push"]
  push --> ci["test workflow<br/>tests + gallery build"]
  ci -- "green" --> deploy["pages workflow<br/>GitHub Pages"]
  ci -- "red" --> keep["nothing deploys,<br/>the site keeps its last good version"]
```

An import is instant and private to that browser. A published lesson takes a test run and a deploy, then reaches everyone and lasts. The gallery lesson *From the lab to the gallery: import or publish?* plays both ways.

## 6. The toolkit and the bake-off skill

The [composition resolver](v0.19.md) normalizes a preset or a version's composition and derives extra classic scripts from pinned catalog heads. The toolkit imports `kit/composition.mjs` directly. The site build inlines the same module into the lab. Primary CSS and module maps stay with the existing renderer. The preview and standalone builders append the ordered extra scripts and the optional shared-view helper before renderer execution. The offline pass runs last. Missing dependencies block composite downloads. The skill carries the same toolkit and a generated paired lesson.

`kit/` is shared by everything that builds a lesson page: the lab's downloads (its code is inlined into the page), the gallery build, the tests and the lesson-visual-bakeoff skill (`docs/SKILL.lesson-visual-bakeoff.md`), which copies `kit/` and runs the same spec check, build and verify from an agent. `kit/check_spec.mjs` checks a spec before any visual is built; `kit/verify.mjs` checks built pages in Chromium and takes screenshots.

The skill is packed from the same sources, so it cannot drift from the lab: `npm run build:skill` (`scripts/build_skill.mjs`) writes `dist/skill/lesson-visual-bakeoff/` with the skill text as `SKILL.md`, `AUTHORING.md`, a `VERSION` line, the whole of `kit/` and the worked examples from `dist/examples/`, and the same folder as a `.zip` and a `.skill` archive. `scripts/skill_files.mjs` is the one list of what that is: the kit's files, the four built-in lessons, and the examples added so every library has one (a toolkit-only folder in `examples/`, and gallery lessons copied by slug). `test/unit/skill.test.mjs` unpacks the archive and runs the spec check, the build and verify from the unpacked folder alone.

## 7. Tests, CI and hosting

| Layer | Where | What it guards |
| --- | --- | --- |
| Unit | `test/unit/` | sources, specs, the build, the toolkit (every library family built, verified and run offline), add-lesson, workflow files |
| End to end | `test/e2e/lab.test.mjs` | everything a person clicks, against the built page and the mirror, including accessibility (axe-core) and library failures |
| Gallery | `test/gallery/` | every gallery lesson at its defaults, minimums and maximums, with an accessibility audit of each version (`GALLERY_AUDIT=1`), and every version built offline and opened with the network off |
| Studio | `test/unit/studio.test.mjs`, `test/e2e/studio.test.mjs` | both modes from the brief to the saved files with a stand-in for Claude, the audit and phone width on every screen, the table reader, the token and host checks, sandboxed previews and the locked-down model check |
| Pictures of one table | `test/unit/pictures.test.mjs` | each form at every setting, tampering, limits, which forms a table supports, that no number comes from elsewhere, the choices under Columns |
| Data in place of code | `test/unit/builders.test.mjs`, `test/unit/fill.test.mjs` | the four builders at their limits, what they refuse, Claude's data and its one second try, and the fill check's arithmetic |
| Comparison in the chat | `test/unit/compare.test.mjs`, `test/e2e/compare.test.mjs` | what the tool returns, and the view in a sandboxed frame against a stand-in chat client, with the audit |
| What leaves the Studio | `test/unit/exports.test.mjs`, `test/e2e/studio.test.mjs` | the slide file part by part, the course bundle against the bake-off skill, the gallery folder with other people's files in it, and each saved from an edited revision |
| Remote planner | `test/unit/remote.test.mjs`, `test/unit/remote-mcp.test.mjs`, `test/e2e/planned.test.mjs` | who gets in, the limits, the log, what the local side accepts, the same answers as stdio over the real protocol, and a plan carried through to a course bundle |
| What 1.x may not change | `test/unit/contracts.test.mjs`, `test/unit/mcp.test.mjs` | the composition schema, the rubric and every tool's input and answer against [contracts.md](contracts.md), read from the code and from a running server |
| Package | `test/unit/package.test.mjs` | the packed file unpacked in an empty folder: its contents and imports, the documented client configurations, all eleven tools, the fallback without a local model, and a visual built and checked through `open_studio` |
| Release report | `scripts/release_report.mjs` | nothing: it gathers what the gallery tests measured (pass rates, page size and load time by library, audit findings, offline results) and the retrieval benchmark into `.work/release/report.md` |

`.github/workflows/test.yml` runs the unit and e2e tests on every push and the gallery sweep on main and pull requests. Both remember each lesson that passed by a fingerprint of its inputs (`scripts/lesson_hash.mjs`: the lesson's files, the kit, the checking script), so only changed lessons are built and checked again, several at a time; a lesson that fails under that load gets a second attempt on its own. `.github/workflows/pages.yml` publishes `dist/` to GitHub Pages after a green run on main. Tests never use the network: libraries come from the mirror in `.cdn/`.

## Comparing designs

The [0.20 workflow](v0.20.md) shares the pure rubric, totals and tie rules in `kit/scoring.mjs` between the editor and the Node CLI. The site build inlines that module. The editor retains its historical six-criterion reader and labels live scores as provisional. The standalone `kit/bakeoff.mjs` validates the mode and normalized plans, joins verifier receipts and reviewer checks on stable contender IDs, then emits a judge packet or a scorecard. An independent reviewer supplies ratings. No model, MCP session or network service is required for scoring.

## Planning over MCP

The [0.21 tools](v0.21.md) share the configured advisor and its cached examples. The server validates bounded input, then delegates to `src/planning.mjs`. Planning selects a single intent, resolves primary and supporting roles with the kit and returns briefs with the shared rubric. Gallery lookup reads repository sources and checks local verification cache keys using the gallery builder's input hash. An assistant or the standalone skill owns generation, verification and judging. [What stays the same in 1.0](contracts.md) lists every tool's input and answer.

`open_studio` ([0.30](v0.30.md)) is the one tool that starts something. It loads `studio/server.mjs` on first use, runs it inside the MCP process and returns its address; later calls return the same one. Once a Studio is running, the end of the client's input stops the server, the browser and any build. `src/home.mjs` decides where an installed copy and a checkout keep projects and libraries.

`show_comparison` ([0.31](v0.31.md)) reads the Studio's saved projects and changes nothing. Every client gets the versions, checks and scores as text. A client that renders MCP Apps also loads `ui://visualization-lab/comparison.html`: `mcp/compare.html` with the official `@modelcontextprotocol/ext-apps` client inlined, so the page asks the network for nothing. It calls the same tool once per version for the picture, which keeps each result under about 1 MB.

## What leaves the Studio

`studio/engine.mjs` builds every export from the project, the version and the revision shown ([0.33](v0.33.md)). `studio/slides.mjs` writes the PowerPoint parts by hand, `studio/course.mjs` writes the bundle that section 7 of the bake-off skill defines, and both are packed by `src/zip.mjs`, which `scripts/build_skill.mjs` uses too. Its timestamps are fixed, so the same files give the same bytes. `studio/gallery.mjs` keeps no list of its own: each visual is a folder with an `about.json`, and the index is written from the folders, so two people adding at once cannot lose an entry. Everything read back from the folder is bounded, typed and escaped.

## Planning on another computer

`mcp/tools.mjs` registers the nine planning tools on any MCP server. `mcp/server.mjs` adds `open_studio` and `show_comparison` and speaks stdio. `mcp/remote.mjs` ([0.34](v0.34.md)) serves the nine over Streamable HTTP, with a new protocol server for each request and no session. It decides the host name, the origin, the token, the limits and the size before the protocol sees a call, and it hands the tools the keyword matcher directly, so no setting can put a model behind it.

`studio/planned.mjs` is the local side. `adopt()` is the boundary: it reads library names from the remote plan and takes everything else from this copy's catalog. The forms then go to `engine.create()` in place of the ones Claude would choose, and the rest is an ordinary Studio project.

## Declarative chart import

The browser and `kit/chart.mjs` share `kit/declarative.mjs`. The build inlines that module and the Weekly handoffs input. The adapter validates fields, row counts, scalar values and mark type before creating a lesson. It normalizes the two input fields into category and value, serializes the rows as JSON and supplies fixed model, check and renderer functions. Only the generated encoding and normalized rows reach the Vega-Lite compiler. Each SVG renderer handles resize and teardown. Chart.js manages its own canvas size. The regular lesson loader continues to accept executable lesson code from trusted authors. See the [input contract](v0.22.md).

`kit/builders.mjs` adds four diagrams on the same terms: a flow, a sequence, an architecture diagram and a timeline. `dataLesson` takes any of the five inputs. A `kind` picks the diagram, and an input without one is a chart. Each builder has a validator that copies bounded plain data, and a fixed model, check and drawing function. Those functions are written out with `toString()`, so they use nothing from the module around them, and the data reaches them only through `JSON.stringify`. All four share one frame for the title, the scrolling picture, the caption, the narrow list and the resize handling. `studio/table.mjs` turns a pasted table into these inputs. It runs in the page for the preview and on the server for the build, so both read a table the same way. `studio/numbers.mjs` reads the cells: it asks when a number has two readings, refuses mixed units and passes the unit on, so the kit still receives plain numbers. The lab page carries `dataLesson` too, for **Import lesson**.

`kit/pictures.mjs` adds six pictures of one table of names and numbers ([0.37](v0.37.md)): a Pareto chart, a waterfall, shares of a total, key numbers, stacked bars and bars side by side. They follow the same terms. The Lab page is built without them, because of its size budget, and opens them as lesson files. Their models and the flow's add up with `sumOf` and `gapOf` from `kit/declarative.mjs`, which work on the decimals as written, so a difference of zero means none ([0.37.1](v0.37.1.md)). `studio/numbers.mjs` has the same two functions for the page, and a test keeps the copies alike.

`studio/views.mjs` decides which pictures a table supports. It takes the rows `studio/table.mjs` read, with the columns the user chose, and returns inputs for the kit in the order the goal calls for, and the reasons others are missing. The page uses the same file to list the pictures before anything is built. In Direct mode every version of a table comes from this list. Gallery lessons appear only without a table, or when the user ticks the box that asks for them.

In the Studio's Claude mode, `studio/fill.mjs` asks Claude for one of those inputs in place of a renderer. `dataLesson` accepts or refuses the reply, a refusal goes back once with its reason, and after a second one the version is written as code. The engine notes the tokens, seconds and any price of every call in the project's `job.json` (`calls`), which is what `scripts/fill_check.mjs` compares.

## Optional layouts

A layout may declare a pinned asset in the catalog without registering another primary renderer. The mirror and site build include these files. The resolver adds them to the selected composition only. The [provider delivery lesson](v0.23.md) uses ELK.js as the layout for React Flow. The gallery builder, gallery regression tests and skill lesson wrapper preserve the layout field. Mermaid and Cytoscape render the same scenario and timeline using their existing presets.

## Linked analytical charts

The migration lesson uses one model for the batch, per-object counts and playback focus. The Lab passes batch changes and playback time to all three contenders. Each renderer also holds a local selection so a reader can explore one view independently. Reset returns to the active batch. Changing the batch recalculates the totals. Each renderer rebuilds its linked detail from the same selected row that supplies the text summary.

The catalog declares ECharts as a primary renderer. The mirror, offline export and packaged example use the same pinned script. The [library guide](../LIBRARIES.md) explains when to use each renderer.

## Offline regional comparisons

The regional lesson keeps the synthetic record counts and shared rate calculations in the model. Only the map renderer carries the simplified boundaries. It joins state names to the model, projects the polygons with D3 and includes the original license in the exported script. The table uses native HTML controls with SVG bars. No background tiles or geography services are required.

## Equations and illustrated strokes

KaTeX is a supporting component and Rough.js is a style. Each is an optional pinned script in the composition catalog. The standard resolver, mirror and offline exporter supply them only to contenders that request them. The gradient descent lesson uses native MathML output so the offline file needs no additional font or stylesheet assets.

The packaged comparison preserves two SVG versions with unique composition IDs in one lesson file. This avoids overwriting one renderer with another when their primary library names match.
