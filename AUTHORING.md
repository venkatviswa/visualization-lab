# Lesson authoring guide

> The blocks between `<!-- lab:… -->` markers are also the text the lab sends its code generator when drafting a spec or a renderer, and the library table is generated from `kit/libraries.json`. Edit the rules here, rebuild the page, and the prompts follow. There is no second copy.

How to write a lesson for the Visualization Lab, by hand or with an agent, so that it behaves like the built-in ones: shared model, learner controls, a correctness check, host-owned playback, and two or more renderers that can be compared fairly.

Read this if you are writing a spec or a renderer, reviewing generated code, building lessons with the toolkit or the bake-off skill, or adding lessons to the Get inspired gallery. The README covers using the lab; this covers making lessons for it.

---

## 1. The shape of a lesson

A lesson is one **spec** plus one or more **renderers**.

```
spec.json          what the lesson teaches, the model, the controls, the check
a.js, b.js, c.js   one renderer per library; each only draws
```

The split is the whole idea. The spec owns every number. A renderer calls `model(params)` and draws what comes back. It never computes physics, business rules or statistics itself. That is what makes two versions comparable: when A and B differ, the library and the drawing differ, not the facts.

Three rules follow from this:

1. **The model is the only source of truth.** If a renderer needs a value, the model returns it.
2. **The host owns the controls and the clock.** Renderers never create sliders, buttons or their own playback. The lab (or the standalone page) supplies them and calls into the renderer.
3. **The check must be able to fail.** It tests the lesson's claim, not arithmetic the model did a moment ago.

---

## 2. The spec

```json
{
  "title": "Rocket liftoff and escape",
  "objective": "Learners see that a rocket lifts off only when thrust exceeds weight, and escapes only if its speed passes the local escape speed.",
  "view": "2D",
  "recommended": { "library": "p5", "why": "Force arrows and the speed trace tell both halves of the story in one view." },
  "alternative":  { "library": "chartjs", "why": "A standard chart of the same run shows whether the animation adds understanding or only decoration." },
  "assumptions": ["Single stage, straight up, no air resistance", "Fixed 0.05 s time step"],
  "units": ["thrust: meganewtons (MN)", "speed: km/s"],
  "params": [
    { "id": "thrustMN", "label": "Engine thrust", "min": 5, "max": 60, "step": 1, "value": 30, "unit": "MN" },
    { "id": "shadowMode", "label": "Governance mode", "min": 0, "max": 1, "step": 1, "value": 1, "unit": "", "labels": ["Enforce", "Shadow"] }
  ],
  "modelCode": "function model(p) { ... }",
  "checkCode": "function check(p) { ... return { pass, detail }; }",
  "checkDescription": "Burnout speed equals the rocket-equation Δv minus gravity losses.",
  "expectAtDefaults": "m.outcome === 'escape' && m.liftoffT === 0",
  "learnerPrompts": {
    "predict": "Lower the propellant share to 0.93. Will it still escape? Decide before you drag.",
    "explain": "Why does the rocket keep slowing after cutoff yet still escape?"
  }
}
```

| Field | Rules |
| --- | --- |
| `title` | Short. It is the pane title and the gallery card title. |
| `objective` | One sentence, from the learner's side: what they should understand afterwards. |
| `view` | `"2D"` or `"3D"`. Pick 3D only when depth or spatial relationships are the lesson. |
| `recommended` / `alternative` | Library ids (section 6) and one sentence each. `alternative.why` is the "what comparing them teaches" line shown above the versions. |
| `assumptions` | Every simplification, and whether numbers are real or illustrative. Learners and reviewers read these. |
| `units` | `quantity: unit` lines. |
| `params` | 1 to 4 controls. Each has a camelCase `id`, a `label`, numeric `min`, `max`, `step`, `value`, and a `unit`. Choice or on/off controls use `min: 0`, `step: 1` and a `labels` array with one entry per value. Short labels: the control bar must fit on a phone. |
| `modelCode` | Source defining exactly `function model(p)`. See section 3. |
| `checkCode` | Source defining `function check(p)`. See section 4. |
| `checkDescription` | One sentence saying what the check proves. |
| `expectAtDefaults` | A JS expression over `m` (the model output at the defaults) and `p`, true when the defaults show the main behaviour. Used by `check_spec.mjs` and the bake-off skill. |
| `learnerPrompts` | A **predict** question to ask before exploring and an **explain** question to ask after. |
| `ui` | Optional host options, all off by default. `choiceButtons`: show controls that have `labels` as segmented buttons instead of a slider. `stepChips`: one button per marker in the transport bar, named from the renderer's `markerLabels`. `startPaused`: open at time 0, paused, instead of auto-playing (use it for step-by-step walkthroughs the presenter drives). `hideScrub`: hide the scrub bar, time and speed and keep play and step (use it when time has no meaning between steps). The lab's preview, the downloaded page and a toolkit page all honour them the same way (`kit/transport.js`). |

### Spec rules

<!-- lab:spec-rules -->
- The default control values must show the objective's main behaviour (the rocket lifts off and escapes, the list ends sorted, the claim is paid, the paradox is visible). Never an empty result, a failure or "nothing happens" at the defaults. Failure cases live at the edges of a control's range, one drag away.
- 1 to 4 controls. Each has a camelCase id, a short label (the control bar must fit on a phone), numeric min, max, step, value, and a unit. On/off or choice controls use min 0, step 1 and a "labels" array naming each value, for example {"id": "shadowMode", "label": "Governance mode", "min": 0, "max": 1, "step": 1, "value": 1, "unit": "", "labels": ["Enforce", "Shadow"]}.
- Use real units and constants where they exist. Name every simplification in assumptions, and say when numbers, names or scores are illustrative rather than measured.
- The objective is one sentence from the learner's side. The predict question is asked before exploring and the explain question after.
- view is "2D" or "3D": choose 3D only when depth or spatial relationships are the lesson. recommended.library and alternative.library are library ids; alternative.why is one sentence on what comparing the two versions teaches.
- For a lesson told in discrete steps (a process, a before/after, who-sees-what at each stage), give each step a fixed slot of playback time, return markers at the slot starts and a markerLabels array naming them, and set "ui": {"stepChips": true}. Add "startPaused" when a presenter will walk through it, and "choiceButtons" for 2 to 4 named choices. Keep the names of one control short, about 40 characters together: the buttons share one row, and a phone in a course page has 338 px for it.
<!-- /lab -->

---

## 3. The model

`model(p)` takes the params object and returns plain data.

<!-- lab:model-rules -->
- model(p) is pure and deterministic: no DOM, no Date, no Math.random. Synthetic data uses a seeded generator (mulberry32 is enough) so the same params always give the same result.
- Everything a renderer draws comes from the model, with units. Precompute maxima, totals, outcomes and a one-line "summary" string, so renderers never do arithmetic.
- The model is also the lesson's text version for screen readers (the Text tab and the "Text version" of every downloaded page are built from it): always return "summary"; anything that plays in steps returns steps: [{t, title, note}] in playback seconds; name fields in plain words (rangeMeters, not r2) because the names become the labels. Where the math needs short names, also return textNames, a label per field with its unit: textNames: {vx: 'Horizontal speed, m/s', points: null}; null leaves a field out of the text.
- Keep every array under about 2,000 entries; sample or coarsen a simulation that produces more.
- Simulations and motion return frames: [{t, ...state}] at a fixed interval, always including the first and last state, plus summary values (outcome, key times, maxima).
- Processes, pipelines and stories return ordered stations (or steps) with ids, labels and details, and events: [{station, start, dur, note}] in playback seconds.
- Charts and data stories return the series as arrays of {x, y} or labelled rows, plus the derived facts the lesson is about (which region grows fastest, and by how much).
- Term lists (vocabulary, buzzwords, key concepts) return terms: [{text, weight, group, groupIndex, rank, highlighted, revealAt}] sorted by weight (ties alphabetical), plus groups and the count shown. Use the weights and themes the request gives; if it gives none, assign illustrative weights from 1 to 10 and 2 to 4 themes, and say so in assumptions. Good controls: number of terms shown, and a theme to highlight (labels starting with "None").
- Anything that plays over time returns duration (playback seconds, usually 6 to 15; narratives may run longer) and markers (sorted playback times of the key steps). Playback seconds are not simulation seconds: a 400 s flight can play in 12 s. The model decides the mapping and the renderer follows it.
<!-- /lab -->

---

## 4. The check

`check(p)` calls `model(p)` and returns `{ pass: boolean, detail: string }`. `detail` is one sentence with numbers, shown under the preview and used by Ask Claude.

<!-- lab:check-rules -->
- check(p) tests the objective's core claim at the given params: a closed-form answer the model must match (least-squares slope and intercept; the rocket equation minus gravity loss), an invariant (every attention row sums to 1; the overall rate equals the mix-weighted average; the graph is acyclic and every parent exists), or a rule the lesson teaches (the claim is paid only if eligible and authorized; the refund happens only after approval; a denial happens exactly when prior authorization is missing).
- Never only check side arithmetic. A check that re-adds numbers the model just added, or only confirms arrays are non-empty, cannot fail when the model is wrong, so it is not a check.
- The check must hold at the defaults and at every control's minimum and maximum, not only at the defaults. Default-only claims belong in expectAtDefaults.
- detail is one sentence with the numbers that prove the claim.
<!-- /lab -->

---

## 5. The renderer contract

Each renderer defines `window.lab`:

```js
window.lab = {
  mount(root, params) { /* build the visual inside root from model(params) */ },
  update(params)      { /* redraw from new params without a reload; restart playback */ },
  destroy()           { /* remove everything you added: DOM, listeners, loops, GPU objects */ },
  get duration()      { return M.duration; },   // playback seconds, only if something plays
  seek(t)             { /* draw the exact state at playback time t, 0..duration */ },
  get markers()       { return M.markers; },    // playback times the step buttons jump to
  get markerLabels()  { return M.markerLabels; } // optional names for the step buttons (spec ui.stepChips)
};
```

<!-- lab:renderer-contract -->
- Define window.lab = { mount(root, params), update(params), destroy() }, plus a "duration" getter, seek(t) and a "markers" getter when anything plays over time.
- model(p) and check(p) already exist as globals. Call model(params) for every number you draw. Never re-implement or redefine model or check.
- The host owns the controls: do not create sliders, inputs or buttons for the params. update(params) redraws from new values without a reload and restarts any animation.
- The host owns playback: do not run your own clock, autoplay or replay button for the lesson's progress. seek(t) draws the exact state at playback time t (0 to duration), is cheap, and always draws the same picture for the same t; seek(duration) is a complete end state. A requestAnimationFrame loop is fine for continuous rendering (three.js, a p5 draw loop) as long as it draws the state the last seek set. markers returns the playback times where steps begin, which powers the host's previous and next step buttons. Lessons with nothing that changes over time omit duration and seek.
- Step-based lessons: seek(t) picks the step as Math.min(steps.length - 1, Math.floor(t / STEP)) and draws that step's state, so every time inside a slot shows the same picture. markers are the slot starts (0, STEP, 2*STEP, ...) and markerLabels names each one ("Step 1", "Step 2", or "Today 1", "Future 1"; labels ending in a number are grouped by the text before it). Speaker notes and captions refer to steps by the same names.
- root is an empty div filling the preview (position: relative). Size everything from root.clientWidth and root.clientHeight and handle resizing. A ResizeObserver callback must not re-render synchronously (defer with requestAnimationFrame), or the browser reports "ResizeObserver loop completed with undelivered notifications" as an error.
- No network requests, external images, fonts or tiles; libraries are already loaded. No alert, confirm or prompt.
- Anything the learner must read also exists as text: the host puts model(p).summary (a one-line string) in a live status line for screen readers, so give the model a summary; a value that matters only as pixels on a canvas is not accessible.
- destroy() removes everything you added: DOM, listeners, loops, timers, and GPU objects (dispose three.js geometries, materials, textures and the renderer; chart.destroy(); inst.remove(); Plotly.purge; root.unmount()).
- Under about 250 lines of plain modern JavaScript, no build step.
<!-- /lab -->

### Look

<!-- lab:look -->
- White background. Text #1d2433, muted #5b6475, lines #dbe0e8. Accent #2b59c3, highlight #c2410c, good #1f7a4d. Theme or series colours #2b59c3, #0f766e, #b4530f. Font system-ui, sans-serif.
- Title top-left (14px, weight 600) with a one-line subtitle that becomes the model's summary at the end of playback.
- Label things directly on the visual, with units on axes. Show the current control values and the key result on screen. Colour never carries meaning alone.
- Story versions follow the viewer's chosen look (Night sky, Studio, Blueprint, and for 2D also Slate, Graphite, Forest, Paper). 3D stories take colours, lighting and fonts from the kit: never set colours there. 2D stories are re-coloured at display time by matching the palette literals above, so use those exact hex values; a colour outside the palette is mapped by lightness and may look off.
<!-- /lab -->

### Phone

<!-- lab:phone -->
- Every version is tested at 420px wide. No horizontal overflow; text 11px or larger; labels may wrap or abbreviate; panels may stack, or drop to a count ("and 11 more").
- Inside a course embed a phone gives the visual about 480px of height. Never shrink the whole picture to fit a short root: drop what is secondary (a stats row, a note line, a transcript panel, scene decoration) and keep the picture, its labels and the caption at full size. A fixed wide scene needs a narrow counterpart, such as a vertical list of the same stations.
- Hover-only details do not work on touch: anything important goes in a visible label or a click.
- The lab's own preview is about 700×540. When a layout has to squeeze there, thin the labels rather than shrink the type: label only the items that differ from the group's own label, or every other item, and keep the rest in a tooltip and the caption.
<!-- /lab -->

### Reduced motion

The host opens animations at their final state when the operating system asks for reduced motion. Renderers need nothing special, as long as `seek(duration)` draws a complete end state.

---

## 6. Libraries

All libraries load from jsDelivr at pinned versions. The id is what goes in `recommended.library`, `alternative.library` and `build.mjs`.

This table is generated from `kit/libraries.json`, which is the single source for library ids, versions, load order and the notes the lab gives its code generator. Edit the JSON, then rebuild; do not edit the table by hand.

<!-- lab:libraries -->
| id | Library | View | Global | Purpose | Notes and traps |
| --- | --- | --- | --- | --- | --- |
| `p5` | p5.js | 2D | p5 | educational 2D animation | p5.js 2.4.0 is loaded as the global constructor p5. Use INSTANCE mode only: inst = new p5(s => { s.setup = ...; s.draw = ...; }, root). Size the canvas to root.clientWidth x root.clientHeight, resize in s.windowResized, and call inst.remove() in destroy(). setup() and the first draw() run just after mount() returns, not inside it, so keep the model and the time outside the sketch. Version 2 has no preload(): make setup async and await s.loadImage(...). textWidth() measures the visible ink and ignores spaces at either end; use s.fontWidth() to set one word after another. Curves use s.splineVertex() (curveVertex is gone) and s.bezierVertex(x, y) takes one point a call. s.mouseButton is an object: s.mouseButton.left. |
| `three` | three.js | 3D | ES module: import * as THREE from 'three' (window.THREE also set) | custom 3D | three.js r186. The code runs as an ES module after an import map: prefer import * as THREE from 'three'; import { OrbitControls } from 'three/addons/controls/OrbitControls.js'. A prelude module also defines window.THREE (including THREE.OrbitControls) and window.OrbitControls before your code runs. Append renderer.domElement to root, size it to root, cap pixel ratio at 2, use renderer.setAnimationLoop, handle resize with a ResizeObserver on root. Put text in an absolutely positioned HTML overlay div inside root. destroy() stops the loop, disposes controls, geometries, materials and the renderer, and empties root. |
| `chartjs` | Chart.js | 2D | Chart | standard charts | Chart.js 4.6.1 is loaded as the global Chart. Create a wrapper div (width/height 100%) with a canvas inside root; set responsive: true and maintainAspectRatio: false. update() changes chart.data / options and calls chart.update(); destroy() calls chart.destroy(). |
| `plotly` | Plotly.js | 2D/3D | Plotly | scientific plots, 3D surfaces | Plotly.js 4.4.0 is loaded as the global Plotly. Plot into a div filling root with Plotly.newPlot(div, data, layout, {responsive: true, displayModeBar: false}); if the lesson needs the mode bar, set displaylogo: false and showSendToCloud: false in its place, because version 4 shows a button that sends the chart to Plotly's site. update() uses Plotly.react; destroy() calls Plotly.purge(div). Titles are objects, title: {text, font, side}; a plain string, titlefont and transforms are gone, and so are heatmapgl and pointcloud (use heatmap and scattergl). Write colors as #hex or rgb()/rgba() with 0 to 255. Set the font color of text inside bars and cells yourself. No MathJax, no remote fonts or map tiles. |
| `d3` | D3 | 2D | d3 | custom data visualization: scales, axes, data joins and full control over every mark | D3 7.9.0 is loaded as the global d3 (no d3-cloud plugin here; use the wordcloud library for word clouds). Build one <svg> in root with d3.select(root).append('svg') sized to root; use d3 scales (scaleLinear, scaleBand, scaleTime), d3.axisBottom/axisLeft, data joins with selection.join(), and label marks directly. update() redraws from model(params). For seek(t), compute and draw the exact state at t; do not rely on running d3 transitions for lesson progress. destroy() removes the svg and any listeners. |
| `wordcloud` | Word cloud (D3 + d3-cloud) | 2D | d3, d3.layout.cloud | a word cloud of terms sized by importance and coloured by theme, D3 + d3-cloud | D3 7.9.0 (global d3) plus d3-cloud 1.2.9, which adds d3.layout.cloud(). Lay out once in mount(), update() and on resize, never in seek(): d3.layout.cloud().size([w, h]).words(terms.map(t => ({ text: t.text, src: t }))).padding(3).rotate(0).font(FONT).fontWeight(600).fontSize(d => scale(d.src.weight)).random(seededRandom).timeInterval(Infinity).on('end', words => { placed = words; }).start(). With timeInterval(Infinity) the 'end' event fires synchronously. d3-cloud overwrites the text, weight, size and position fields on each word object, so keep your data in d.src. Words that do not fit are dropped: compare placed.length with the input, retry with a smaller font scale, and say on screen if any are missing. Use a seeded random function (for example mulberry32) so the cloud does not reshuffle on every update. Draw with an svg <text text-anchor=middle> per placed word at translate(w/2 + d.x, h/2 + d.y) with font-size d.size. Keep rotate(0) so every word reads horizontally. seek(t) only changes opacity or colour, for example revealing words in rank order. |
| `d3sankey` | Sankey (D3 + d3-sankey) | 2D | d3, d3.sankey | flows that split and merge between stages, band width = amount: funnels, budgets, records, tokens or money moving between systems, D3 + d3-sankey | D3 7.9.0 (global d3) plus d3-sankey 0.12.3, whose UMD build adds d3.sankey(), d3.sankeyLinkHorizontal() and the aligns (d3.sankeyJustify, sankeyLeft, sankeyRight, sankeyCenter) to the global d3. Lay out in mount(), update() and on resize, never in seek(): G = d3.sankey().nodeId(d => d.id).nodeWidth(14).nodePadding(20).nodeSort(null).extent([[12, top], [w - 12, h - 12]])({ nodes: model.nodes.map(n => ({ ...n })), links: model.links.map(l => ({ ...l })) }). d3-sankey mutates what you pass: it replaces link.source/target ids with node objects and adds x0, x1, y0, y1, value, depth, layer and width, so always hand it fresh copies. nodeId(d => d.id) lets links name nodes by id instead of array index. nodeSort(null) keeps the model's order in every column; without it nodes are re-sorted by position and bands swap places when a slider moves. The default align (justify) moves every end node to the last column, so read columns from node.layer, not node.depth. Leave out zero-value links and nodes before layout, otherwise they still take a slot and padding, and say on screen what was dropped ("0 records"). Draw each link as a path with d = d3.sankeyLinkHorizontal(), fill none, stroke-width max(1, d.width), coloured by target, and each node as a rect; put labels right of the node in the left half and left of it in the right half, with a white halo (paint-order stroke) and the value in the label. Keep the node count under about 20 and labels short so a phone frame can hold it; at narrow widths drop the value from the labels. seek(t) only reveals and never relayouts: draw bands in stage by stage with stroke-dasharray = path length and stroke-dashoffset, fade nodes in as their bands arrive, or move particles along the link paths. Watch root with a ResizeObserver rather than the window resize event: the host adds rows after mount, which shrinks root. Do not name a top-level const top (it collides with window.top). |
| `reactflow` | React Flow | 2D | React, ReactDOM, ReactFlow.* | interactive process, workflow and architecture diagrams | React 18.3.1 (globals React, ReactDOM) and React Flow 12 (global namespace ReactFlow: ReactFlow.ReactFlow, ReactFlow.Background, ReactFlow.Controls, ReactFlow.MarkerType, ReactFlow.Position, ReactFlow.Handle). There is NO JSX compiler: use const h = React.createElement. Render with const r = ReactDOM.createRoot(root); give the ReactFlow element style {width:'100%', height:'100%'} and fitView. update() re-renders with new params; destroy() calls r.unmount(). The React Flow stylesheet is already loaded. fitView never zooms out past minZoom (0.5 by default), so a wide diagram is clipped on a phone: set minZoom: 0.2, and call fitView again after a resize. |
| `cytoscape` | Cytoscape.js | 2D | cytoscape | network graphs laid out automatically (routing, dependencies, social graphs), with algorithm state drawn on nodes and edges | Cytoscape.js 3.34.4 is loaded as the global cytoscape. It draws nodes, edges and their labels on a canvas, so put the values the learner must read in an HTML caption too. Create once in mount(): cy = cytoscape({container, elements, style, autoungrabify: true, autounselectify: true, userZoomingEnabled: false, userPanningEnabled: false, boxSelectionEnabled: false}), with the container a sized div filling root. Style with a stylesheet array of {selector, style} (node, edge, node.settled, edge.route...) and hex palette literals; label: 'data(label)' with text-wrap: 'wrap' for two-line labels, and text-background-color/-opacity so edge labels stay readable over lines. Use built-in layouts only (no extensions are loaded): breadthfirst with roots and directed: false puts one row per hop from the root, which suits search and shortest-path lessons; circle, concentric and grid are also stable; cose is random unless randomize: false. Every layout spreads nodes over the container's size at the moment it runs, so pass a fixed boundingBox ({x1: 0, y1: 0, w: 780, h: 460}) to get the same layout at every size, then cy.fit(undefined, 24). For hand-placed graphs, use layout 'preset' with positions from the model. Run the layout in mount(), and in update() only if the set of nodes or edges changed; a removed or failed link is a class (dashed line), not a re-layout, so nothing jumps. seek(t) restyles with cy.batch(() => { n.data('label', ...); n.toggleClass('settled', ...); }) and never runs a layout. Labels of two crossing edges overlap at their midpoints: slide each along its edge with text-margin-x/-y from data. ResizeObserver on the container calls cy.resize() and cy.fit(). destroy() disconnects the observer and calls cy.destroy(). See examples/routes_cytoscape.js. |
| `mermaid` | Mermaid | 2D | mermaid | sequence diagrams of messages between people and systems (auth handshakes, API calls, events), stepped one message at a time | Mermaid 12.2.0 is loaded as the global mermaid. Call mermaid.initialize({startOnLoad: false, securityLevel: 'strict', theme: 'base', themeVariables: {...}, sequence: {mirrorActors: false, showSequenceNumbers: true, useMaxWidth: false}}) once. Build the diagram text from model(params): 'sequenceDiagram', one 'participant ID as Label' (or 'actor') line per participant, then one 'FROM->>TO: text' line per step ('-->>' for a reply, '-x' or '--x' for a rejected call). Strip ';' and '#' from message text: Mermaid reads them as a line break and an entity. mermaid.render(uniqueId, text) returns a Promise of {svg}: use a new id per render, ignore results from stale renders, and push failures to window.__errors. Put the svg in a div filling root; set its style.maxWidth to 'none' (never clear the whole style attribute: from Mermaid 13 it carries the diagram's colors) and its width and height to 100% with preserveAspectRatio 'xMidYMin meet'. Each message renders as text.messageText, then its arrow (.messageLine0 solid, .messageLine1 dotted), then text.sequenceNumber, in step order, so index i of each list is step i. seek(t) stores t and restyles those elements (dim future steps, highlight the current one); it must also work before the first render resolves, so draw from the stored t once the svg arrives. Re-render on update() and only when the width crosses a narrow breakpoint (shorter participant labels below about 640 px), not on every resize. Put the current step's sentence in an HTML caption under the diagram. destroy() disconnects observers, invalidates pending renders and empties root. |
| `story` | Story (SVG + GSAP + icons) | 2D | gsap, lucide, labIcon() | animated explainer with people, agents, code windows, documents and scores, built from SVG, GSAP and icons; best for pipelines and processes told as a story | An animated explainer drawn in one SVG. GSAP 3.15 (global gsap) and Lucide 1.61 icons are loaded. labIcon(name, attrs) returns an <svg> icon element for a kebab-case Lucide name, for example 'user', 'users', 'bot', 'code', 'test-tube', 'search', 'bug', 'package', 'server', 'lock', 'shield-check', 'gauge', 'database', 'file-text', 'git-branch', 'refresh-cw', 'user-check', 'ticket', 'brain', 'wrench'; attrs such as {x, y, width, height, stroke}; append it inside your SVG. Build one <svg viewBox='0 0 1000 545' width='100%' height='100%'> in root. Draw people, agents, devices, code windows, documents and scores with icons and SVG shapes; no external images. Build ONE paused gsap.timeline() from model data: one scene group per step, shown with tl.set(group, {opacity: 1}, start) and hidden at its end, with tweens inside each scene. The duration getter returns the model's total; seek(t) calls tl.seek(t, false) and also sets step titles and highlight states directly from the current step, because tl.call callbacks do not reverse when scrubbing back. Set initial states with gsap.set before adding tweens. update() kills the timeline and rebuilds it. Use the palette hex values from the look rules exactly (ink #1d2433, muted #5b6475, line #dbe0e8, accent #2b59c3, highlight #c2410c, good #1f7a4d, #0f766e, #b4530f, white cards, light tints): the viewer's Look (Night sky, Studio, Blueprint) re-colours those literals at display time, so other colours will not follow the look. |
| `story3d` | 3D story (three.js) | 3D | Story3D | the same kind of story as a three.js scene with a camera that travels between steps; use when a spatial journey helps, otherwise prefer story | Build it with the Story3D kit, which is already loaded as the global Story3D (it brings three.js r186, props, camera flights, labels and exact seeking). Do not build your own three.js scene. Write a config(m) function that turns model(params) output into {title, summary, duration, stations, events, loops}. A station is {id, label, prop, icon?, values?, pages?, count?, locked?}; icon is an optional kebab-case Lucide icon name for the floating badge above the station (each prop has a sensible default). prop is one of: cards (tickets or items arrive), robot (an AI agent plans), monitor (a screen showing a title, typed code lines and a status sequence), magnifier (inspection that raises red flags or a green OK), servers (a package deploys to a target rack; a second rack is padlocked unless locked is false), chain (linked traceability), shield (governance; event mode observe or enforce), bars (scores from values 0-100, optional stacked pages), gate (approval gate with a person; event open true or false), pages (documents stack; count), database (a data store), people (a team; count), rocket (a launch). Pick the prop that best fits each step's meaning. An event is {station, start, dur, title, note, loop?, flags?, ok?, mode?, open?, screen?}, with start and dur in playback seconds, note one sentence under 110 characters, flags the number of red markers on a magnifier, ok true for a passing inspection, and screen {title, status: [{label, color}], typing, highlightLine} for a monitor. loops is [{from, to, label}] for rework arcs; set loop: true on events that travel them. Then: let story; window.lab = { get duration() { return story.duration; }, get markers() { return story.markers; }, seek(t) { story.seek(t); }, mount(root, p) { story = Story3D.mount(root, config(model(p))); }, update(p) { story.update(config(model(p))); }, destroy() { story.destroy(); } }. Colors, lighting and fonts come from the viewer's chosen look (Night sky, Studio or Blueprint), so never set colors or materials yourself. |
| `vegalite` | Vega-Lite | 2D | vega, vegaLite | declarative charts from inline data | Use the bounded chart importer for inline data. In trusted renderers use vegaLite.compile with model rows, then vega.parse and new vega.View with the SVG renderer. Call finalize() before replacement or teardown. Never pass unvalidated JSON to the compiler. |
| `echarts` | Apache ECharts | 2D | echarts | interactive drill-down and linked analytical charts | Initialize with the SVG renderer. Derive every view from the same selection, provide keyboard controls and reset, resize with the container and dispose on teardown. |
| `svg` | Plain SVG | 2D | DOM APIs only | plain SVG, no library, hand-built for full flexibility | No library. Build an <svg> with document.createElementNS('http://www.w3.org/2000/svg', ...) sized to root, use requestAnimationFrame for animation and cancel it in destroy(). |
<!-- /lab -->

### Default comparisons

When a drafted spec recommends the first library of a pair, the lab sets the second as the comparison and uses the pair's "what it teaches" line. Pairs may also name the form each side should take (the word-cloud pair asks for a ranked bar chart, not any chart). Generated from `kit/libraries.json` ("comparisons").

<!-- lab:comparisons -->
| Concept | Version A | Version B | What it teaches |
| --- | --- | --- | --- |
| Physical motion or simulation | p5.js | three.js | Whether depth adds useful information. |
| Hierarchy | Apache ECharts | D3 | Compare automatic treemap layout with custom subdivision and reconcile the same child totals. |
| Declarative chart | Vega-Lite | Chart.js | Compare field encodings with direct chart configuration on the same rows. |
| Business chart | Chart.js | D3 | Standard configuration versus custom control. |
| Process walkthrough | React Flow | Plain SVG | Convenience versus flexibility. |
| Vocabulary or key terms | Word cloud (D3 + d3-cloud) | Chart.js | Visual impact versus accurate comparison: can learners tell which term matters most? |
| Messages between systems | Mermaid | Story (SVG + GSAP + icons) | Precise notation versus a narrated story: can learners say who sent what to whom, and in what order? |
| Flows, funnels, budgets | Sankey (D3 + d3-sankey) | Chart.js | Flow versus totals: stacked bars give exact stage totals, but only the Sankey shows which part went where. |
| Graph algorithm on a network | Cytoscape.js | React Flow | Automatic layout versus a hand-placed map: does arranging nodes by hop count make the algorithm's choice easier to see than placing them where they are? |
<!-- /lab -->

Worked examples for each library are in `examples/` next to the toolkit (and under `items/` in the gallery source).

### Chart forms

A library is how a version is drawn; its **form** is what the picture is: a Gantt timeline, a swimlane, a heatmap. Every gallery version names its form in `meta.json` (`"form"`), the card and the version pane show it beside the library, **Get inspired** filters by it, and the code generator returns one for each version it writes. Use the names below so that the same picture is called the same thing everywhere; add a row here before using a new name (a unit test checks that every gallery form is in this table). Forms marked *planned* have a backlog item and no lesson yet.

<!-- lab:forms -->
| Form | Fits | Libraries | In the gallery |
| --- | --- | --- | --- |
| step-by-step story | a process or journey told one scene at a time with a narrator caption | story | agent pipeline, address change, identity resolution, data platform, where the records go, PHI, the data model comes alive, GitHub workflow, one claim four desks, agent loop, next token, OAuth sign-in, MCP tool call, bronze silver gold |
| 3D story | the same story as a camera journey between stations, when the spatial path helps | story3d | agent pipeline, lead to cash, address change, data platform |
| flow chart | every possible route through a process, with the route taken lit up | reactflow, svg | claims lifecycle, agent pipeline, lead to cash, from the lab to the gallery |
| swimlane | process steps in the lane of whoever acts, with hand-offs and waiting visible | svg, reactflow | claims lifecycle, one claim four desks, from the lab to the gallery |
| state diagram | lifecycle states, events and recovery paths | mermaid | provider directory delivery |
| dependency graph | upstream services and downstream dependencies | cytoscape | provider directory delivery |
| architecture diagram | layered systems and their integrations, as a design review draws them | reactflow, svg | address change, data platform |
| loop diagram | a cycle with its gates and exits | reactflow | agent loop |
| sequence diagram | messages between participants in time order, one numbered message lit per step | mermaid, svg | OAuth sign-in, MCP tool call |
| layered graph | nodes in columns by hop count or layer, with algorithm state on nodes and edges | cytoscape | fewest hops |
| network map | places or systems hand-placed where they are, with the links between them and the chosen route lit | reactflow | fewest hops |
| Gantt timeline | steps as bars on a time axis: where the minutes go, what waits on what | chartjs, plotly, d3, svg | GitHub workflow, one claim four desks, from the lab to the gallery |
| commit graph | branches as lanes and commits as dots, in time order | d3 | git branches |
| 3D commit graph | the same graph with branches at different depths | three | git branches |
| node-link graph | records or systems as nodes and relations as edges, forming clusters | d3 | identity resolution |
| network diagram | terms or systems joined by labelled relations that read as sentences | d3 | vocabulary network |
| ring network | systems on a ring with every integration drawn between them | d3 | spaghetti hub |
| arc diagram | links as arcs above a line of items, weight as thickness | d3 | attention |
| heatmap | a matrix of values shown by colour | svg, plotly, d3 | attention |
| highlight table | a grid of states by colour and word, for exposure, permission or coverage matrices | svg | PHI, MCP tool call, eval regression |
| line chart | a quantity over time or over a parameter, one line per series | chartjs, d3, plotly | regional hires, spaghetti hub, ticket backlog, model learning, fraud threshold, pendulum, collisions |
| ranked bar chart | items sorted by value, largest first | chartjs, d3 | key terms |
| grouped bar chart | two or more series side by side per category | chartjs | Simpson's paradox |
| annotated bar chart | bars that split, move and get captions as a story unfolds | d3 | Simpson's paradox |
| stacked bar chart | parts of a total per category | chartjs, plotly, svg | context window |
| Pareto chart | which few causes make up most of a total: bars from largest to smallest with a running share | svg | |
| waterfall chart | how rows add up to a total, and what is not accounted for | svg | |
| share of total | what part of one whole each row is, for up to eight rows | svg | |
| key numbers | a table's total, highest, lowest and range at a glance | svg | |
| bars side by side | one panel of bars per measure, each on its own scale, for the same rows | svg | |
| probability bars | one bar per candidate, the bars summing to one | chartjs | next token |
| loss curve | how an update changes the objective | svg, d3 | gradient descent |
| number line | direction and size of a change | svg | gradient descent |
| scatter with fit line | points, a fitted line and the residuals | svg, chartjs, p5 | model learning, regression outlier |
| strip plot | every case as a dot along one axis, split by class, with a threshold line | d3 | fraud threshold |
| scatter map | vectors flattened to a 2D map with distances drawn | d3 | RAG retrieval |
| 3D scatter | points in three dimensions, on a sphere or in space | three, plotly | RAG retrieval |
| word cloud | terms sized by importance | wordcloud | key terms |
| 3D word helix | terms on a turning helix, most important at the top | three | key terms |
| flashcards | one card at a time, in a chosen order | story | flashcards |
| card grid | every card at once, grouped or ordered | svg | flashcards, vocabulary glossary |
| queue simulation | arrivals, a waiting area and servers, animated | p5 | ticket backlog |
| stacked blocks | a budget filling toward a limit, block by block | p5 | context window |
| 2D simulation | motion drawn from the model's physics | p5 | projectile, rocket, pendulum, orbits, collisions |
| 3D simulation | the same motion with depth | three, plotly | projectile, orbits |
| Sankey | flows between stages, width as volume, drop-offs labelled | plotly, d3sankey, svg | where the records go, bronze silver gold |
| control chart | a metric over time with control limits and breaches marked | chartjs, plotly | is the agent healthy |
| distribution plot | a box, violin or ridge of a measure such as latency | plotly, d3 | is the agent healthy |
| slope chart | before and after for each item, as a line | d3, chartjs | before and after |
| dumbbell chart | two values per item on one scale joined by a line, such as before and after, when values tie and a slope chart would overlap | svg, d3 | eval regression |
| dot plot with ranges | an estimate per item with its uncertainty bar | d3, chartjs, svg | before and after |
| cohort chart | a measure by cohort over time, as a grid or stacked lines | svg, chartjs, d3 | before and after |
| ER diagram | objects and their relations in a data model | reactflow | the data model comes alive |
| org chart | a hierarchy of people or owners | reactflow, d3 | the data model comes alive |
| chord diagram | relations between items on a circle, width as volume | d3 | spaghetti hub |
| waterfall | how parts add up to a total, step by step | plotly, chartjs | GitHub workflow, context window |
| radar | several items scored on the same axes | chartjs, plotly | which option |
| parallel coordinates | items as lines across several axes | plotly, d3 | which option |
| bullet graph | a measure against a target and bands | d3, svg | which option |
| treemap | parts of a whole as nested rectangles | echarts, d3, plotly | migration errors |
| linked bar charts | a selection filters another measure | vegalite, echarts | migration errors |
| icicle | a hierarchy or trace as stacked bands | plotly, d3 | agent trace |
| Voronoi | nearest-neighbour regions around points | d3 | RAG retrieval |
| Venn diagram | overlapping sets | d3, svg | identity resolution |
| cumulative flow | stacked areas of work by state over time | vegalite, echarts, chartjs, plotly | ticket backlog |
| fishbone | causes grouped by category leading to an effect | svg, reactflow | is the agent healthy |
| journey map | a person's steps, touchpoints and feelings along a timeline | story, svg | address change |
| choropleth | areas shaded by a rate with a common denominator | d3 | regional rejections |
| ranked table | compare exact rates and their underlying counts | svg | regional rejections |
<!-- /lab -->

---

### Plan a contender

Run `node kit/compose.mjs --catalog` to check the allowed roles. Use `node kit/compose.mjs --file handoffs.json` to validate a separate design plan. The primary is a registered library ID. The optional layout, animation, supporting and style fields describe additional parts. Give contenders distinct IDs even when they use the same primary. For example, `{"id":"provider","primary":"story"}` selects the existing story preset.

Keep the composition on the lesson version alongside `lib` and `code`. Its primary must match the library. Use `--composition handoffs.json` when building with the toolkit. An existing output directory gives each contender its own file named by composition ID. In a composite, `window.lab = labViews(model, views)` provides an optional shared lifecycle. Each view mounts into a separate slot, draws from the shared snapshot, time and selection, and releases its resources on destroy. Run `node kit/build.mjs --lesson examples/flows-paired.lesson.json A paired.html` from the packaged skill folder to try it.

### Equations and illustrated steps

Use `{"id":"signed-step","primary":"svg","supporting":["katex"],"style":"rough"}` for a typeset equation and optional sketch. These entries load scripts. The renderer decides what to draw. Call `katex.render(tex, node, {output:"mathml", trust:false})` on model changes. This uses browser math layout without external styles or fonts. Provide a readable text summary as well.

Use `rough.svg(svg).path(pathData, {seed:26})` for a repeatable stroke. Use standard SVG for exact positions and tick labels. In the packaged `examples/descent.lesson.json`, compare the same arrow with the sketch enabled and disabled.

## 7. Build, check and verify

The toolkit (published as `kit/` beside the lab, and packed into the bake-off skill's folder by `npm run build:skill`) turns a spec and a renderer into a standalone page and tests it. It needs Node 18+ and, for verify, Playwright with Chromium.

```
node kit/check_spec.mjs spec.json
node kit/build.mjs spec.json a.js p5 studio a.html [--kit kit/story3d_kit.js] [--rfcss kit/reactflow.css] [--cdn URL]
node kit/verify.mjs shots/ a.html b.html [--audit]
```

**check_spec** compiles the model and check, runs them at the defaults and at every control's min and max, and exits 1 on any issue: a failing check anywhere, empty, single-entry or NaN data at the defaults, NaN or no data at an extreme, or `expectAtDefaults` false. Empty or single-entry data at an extreme is a `warning` (an edge value may legitimately produce none); read the warnings and decide. Never hand a failing spec to a renderer, human or agent.

**build** needs `--kit` for story3d and `--rfcss` for reactflow. `--cdn` points at a mirror for offline work. `--course` wraps the visual as a lesson page (title, objective, predict prompt, check line, explain prompt, assumptions and units), the same page the lab's **Export for course** writes.

**verify** opens each page in headless Chromium and prints one JSON line per page: `pass`, `errors`, `check`, `timeline`, `blank` (a screenshot with fewer than four colours), `overflow` (horizontal scroll at phone width), `embedClipped` (the page scrolls inside the course's embed frame on a 390px phone or in a 560px slide column; `null` for `--course` pages, which are not embed-tested; `embeds` says which of `embedPhone` and `embedColumn` scrolled), `deadBar` (the play bar is showing but the page has no `seek`, so Play does nothing), `status` (the text status line), `extremes` (for up to four controls, the check result and status at the control's min and max), and the paths of its screenshots (`t00`, `t35`, `t70`, `t100`, `phone`, each control at its min and max as `x-<param>-min/max`, and the two embeds; with `ui.choiceButtons` the min and max are the first and last button). `pass` is false on errors (Chromium's benign "ResizeObserver loop" warning is ignored), a failed check, a dead play bar, a blank, overflow or a clipped embed, and the script exits 1 when any page fails. A lesson is done when every version passes at the defaults **and** with every control at its min and max, and someone has looked at the screenshots. Verify catches errors and blanks; it cannot see an overlapping label or a misleading picture.

The standalone page has its own sliders and transport bar. Embed it with this rule, which gives a lab the height it needs (about 680px) whatever the column width; the bake-off skill and verify use the same rule:

```html
<style>.lab-embed{display:block;width:100%;aspect-ratio:16/10;min-height:680px;max-height:85vh;border:0}</style>
<iframe class="lab-embed" sandbox="allow-scripts" title="Rocket liftoff and escape" srcdoc="…the file's HTML, attribute-escaped…"></iframe>
```

`src="a.html"` works too when the file is hosted beside the course page. A bare `aspect-ratio:16/10` without the minimum height gives about 220px on a phone, which clips the controls. With `--course` the output is a complete lesson page instead; give it its own frame of 800–1000px as the README's course section describes.

`--offline` puts the library files inside the page (`kit/offline.js`), so it opens with no internet: read from `--libdir` (a folder laid out like the CDN) or downloaded from the CDN at build time. Expect 0.3 to 6 MB per page (Mermaid is the largest).

In a slide deck, mark every slide that holds a live visual: an "Interactive" badge on the slide, a legend on the agenda, and speaker notes that say what to do ("press Play and pause at Step 2", "drag Engine thrust to 20"). Put a static fallback slide right after it (the key state as a table, cards or a screenshot) for PDF export, printouts and blocked iframes.

---

## 8. Lesson files

The lab's **Export lesson** writes `{ visualizationLab: 1, exportedAt, title, lesson: { goal, view, libChoice, spec, versions, chat, theme, sync, scores, rubricVersion, contenderScores } }`. `spec` is the section 2 object with `modelCode` and `checkCode` inline; each version is `{ id, lib, code, explanation, caveats, handEdited }` with `id` one of A to F; `scores` is `null` or `{ A: { teach, faithful, clarity, interaction, accessibility, visual, performance, simplicity, why, by }, … }` with 1–5 per criterion, `why` one sentence and `by` either `claude` or `designer` (the bake-off judge's rubric; the lab drops a version's scores whenever its code changes). Optional `composition.id` provides a stable key for `contenderScores`. Legacy entries use the slot ID. Older unversioned scores retain their six criteria. The same shape, minus the wrapper, is what the gallery stores per lesson, so a gallery item's `spec.json` plus its renderers can be assembled into an importable file, and an exported file can be split into an item folder.

## 9. Adding a lesson to the gallery

Gallery lessons live in the lab's source under `gallery/items/<slug>/`:

```
spec.json      as in section 2
a.js, b.js     renderers (c.js optional)
meta.json      card text and version notes
shots/         verify screenshots
```

`meta.json`:

```json
{
  "slug": "ticket-backlog",
  "category": "Data stories",
  "title": "Why a support backlog explodes",
  "goal": "Explain why a support backlog explodes when tickets arrive faster than agents can resolve them, and how one extra agent changes it.",
  "a": { "lib": "p5",      "form": "queue simulation", "explanation": "3 to 5 sentences: how it works and what the library contributes, honest about weaknesses.", "caveats": ["…"] },
  "b": { "lib": "chartjs", "form": "line chart",       "explanation": "…", "caveats": [] }
}
```

- `goal` is the prompt a designer would type. It is what **Use this prompt** copies into the goal box.
- `form` is the chart form of the version, one name from the *Chart forms* table in section 6. It shows on the card beside the library and drives the **Chart form** filter.
- `category` is one of: Vocabulary, Enterprise process, Enterprise architecture, Data stories, ML and LLM, Math. A new category needs adding to `GAL_CATS` in the page.
- `explanation` is shown on the How it works tab. Say what the version does badly as well as well; the comparison depends on it.

The gallery file `gallery/data.js` and the thumbnails in `gallery/thumbs/` are generated from the item folders: the card thumbnail is the `t100` screenshot of version A, cropped to the visual and saved as a 560×311 JPEG. The page loads `gallery/data.js` only when Get inspired opens, so adding lessons does not slow the lab down.

The bake-off skill produces the same folder shape (`spec.json`, candidates, screenshots, a scorecard), so a lesson it builds can go straight into the gallery once its scorecard notes become the `explanation` and `caveats`.

---

## 10. Review checklist

Before a lesson ships, someone checks:

- [ ] The objective is one sentence from the learner's side, and the defaults show it.
- [ ] Every simplification and every illustrative number is in `assumptions`.
- [ ] The check tests the claim, holds at every control's min and max and at any mix of them (a learner can set several controls at once; `test/unit/specs.test.mjs` sweeps every gallery lesson), and would fail if the model were wrong.
- [ ] No renderer computes a value the model could return.
- [ ] No renderer creates inputs or runs its own clock for lesson progress.
- [ ] `seek(t)` draws the same picture for the same `t`, and `seek(duration)` is a complete end state.
- [ ] Nothing is loaded from the network; `destroy()` leaves `root` empty and no loops running.
- [ ] Verify passes (exit 0) at defaults, min and max: no errors, check passing, not blank, no phone overflow, not clipped in the embed; the screenshots look right at desktop, at phone width, in both embeds and at each control's extremes (`x-*`).
- [ ] The model returns a one-line `summary` (and `steps` when it plays in steps), so the status line and the text version read sensibly with the controls at any value.
- [ ] A page with nothing to play shows no play bar; a step-based page names its steps (`markerLabels`), and the step buttons wrap on a phone.
- [ ] Nothing important is hover-only; colour never carries meaning alone.
- [ ] The explanation says what the version does badly, not only well.
- [ ] Names, people, companies and amounts are fictional or clearly labelled.

---

## 11. A worked example

The **Key terms of agentic AI** lesson (`examples/terms.spec.json`, `terms_cloud.js`, `terms_ranked.js`, `terms_helix.js`) is the shortest complete lesson and a good one to copy.

- **The model** holds 20 terms with an illustrative weight and a theme, sorts them by weight, takes the top `topN`, marks the ones in the highlighted theme, and gives each a `revealAt` time so playback reveals terms in rank order. It returns `terms`, `groups`, `duration`, `markers` and a `summary`.
- **The check** confirms every term appears once, in weight order, that the count matches the slider, and that only the chosen theme is highlighted. It holds at 6 terms and at 20.
- **The word cloud renderer** lays out once per update with a seeded random source, so the cloud does not reshuffle. `seek(t)` only changes opacity: words fade in at their `revealAt`. If words do not fit, it shrinks the fonts and says how many were dropped.
- **The ranked chart** draws the same terms as bars, revealed in the same order, so the two versions line up step for step.
- **The helix** places the same terms on a turning 3D helix. Its explanation says plainly that depth adds no information here, which is the point of including it.

Three renderers, one model, one check, and a comparison line that asks the only question that matters: can learners tell which term matters most?

---

## 12. How the single source works

| What | Lives in | Used by |
| --- | --- | --- |
| Spec, model, check, renderer, look and phone rules | the marked blocks in this file (sections 2 to 5) | the lab's Draft spec and Generate prompts, the bake-off skill's builder brief, human authors |
| Library ids, versions, load order, globals, purpose, notes, runtime description | `kit/libraries.json` | the lab's library picker and prompts, `kit/build.mjs`, the table in section 6 |
| Default comparisons (pairs, what they teach, the form each side takes) | `kit/libraries.json` ("comparisons") | the lab's `PAIRS`, the spec prompt, the comparison banner, and the tables in README and section 6 |

Rebuilding the page copies the marked blocks into the prompts and regenerates the section 6 table, so a rule changed here changes what the generator is told. Edit the rules in this file or the JSON, never in the page.

## Declarative chart input

For a single nominal category and quantitative measure, start with [the weekly handoffs example](examples/flows/weekly.chart.json). Save your data as a bounded `.chart.json` file. Run `node kit/chart.mjs input.chart.json > comparison.lesson.json` to generate three versions. Zero exit status indicates successful conversion. Build with `kit/build.mjs --lesson` using A for Chart.js, B for Vega-Lite or C for D3. See the [chart contract](docs/v0.22.md) for limits, verification and offline exports.

The same command draws four diagrams when the input has a `kind`: `flow` ([amounts](examples/flows/amounts.chart.json)), `sequence` ([signin](examples/flows/signin.chart.json)), `architecture` ([systems](examples/flows/systems.chart.json)) and `timeline` ([plan](examples/flows/plan.chart.json)). Each becomes a lesson with one plain SVG version, a check that recomputes the picture another way, and one control that highlights a part. The Studio builds the same inputs from a pasted table: see [diagrams from your own table](docs/v0.31.md).

## Routing a diagram with ELK.js

For an architecture diagram use a composition with `primary: "reactflow"` and `layout: "elkjs"`. Assign stable identifiers to each port and use those identifiers on both ELK edges and React Flow handles. Draw the edge sections and bends returned by ELK. Use one coordinate system for nodes, ports and paths. Discard stale asynchronous layout results after teardown. See [provider delivery](docs/v0.23.md) for the comparison and offline commands.
