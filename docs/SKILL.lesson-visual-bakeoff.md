---
name: "lesson-visual-bakeoff"
description: "Build three competing interactive visuals of one teaching concept in parallel sub-agents, verify them in headless Chromium, have a fresh judge pick the best, and return an embeddable bundle for a course. Quick mode builds and verifies one visual without the rivals and the judge."
---

# Lesson visual bake-off

Use this when a course or lesson needs one excellent interactive visual for a concept: a process or pipeline, an algorithm, a physics or math idea, or a data story. The calling agent (often a course builder) gets back a tested, self-contained page plus the lesson content to write around it.

Flow: **spec → validate → 3 builders in parallel → verify → fresh judge → polish winner → bundle.**

**Quick mode** (section 8) is the short version: one visual, built and verified, with no rivals and no judge. Use it when the user wants one visual rather than a comparison, when time or tokens are short, or when this session cannot spawn sub-agents.

Outputs in `bakeoff/<slug>/`:
- `visual.html`: the winner. Standalone, with its own sliders, play/pause/step/speed bar and theme. Loads pinned libraries from jsDelivr.
- `fallback.html`: the best 2D candidate, when the winner is 3D (no-GPU machines).
- `lesson.json`: spec, learner prompts, check result, judge scores and notes.
- `candidates/`, `shots/`, `scorecard.md`.

The page under each visual carries a status line read out to screen readers, filled from the model's `summary`, so give every model a one-line `summary` that names the current result.

## 0. Set up the toolkit (once per session)

The toolkit ships inside this skill's folder, next to this SKILL.md: `kit/` (template.html, build.mjs, verify.mjs, check_spec.mjs, libraries.json, compose.mjs, composition.mjs, scoring.mjs, bakeoff.mjs, chart.mjs, declarative.mjs, builders.mjs, pictures.mjs, story3d_kit.js, look2d.js, reactflow.css, offline.js, textview.js, transport.js) and `examples/` (pipeline.spec.json with pipeline_story.js, pipeline_story3d.js, pipeline_reactflow.js; rocket.spec.json with rocket_p5.js, rocket_chartjs.js; projectile.spec.json with projectile_p5.js, projectile_three.js; terms.spec.json with terms_wordcloud.js, terms_chartjs.js, terms_three.js; oauth.spec.json with oauth_mermaid.js, oauth_story.js; routes.spec.json with routes_cytoscape.js, routes_reactflow.js; flows-paired.lesson.json, descent.lesson.json, journey.lesson.json, incident.lesson.json, regions.lesson.json, regions.spec.json with regions_d3.js and regions_svg.js, migration.lesson.json, migration.spec.json with migration_echarts.js, migration_d3.js, migration_vegalite.js, delivery.lesson.json, delivery.spec.json with delivery_reactflow.js, delivery_mermaid.js, delivery_cytoscape.js; weekly.chart.json and weekly.spec.json with weekly_chartjs.js, weekly_vegalite.js, weekly_d3.js; four diagrams from bounded data: amounts.chart.json and amounts.spec.json with amounts_svg.js (a flow), signin.chart.json and signin.spec.json with signin_svg.js (a sequence), systems.chart.json and systems.spec.json with systems_svg.js (an architecture diagram), plan.chart.json and plan.spec.json with plan_svg.js (a timeline); flows-hybrid.lesson.json (SVG and Chart.js), flows.spec.json with flows_d3sankey.js, flows_chartjs.js; records.spec.json with records_plotly.js, records_d3sankey.js, records_story.js; hires.spec.json with hires_chartjs.js, hires_d3.js). Every library has at least one example. `AUTHORING.md` beside them is the full lesson guide; `kit/libraries.json` is the library registry `build.mjs` reads, so keep the `kit/` folder together. `VERSION` names the Visualization Lab release the folder was built from.
Copy both folders into the working project as `bakeoff/kit/` and `bakeoff/examples/` (keep `template.html` next to `build.mjs`). Needs Node 18+. If the folders are missing, this copy of the skill is incomplete: stop and tell the user to install the whole skill folder (`npm run build:skill` in the Visualization Lab repository builds it); do not improvise a harness.

Check the browser once: `node -e "import('playwright').then(()=>console.log('ok'))"`. If missing, `npm i playwright`; use the preinstalled Chromium at `/opt/pw-browsers/chromium` if present (verify.mjs finds it), otherwise `npx playwright install chromium`, or set `CHROMIUM_PATH`.

## 1. Write the spec (you, not a sub-agent)

Write `bakeoff/<slug>/spec.json`:

```json
{
  "title": "short name",
  "objective": "one sentence: what the learner should understand",
  "assumptions": ["..."], "units": ["quantity: unit"],
  "params": [{"id": "camelCase", "label": "...", "min": 0, "max": 1, "step": 1, "value": 1, "unit": "", "labels": ["Off", "On"]}],
  "modelCode": "function model(p) { ... }",
  "checkCode": "function check(p) { ... return { pass, detail }; }",
  "expectAtDefaults": "JS expression over m (model output) and p, true when the defaults show the main behavior",
  "learnerPrompts": { "predict": "question before exploring", "explain": "question after" },
  "ui": { "stepChips": true, "choiceButtons": true, "startPaused": true }
}
```

Rules:
- `model(p)` is pure and deterministic: no DOM, no randomness. It returns plain data a renderer needs. Anything that changes over time returns `frames` or `events` with times, including the first and last state, under 2,000 entries, plus summary values and a one-line `summary`. Processes return ordered `stations`/steps with ids, labels and details, and `events` `{station, start, dur, note}` in playback seconds.
- `check(p)` tests the objective's core claim at any params (a formula, invariant or guardrail), never side arithmetic. `detail` is one sentence with numbers.
- The defaults must show the main behavior (the rocket escapes, the list ends sorted, the claim is approved). Failure cases sit at the edges of a slider. `expectAtDefaults` enforces this.
- 1 to 4 controls. On/off or choice controls use `min 0, step 1` and `labels`.
- Use real units and constants. Name every simplification in `assumptions`. Mark placeholder names or numbers as illustrative.
- `ui` is optional (all off by default): `choiceButtons` shows labelled controls as segmented buttons, `stepChips` adds one named button per step to the play bar, `startPaused` opens at time 0 without auto-playing, `hideScrub` hides the scrub bar, time and speed. See AUTHORING.md sections 2 and 5.
- **Step-based lessons** (a process, before/after, a state at each stage): the model returns `steps`, a fixed seconds-per-step `STEP`, `duration = steps.length * STEP`, `markers` at each step start and `markerLabels` ("Step 1", ...). The renderer's `seek(t)` draws step `floor(t / STEP)`. Use `stepChips`, and `startPaused` when a presenter drives it.
- **Data-driven lessons:** when the numbers come from another tool's output (an access matrix, a data model), embed that output as a constant inside `modelCode` (`const DATA = {...}; function model(p) {...}`), so the page stays self-contained. If the data is a client's, keep the bundle out of any shared repo, or rebuild with synthetic values first.

Validate: `node bakeoff/kit/check_spec.mjs bakeoff/<slug>/spec.json`. It must print `"ok": true`. It compiles the code, runs the model and the check at the defaults and at each slider's min and max, fails on a failing check, on empty, single-entry or NaN data at the defaults, on NaN at an extreme and on `expectAtDefaults` being false; empty data at an extreme is listed under `warnings` for you to judge. Fix the spec until it passes. Never send builders a failing spec.

## 2. Choose three contenders or select another mode

When connected to Visualization Lab 0.21, use `plan_bakeoff` for briefs and `validate_composition` for each proposed design. Look up a reference with `get_composition_examples`. The server produces plans only. Without it, use the tables and local commands below.

Use **Solo** by default (three presets). **Composite** compares three designs with extra compatible parts. **Hybrid** compares two or three, including a preset baseline and a composite. **Quick** verifies one visual without a judge. Choose distinct forms or strategies and include a 2D option in every competition. Explain what each added component teaches. Keep objective, assumptions, model, data, check, controls and learner prompts identical.

Create `comparison.lesson.json` following `examples/flows-hybrid.lesson.json`. Use one shared spec, version slots A/B/C, a form, an explanation and a unique composition ID per design. Specify `constraints.dimension` for Plotly and `constraints.offline` when required. Validate before building with `node bakeoff/kit/bakeoff.mjs comparison.lesson.json hybrid` (substitute the selected mode throughout). Save the resolved plan. After building, include the actual renderer code in each version.

For planning, run `node bakeoff/kit/compose.mjs story` or use `--file plan.json`. The CLI calls `kit/composition.mjs`. For a composite, give each contender a distinct lowercase ID and a JSON plan. Pass its primary ID as <lib> and add `--composition bakeoff/<slug>/<id>.json` to the builder. The renderer must use the selected components. Use <id> for source, output, screenshot and score keys throughout. For old single-library comparisons the ID defaults to the library. Keep the same model and one playback clock. A complete worked example runs with `node bakeoff/kit/build.mjs --lesson bakeoff/examples/flows-paired.lesson.json A bakeoff/paired.html`.

<!-- lab:composition -->
| Role | Component | Compatible primary IDs |
| --- | --- | --- |
| layout | elkjs | reactflow |
| layout | d3-sankey | d3sankey, d3 |
| layout | d3-cloud | wordcloud, d3 |
| layout | cytoscape-native | cytoscape |
| animation | gsap | story, svg, d3, d3sankey, reactflow |
| supporting | katex | svg, d3, p5, plotly, three |
| supporting | lucide | story, story3d, svg, d3, reactflow |
| supporting | chartjs | story, svg, d3, p5, reactflow |
| supporting | d3 | story, svg, reactflow |
| style | rough | svg, d3 |
| style | default | All |
<!-- /lab -->

Pick three that differ in kind, not just library. Always include at least one 2D candidate. Name the **form** each contender will take (a Gantt timeline, a swimlane, a heatmap, a step-by-step story) using the *Chart forms* table in `AUTHORING.md`, and pass it in the builder brief; the hand-over records the form beside the library so a course author can ask for "the swimlane version". The table is generated from `kit/libraries.json` ("trios") by `npm run build` in the Visualization Lab repository; edit the JSON there, not the table.

<!-- lab:trios -->
| Concept | Default trio |
| --- | --- |
| Process, pipeline, workflow | `story` (2D animated story), `story3d` (3D kit), `reactflow` (clickable diagram) |
| Protocol, handshake, API calls, messages between systems | `mermaid` (sequence diagram, one message lit per step), `story` (the same messages as an animated story), `reactflow` or `svg` (who talks to whom, without the order) |
| Physics, motion, simulation | `p5` (2D animation with forces), `chartjs` or `plotly` (plotted run), `three` (3D scene) |
| Math, functions, geometry | `svg` (hand-drawn explorer), `plotly` (surfaces/plots), `p5` |
| Algorithms on lists, trees, graphs | `cytoscape` (auto-laid-out graph), `p5` or `svg` (step animation), `reactflow` (hand-placed graph) or `story` |
| Data story, comparison over time | `chartjs` (standard chart, fast to read), `d3` (custom data graphic: own scales, axes and marks, annotations where they matter), `vegalite` (declarative category chart) or `plotly` or `svg` |
| Flows and volumes: funnels, budgets, data moving between systems (where records, tokens or money go) | `plotly` (Sankey trace: fastest to a readable flow), `d3sankey` (full control of labels, reveal order and particles), `story` (the same stages told as a journey) |
| Vocabulary, key terms, buzzwords | `wordcloud` (terms sized by weight), `chartjs` (ranked bars: the honest version of the same data), `three` (3D helix of terms) or `d3` (custom term map) |
| Hierarchy | `d3` (collapsible tree), `echarts` (treemap), `plotly` (treemap), `svg` (org chart) |
| Geospatial | `d3` (choropleth), `chartjs` (regional ranking), `svg` (ranked table) |
| Statistical analysis | `plotly` (box plot), `d3` (density plot), `chartjs` (histogram) |
| Temporal planning | `chartjs` (Gantt timeline), `d3` (dependency timeline), `svg` (milestone lanes) |
| Decision logic | `reactflow` (decision tree), `svg` (decision table), `mermaid` (branching flowchart) |
| State transitions | `svg` (state diagram), `cytoscape` (transition graph), `reactflow` (event flow) |
| Multivariate exploration | `echarts` (linked bar charts), `vegalite` (linked bar charts), `plotly` (parallel coordinates), `d3` (scatterplot matrix), `svg` (small multiples) |
| Architecture | `reactflow` (component diagram), `story` (system walkthrough), `mermaid` (deployment flowchart) |
<!-- /lab -->

Pick `d3` over `chartjs` when the lesson needs a chart Chart.js does not offer (slope chart, dot plot, annotated outliers, small multiples) or when the marks must be drawn one by one as the learner steps. Pick `chartjs` when a standard chart type says it all. Comparing the two teaches the trade-off: configuration versus control.

For a formula inside a lab, write MathML (`<math><mi>σ</mi><mo>(</mo><mi>z</mi><mo>)</mo>…</math>`) in the HTML overlay. Chromium, Firefox and Safari render it natively, so it needs no library or font download, which the builder brief forbids anyway.

Pick `d3sankey` when an amount splits and merges across stages and the lesson is which part went where (a funnel, a budget, records or tokens moving between systems) and you need control of labels, reveal order or particles; Plotly's Sankey trace is the fastest way to a readable flow. Stacked bars (`chartjs`, the default comparison) give the exact totals per stage but lose the paths. Pick `cytoscape` for a graph the layout should arrange for you (by hop count, by layer) and `reactflow` when the positions mean something (a map, an architecture the learner already knows).

Pick `mermaid` when the order of messages is the lesson (who calls whom, with what, and what comes back): an auth handshake, a webhook retry, a request through services. Pick `story` or `reactflow` when the stations matter more than the order. Mermaid draws on white; its single-file build is about 5.5 MB, so the page takes a moment longer to open.

Use `story3d` only for journeys and processes where a spatial path helps, or when the user asks for 3D. Theme (the `<theme>` argument of `build.mjs`): `night` by default (matches the user's "Curious to Creator" masterclass look), `studio` for white corporate decks, `blueprint` for architecture topics; `slate`, `graphite`, `forest` and `paper` are further looks for `story` pages (the 3D kit maps them to its nearest scene). The theme fully styles `story3d`, re-colours `story` pages through `look2d.js`, and styles the page chrome. Other libraries draw on white.

## 3. Build each contender

Use one builder per contender. Run them in parallel when available or separately with the same brief. Give each the builder brief below, filled in. Each builder writes `bakeoff/<slug>/src/<id>.js`, builds and verifies its own page, and returns the verify JSON line, a short paragraph on what the visual shows, and known weaknesses.

Builder brief (fill the angle brackets):

```
You are building ONE candidate visual for a lesson bake-off. Rivals use the same spec; a judge picks the best.
Spec: bakeoff/<slug>/spec.json (read it; do not change it). Library: <lib>. Theme: <theme>.
Toolkit: bakeoff/kit/ (template.html, build.mjs, verify.mjs). Worked examples to imitate: bakeoff/examples/ (<the most relevant example files>).

Write bakeoff/<slug>/src/<id>.js. Contract (mandatory):
- Define window.lab = { mount(root, params), update(params), destroy() }.
- model(p) and check(p) already exist as globals. Call model(params) for everything you draw. Never re-implement or redefine them.
- The page owns the controls: do not build sliders or inputs for the params. update(params) redraws without reloading.
- Time: if anything changes over time, give window.lab a getter `duration` (playback seconds, 4 to 40) and seek(t) that draws the exact state at time t, plus a getter `markers` (array of step start times) for step buttons, and a getter `markerLabels` returning the model's step names if it has them. If nothing changes over time, define none of these. Never run your own clock or autoplay; the page plays, pauses, steps and scrubs by calling seek. A render loop for redrawing or camera controls is fine.
- root is an empty div filling the visual area (position: relative). Size from root.clientWidth/clientHeight and handle resizing (ResizeObserver).
- No network requests, external images or fonts; no alert or prompt. Text goes in the scene or an HTML overlay inside root.
- Show current values, units and the key result on screen, as HTML text (an overlay inside root), not only pixels on a canvas. Label what the learner must notice. Under 300 lines.
- Anything the learner must read also has to exist as HTML text, not only as canvas pixels: the page reads model(p).summary out as a live status line and builds a text version from the model, so make sure the summary names the key result.
- A ResizeObserver callback must not re-render synchronously: defer the redraw with requestAnimationFrame, or Chromium reports a ResizeObserver loop error.
- The page must fit a 680 px tall embed on a 390 px phone and in a 560 px column without scrolling inside the frame (verify reports embedClipped). On a phone the visual gets about 480 px: drop secondary parts (a stats row, a note line) rather than shrinking the whole picture.
Library notes: <paste the matching notes from the library table>.

Build and test:
  node bakeoff/kit/build.mjs bakeoff/<slug>/spec.json bakeoff/<slug>/src/<id>.js <lib> <theme> bakeoff/<slug>/candidates/<id>.html <extra flags>
  node bakeoff/kit/verify.mjs bakeoff/<slug>/shots bakeoff/<slug>/candidates/<id>.html
Read the screenshots in bakeoff/<slug>/shots/<id>/ (t00, t35, t70, t100, phone, x-<param>-min/max for each control, embedPhone, embedColumn) and fix what looks wrong: clipped or overlapping text, empty areas, unreadable labels, nothing moving, a control that changes nothing visible. Repeat until verify prints "pass": true and the screenshots look right, at most 4 rounds.
Return: the final verify JSON line, one paragraph on what the visual shows and how it teaches the objective, and known weaknesses.
```

Extra flags: `--kit bakeoff/kit/story3d_kit.js` for `story3d`; `--rfcss bakeoff/kit/reactflow.css` for `reactflow`.

Library notes (paste the matching row into the brief):
- **p5**: p5.js 2.4.0, global constructor p5. Instance mode only: `inst = new p5(s => { s.setup = ...; s.draw = ...; }, root)`. Size to root, resize in `s.windowResized`, `inst.remove()` in destroy. setup and the first draw run just after `mount()` returns. No `preload()`: make setup async and await the loads. `textWidth()` ignores spaces at either end; use `s.fontWidth()` to set one word after another. `s.splineVertex()` replaces curveVertex. Draw from the time last given to seek.
- **three**: three r186 as an ES module: `import * as THREE from 'three'`, `import { OrbitControls } from 'three/addons/controls/OrbitControls.js'` (`window.THREE` also exists). Cap pixel ratio at 2, `renderer.setAnimationLoop`, ResizeObserver on root, text in an HTML overlay, dispose everything in destroy.
- For equations, open `examples/descent.lesson.json` as a hybrid comparison. Use KaTeX with MathML output and a plain-language summary. Keep the numbers in the shared model. Use a fixed Rough.js seed for illustrative strokes only and compare against straight SVG at phone width.
- For a journey map or a fishbone, open `examples/journey.lesson.json` (version D: `svg` with `lucide` icons) and `examples/incident.lesson.json` (version D: `svg` with the `rough` style). The model returns the stages or the causes with their verdicts; the renderer only places them. On a phone both turn into a list down the page.
- For regional rates, compare `examples/regions_d3.js` with `examples/regions_svg.js`. Keep thresholds fixed across periods and check pooled totals. Preserve the boundary attribution in offline exports.
- **echarts**: Use `examples/migration.lesson.json` to compare area with length. Keep the selected parent, detail bars and text in sync. Provide a keyboard choice, reset, resize and disposal.
- **vegalite**: Use `node bakeoff/kit/chart.mjs bakeoff/examples/weekly.chart.json > comparison.lesson.json` for the bounded inline chart format. Keep 2–32 rows with a distinct nominal category and a finite quantitative value per row. Use bar, line or point. Reject external data, transforms, expressions and extra keys. This creates three presets with one shared model. Build slots A, B and C with `build.mjs --lesson` and verify each as usual. In Quick mode build only the requested slot. The packaged example uses illustrative weekly handoff counts.
- **chartjs**: Chart.js 4.6.1, global Chart. A wrapper div filling root with a canvas; `responsive: true, maintainAspectRatio: false, animation: false, parsing: false`. seek reveals data up to t; `chart.update('none')`; `chart.destroy()` in destroy.
- **plotly**: Plotly 4.4.0, global Plotly. `Plotly.newPlot(div, data, layout, {responsive: true, displayModeBar: false})` (with the mode bar, set `displaylogo: false` and `showSendToCloud: false` instead: version 4 shows a button that sends the chart to Plotly), `Plotly.react` to update, `Plotly.purge` in destroy. Titles are objects (`title: { text }`); a string, `titlefont`, `transforms`, `heatmapgl` and `pointcloud` are gone. No MathJax or map tiles. See examples/records_plotly.js (a Sankey trace).
- **reactflow** with `layout: "elkjs"`: Use `examples/delivery.lesson.json`, slot A, with `build.mjs --lesson` so the plan loads ELK.js. Give each input and output a stable ID, route edges between those ports and use the returned bend points. Slot B shows a Mermaid state diagram and C shows a Cytoscape dependency graph from the same model. Verify normal delivery, an outage and recovery.
- **reactflow**: React 18.3.1 (React, ReactDOM) and React Flow 12 (namespace ReactFlow: ReactFlow.ReactFlow, Background, Controls, MarkerType, Position, Handle). No JSX: `const h = React.createElement`. `ReactDOM.createRoot(div)`, ReactFlow element style 100% by 100% with fitView, nodesDraggable false. seek highlights the active node; re-render only when the active step changes. Leave about 60 px at the bottom of root for a details strip (click a node for details). `fitView` never zooms out past `minZoom` (0.5 by default): set `minZoom: 0.2` so a wide map isn't clipped on a phone.
- **cytoscape**: Cytoscape.js 3.34.4, global cytoscape. Create once with `cytoscape({container, elements, style, autoungrabify: true, autounselectify: true, userZoomingEnabled: false, userPanningEnabled: false})`; style through a stylesheet of selectors and classes with palette hex literals. Built-in layouts only: `breadthfirst` with `roots` and `directed: false` for one row per hop, `preset` for model positions, `cose` only with `randomize: false`. Always pass a fixed `boundingBox`, or the layout changes with the container size. Lay out in mount(), and in update() only when the nodes or edges change; seek restyles in `cy.batch` (data labels, `toggleClass`) and never re-runs a layout. Labels are on a canvas, so put the current step in an HTML caption. ResizeObserver calls `cy.resize(); cy.fit()`; destroy calls `cy.destroy()`. See examples/routes_cytoscape.js.
- **d3**: D3 7.9.0, global d3 (no d3-cloud here; use `wordcloud` for clouds). One `<svg>` in root via `d3.select(root).append('svg')` sized to root; d3 scales (scaleLinear, scaleBand, scaleTime), `d3.axisBottom`/`axisLeft`, data joins with `selection.join()`, labels drawn as marks. update() redraws from model(params). seek(t) computes and draws the exact state at t; never rely on running d3 transitions for lesson progress. destroy() removes the svg and any listeners. See examples/hires_d3.js.
- **wordcloud**: D3 7.9.0 (global d3) plus d3-cloud 1.2.9 (`d3.layout.cloud()`). Lay out once in mount(), update() and on resize, never in seek(): `d3.layout.cloud().size([w, h]).words(terms.map(t => ({ text: t.text, src: t }))).padding(3).rotate(0).font(FONT).fontWeight(600).fontSize(d => scale(d.src.weight)).random(seededRandom).timeInterval(Infinity).on('end', words => { placed = words; }).start()`; with `timeInterval(Infinity)` the end event fires synchronously. d3-cloud overwrites text, weight, size, x and y on each word object, so keep the data in `d.src`. Words that do not fit are dropped: compare `placed.length` with the input, retry with a smaller scale, and say on screen if any are missing. Seeded random (mulberry32) so the cloud does not reshuffle on every update. Draw one `<text text-anchor="middle">` per placed word at `translate(w/2 + d.x, h/2 + d.y)` with font-size `d.size`; keep `rotate(0)`. seek(t) only changes opacity or colour, for example revealing words in rank order.
- **d3sankey**: D3 7.9.0 plus d3-sankey 0.12.3 (`d3.sankey()`, `d3.sankeyLinkHorizontal()`, `d3.sankeyJustify` and friends). Hand `d3.sankey()` copies of `nodes` and `links`, because it mutates them. Use `nodeId(d => d.id)` and `nodeSort(null)` so bands don't swap places when a slider moves; read columns from `node.layer`, not `node.depth`; drop zero-value links before layout and say on screen what was dropped. Keep under about 20 nodes with short labels, and drop the values from the labels at narrow widths. Lay out on mount, update and resize (a ResizeObserver on root) only; `seek(t)` only reveals (bands drawn in with a dash offset, or particles along the paths). See examples/flows_d3sankey.js (step by step) and examples/records_d3sankey.js.
- **mermaid**: Mermaid 12.2.0, global mermaid. `mermaid.initialize({startOnLoad: false, securityLevel: 'strict', theme: 'base', themeVariables, sequence: {mirrorActors: false, showSequenceNumbers: true, useMaxWidth: false}})` once. Build the text from the model: `sequenceDiagram`, one `participant ID as Label` (or `actor`) per participant, one `FROM->>TO: text` per step (`-->>` for a reply, `-x` or `--x` for a rejected call); strip `;` and `#` from message text. `mermaid.render(newId, text)` is async: ignore stale results, push failures to `window.__errors`, and have seek(t) store t so the first render draws from it. Each message is `text.messageText`, then `.messageLine0`/`.messageLine1`, then `text.sequenceNumber`, in step order, so index i is step i: dim later steps, highlight the current one. A self-message's text sits on its number badge; move it right of the loop. Re-render on update() and when the width crosses about 640 px (shorter participant labels), not on every resize. Put the current step's sentence in an HTML caption under the diagram. See examples/oauth_mermaid.js.
- **story**: animated 2D explainer in one SVG (`viewBox 0 0 1000 545`). GSAP 3.15 (global gsap) and Lucide icons via `labIcon(name, {x, y, width, height, stroke})`, which returns an SVG icon element for kebab-case names (user, users, bot, code, test-tube, search, bug, package, server, lock, shield-check, gauge, database, file-text, git-branch, refresh-cw, user-check, ticket, brain, wrench). One paused gsap.timeline built from model data, one scene group per event shown with `tl.set` at its start. `seek(t)` calls `tl.seek(t, false)` and sets titles and highlights directly. Rebuild on update. Write colours as hex literals from the guide's palette so the Look (theme) can re-colour the page. See examples/pipeline_story.js, or examples/oauth_story.js for messages between participants.
- **story3d**: use the Story3D kit (global Story3D, loaded by build.mjs). Never build your own scene. Write `config(m)` returning `{title, summary, duration, stations, events, loops}`. A station is `{id, label, prop, icon?, values?, pages?, count?, locked?}`, where prop is one of cards, robot, monitor, magnifier, servers, chain, shield, bars, gate, pages, database, people, rocket. An event is `{station, start, dur, title, note (under 110 chars), loop?, flags?, ok?, mode: 'observe'|'enforce', open?, screen: {title, status: [{label, color}], typing, highlightLine}}`. Then `window.lab = { get duration() { return story.duration; }, get markers() { return story.markers; }, seek(t) { story.seek(t); }, mount(root, p) { story = Story3D.mount(root, config(model(p))); }, update(p) { story.update(config(model(p))); }, destroy() { story.destroy(); } }`. Never set colors: the theme owns them. See examples/pipeline_story3d.js.
- **svg**: no library. Build an `<svg>` with `document.createElementNS`, viewBox sized to root, redraw in seek. For a flow, sequence, architecture diagram or timeline whose rows you already have, start from data: `node bakeoff/kit/chart.mjs bakeoff/examples/amounts.chart.json > flow.lesson.json` (also signin, systems and plan). It validates 2–32 rows and writes the model, the check and one finished SVG version.

## 4. Verify each candidate

`node bakeoff/kit/verify.mjs bakeoff/<slug>/shots bakeoff/<slug>/candidates/*.html > verify.jsonl`

A candidate is disqualified if `pass` is false (verify.mjs then also exits 1): it didn't load or mount, threw errors (including with a control at its min or max, or a choice button group at its first or last button), failed the model check, drew a blank, overflowed sideways at 420 px, scrolled inside the course's embed frame (`embedClipped`: a phone at 390 px, and a 560 px slide column), or showed a play bar with nothing to play (`deadBar`: the page has no `seek`, so the bar must stay hidden; with the shipped template that only happens if the template was changed). The embed check uses exactly the iframe rule in section 7. If two or more fail, send each failing builder its verify output with SendMessage for one more round. Never judge a failing page.

Optional evidence for the Accessibility criterion: add `--audit` to the command. Each line then carries an `audit` object: axe-core's findings (when `axe-core` is installed; `npm i axe-core`), whether the first Tab stop is the text version, whether the text version has content, whether every control is a Tab stop, and whether the page starts paused under reduced motion. `audit.ok` false does not disqualify a candidate; give the judge the object.

## 5. Judge (a fresh sub-agent)

Review all PNGs (phone, desktop, embeds, timeline and control extremes). Check keyboard operation, text equivalents, reduced motion, synchronization, fidelity and requested offline use with network disabled. Record only observed passes in `reviews.json`, keyed by contender ID. Example for one entry:

```json
{"plain":{"faithful":true,"synchronized":true,"keyboard":true,"text":true,"reducedMotion":true,"screenshots":true,"offline":true}}
```

Run `node bakeoff/kit/bakeoff.mjs comparison.lesson.json hybrid verify.jsonl reviews.json > packet.json`. Keep screenshots in place. With fewer than two eligible candidates, report no contest and the rejection reasons. Quick ends at verification. For a competition give an independent judge only the judge packet and its referenced images. Remove builder names from paths and summaries. Do not send source code or prior scores. If no independent judge is available, hand over the packet for review. Require every image to be inspected, then score each criterion from 1 to 5.

| Criterion | Weight | Question |
| --- | --- | --- |
| Teaches the objective | 30% | Can learners predict and explain the outcome? |
| Faithful to the model | 20% | Do values, units and assumptions match the shared model? |
| Clarity | 15% | Can learners read the labels and find the main idea at both widths? |
| Interaction value | 10% | Do controls and playback reveal meaningful changes? |
| Accessibility | 10% | Can learners use the keyboard, text equivalents and reduced motion? |
| Visual quality | 5% | Do color and hierarchy support the explanation? |
| Performance | 5% | How quickly does the page render for its size and device requirements? |
| Simplicity | 5% | Does every component earn its place? |


Ask for `votes.json` keyed by contender ID with all eight integer scores and a one-sentence `why` in each entry. Keys in order are `teach`, `faithful`, `clarity`, `interaction`, `accessibility`, `visual`, `performance`, `simplicity`. Request concrete fixes separately. Run `node bakeoff/kit/bakeoff.mjs comparison.lesson.json hybrid verify.jsonl reviews.json votes.json > scorecard.json`. It computes weighted totals, then prefers higher simplicity and then 2D. Report any remaining tie and seek a decision before polishing. Include rejected designs and their reasons.

## 6. Polish the winner (one round)

Send the judge's fixes to the winning builder with SendMessage. Rebuild and re-verify. Keep the polished page only if it still passes and its screenshots are no worse; otherwise keep the original.

## 7. Bundle and hand over

- Copy the winner to `bakeoff/<slug>/visual.html`. If the winner is 3D, also copy the best passing 2D candidate when available to `fallback.html`.
- When learners may be offline (a classroom, a workshop, a locked-down network), add `--offline` to the final `build.mjs` command, with `--libdir <folder laid out like the CDN>` if you have the library files locally: the libraries go inside the page, so it runs with no internet (Plotly adds about 4.5 MB, Mermaid about 5.5 MB). Every page also carries a text version of the lesson (summary, steps, key numbers, the check) for screen readers, built from the model by `textview.js`, so give the model a `summary` and timed `steps` with a title and a note.
- When the course wants one page that already carries the lesson text, rebuild the winner with `--course` added to the `build.mjs` command (it must still pass verify): the page then shows the objective, the predict prompt, the visual, a live check line, the explain prompt and the assumptions. It's a standalone page, too tall for the embed frame, so verify skips the embed check for it; a course that writes its own slide text around the lab embeds the plain `visual.html`.
- Write `lesson.json`: `{title, objective, assumptions, units, params, learnerPrompts, check: <defaults check result>, winner, runnerUp, scores, judgeWhy, fixesApplied, embed}`.
- Include the resolved plan, importable comparison lesson, verification log, reviews, images and scorecard JSON. Record contender IDs and retain each `lib` for older readers.
- Write `scorecard.md`: a weighted score table, the winner and the reason.
- Tell the user in two or three lines: the winner, its score against the others, and where the bundle is. Send `visual.html` and `scorecard.md` with SendUserFile when not running inside another agent.

Instructions for the course agent that receives the bundle (include them in `lesson.json` as `embed`):
- Embed `visual.html` unchanged, one iframe per visual so library globals never collide, with exactly this rule (a bare 16/10 aspect ratio gives about 220 px on a phone and clips the controls):
  `<style>.lab-embed{display:block;width:100%;aspect-ratio:16/10;min-height:680px;max-height:85vh;border:0}</style>`
  `<iframe class="lab-embed" sandbox="allow-scripts" title="<title>" srcdoc="<the file's HTML, attribute-escaped>"></iframe>` (or `src="visual.html"` when the file is hosted beside the page).
- The `--course` page is a standalone whole-page lesson (objective, predict, visual, check line, explain, assumptions). Courses that want the lab inside their own text embed the plain `visual.html` as above; courses that want the ready-made lesson page give the `--course` file its own frame, 800 to 1000 px tall.
- Never edit or restyle the visual. To change it, rerun this skill with a revised spec.
- Write the narration, quizzes and recap from `lesson.json` (objective, assumptions, learnerPrompts, check detail). Use `fallback.html` where WebGL may be missing (virtual desktops).

## 8. Quick mode: one visual, no bake-off

One builder instead of three, and no judge. Use it when the user asks for one visual rather than a comparison, when they have already named the library or the form, when time or tokens are short, or when this session has no `Agent` tool. A concept the course depends on, where the best form is not obvious, still deserves the full bake-off: say so if you think this is one.

1. Set up the toolkit and write and validate the spec exactly as in sections 0 and 1. The spec rules do not change.
2. Pick one contender: the library or form the user named, otherwise the first pick in the concept's row of the table in section 2. Stay in 2D unless the user asks for 3D, because quick mode builds no fallback.
3. Build it yourself from the builder brief in section 3, without its first line about rivals and a judge: the same contract, library notes, example files, and build and verify commands, for at most 4 rounds. If the session has sub-agents and you are building several concepts, give each concept's brief to one `Agent`, all in one message.
4. Verify as in section 4. `pass` must be true; a failing page is never handed over.
5. Read every screenshot yourself against the judge's table in section 5 and fix the weakest point once. Rebuild and re-verify, and keep the fix only if the page still passes.
6. Bundle as in section 7, with these differences: `lesson.json` has `"mode": "quick"`, `winner: null` and the verified contender ID separately, `runnerUp: null`, no `scores`, and `judgeWhy: "quick mode: one candidate, not compared"`; `scorecard.md` gives the verify result and says that nothing was compared. There is no `fallback.html`.

Tell the user it is one verified visual, not a bake-off winner, and that the full bake-off is available for the concepts that matter most.

## When the masterclass skill calls this

The `masterclass` skill offers this as its "Visual bake-off" add-on (masterclass section 6g). In that case:
- The masterclass agent is the orchestrator: it writes the specs and spawns all builders and judges itself, since sub-agents can't spawn their own. Builders for several concepts go out together in one message.
- Use theme `night` unless the deck uses another, and keep facts inside the spec grounded in the course's sources.
- The course ships as one HTML file, so the masterclass inlines `visual.html` (and `fallback.html`) with `srcdoc`, never `src`. The `bakeoff/<slug>/` folder stays with the maker as reference.
- Skip SendUserFile in step 7; report the winner and scores back into the build. The masterclass embeds `visual.html` as a lab slide and records the scores in its `<class>-visuals.md`.

## Gotchas

- Builders who add their own sliders, clocks or autoplay break stepping and sync. Reject those pages.
- Most failures come from the spec (empty data at defaults, a weak check), not the renderer. Fix the spec first.
- A blocked Google Font is not an error. Load failures of jsDelivr scripts are; the visual needs network access to jsDelivr.
- Keep everything a learner must read inside the visual area: the page chrome only holds the controls.
- Check what the screenshots show, not what the DOM says: a play bar can be `hidden` in the markup and still visible, if a stylesheet sets `display` on it. The template has `[hidden]{display:none !important}` for this; keep it in any edited template.
- Many step buttons (10 or more) must wrap on a phone; the template wraps them and hides the scrub bar, time and speed below 560 px when `stepChips` is on. Check the `embedPhone` shot.
- Never edit a bundled `visual.html` by hand, even for a one-word fix. Change the spec, the renderer or the kit, rebuild, re-verify and copy the result.
- In a deck, mark each slide that holds a visual as interactive (a badge on the slide, a legend on the agenda, notes that say what to click or play) and put a static fallback slide after it.