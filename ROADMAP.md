# Visualization Lab roadmap · 0.18–0.30

**Goal** • Given a learning objective, recommend a visual approach, build comparable working examples, and show why the winner helps a learner answer the question.

This is a proposed sequence, not a release log. Use two-part milestone names here and keep normal package versions such as `0.18.0`. The sequence ends at **0.30**. Patch releases remain available for fixes. See [the backlog](BACKLOG.md) for individual tasks and [the changelog](CHANGELOG.md) for shipped work.

## Starting point

The [0.16 engine](docs/v0.16.md) ranks visual forms. [PR #5](https://github.com/venkatviswa/visualization-lab/pull/5) supplies the 0.17 work used by this plan, including five read-only MCP tools, optional local Ollama embeddings, hybrid ranking and a 200-prompt baseline. Confirm that work is merged before starting 0.18. The baseline measures keyword retrieval. Granite quality still needs a real model run.

The [existing skill](docs/SKILL.lesson-visual-bakeoff.md) already runs three builders, verifies their output, asks an independent judge to score it and polishes the winner. Quick mode builds one visual. The [builder](kit/build.mjs) accepts one catalog ID per version. Story, Story3D, D3 Sankey and Word Cloud already bundle multiple components behind one ID. The next step is to let authors compose approved parts and compare two designs that share a renderer.

| Baseline | Coverage |
| --- | --- |
| [Catalog](kit/libraries.json) | 13 rendering options, 7 curated comparisons and 8 default contender groups |
| [Gallery](gallery/gallery.json) | 38 lessons, 90 implementations and 49 of 57 named forms |
| Least represented | One implementation each for Mermaid, Cytoscape.js, D3 Sankey and Word Cloud |

## Release sequence

Each row defines one deliverable and the evidence needed to close it. The first four releases use the current catalog so that composition can be tested before expanding dependencies.

| Milestone | Deliverable | Ready when |
| --- | --- | --- |
| **0.18** | Composition schema and capability catalog | A legacy library ID and its equivalent preset resolve to the same plan. Invalid roles, unknown IDs and incompatible dimensions give actionable errors. |
| **0.19** | Dependency resolution and rendering | The CLI, preview, offline export and packaged skill resolve the same ordered assets. Two contenders can use the same primary renderer without overwriting files. |
| **0.20** | Composite bake-off and shared scoring | Run the four modes below. The lab and skill use the same rubric. A simple eligible design can win against a composite. |
| **0.21** | Read-only MCP planning and intent expansion | Four planning tools pass discovery and invocation tests alongside the existing five. All 16 intents work through CLI and MCP. The skill still works without a server. |
| **0.22** | Vega-Lite and declarative specifications | Compare a common dataset in Chart.js, Vega-Lite and D3. Validate a bounded inline-data specification and reject external sources before rendering. |
| **0.23** | ELK.js layouts and diagram coverage | A React Flow architecture lesson routes edges through explicit ports. Demonstrate a Mermaid state diagram and a Cytoscape dependency graph with the existing renderers. |
| **0.24** | Apache ECharts and analytical exploration | Compare a hierarchical drill-down with D3 and a linked analytical view with Vega-Lite. Verify selections, totals and reset behavior. |
| **0.25** | Offline geography | Compare a bundled boundary map with a ranked table using identical regional rates. Add Leaflet only if pan, zoom or selectable layers improve the task over the existing stack. |
| **0.26** | Equations and illustrated teaching | Render an equation with KaTeX and keep values synchronized with controls. Test Rough.js as an optional style against plain SVG. Ship the style only if legibility holds. |
| **0.27** | Gallery coverage and skill examples | Demonstrate the eight missing forms below, give each underrepresented option a second example and include worked composite examples in the standalone archive. |
| **0.28** | Verification and comparative evaluation | Run the legacy gallery, offline archive, browser accessibility checks, generation checks and expanded retrieval benchmark. Publish measured trade-offs and list unavailable runs. |
| **0.29** | Installable local MCP package | Test a packed tarball in a clean directory without a checkout. Verify stdio, all tools, bundled catalog and gallery metadata, optional model fallback and documented client configurations before npm publication. |
| **0.30** | Remote MCP pilot and end-to-end teaching workflow | A remote client obtains a validated plan over Streamable HTTP. A local host builds, verifies and scores the lesson and returns a course-ready artifact. Confirm parity with local planning and document access controls and costs. |

**Why packaging moves to 0.29.** Shipping a public package at 0.18 would freeze the current single-ID assumptions before the schema and tool responses settle. Local checkout installation remains usable throughout. A release candidate can be packed and tested earlier.

## How compositions work

One contender represents a teaching approach. Give it a stable ID, a named form, an interaction strategy, one primary renderer and optional compatible parts. This example targets 0.23.

```json
{
  "schemaVersion": 1,
  "id": "handoffs",
  "form": "architecture diagram",
  "strategy": "Select a system to highlight its upstream and downstream handoffs",
  "primary": "reactflow",
  "layout": "elkjs",
  "animation": "gsap",
  "supporting": ["lucide"],
  "style": "default",
  "constraints": { "dimension": "2D", "offline": true, "accessible": true }
}
```

- **Catalog.** Separate primary renderers, layout engines, animation, supporting views or notation, and styling. Keep one source for approved IDs, asset versions, dependencies, conflicts, dimensions, required browser features, redistribution terms, fallback and examples. Generate skill tables and browser metadata from it. Do not enumerate every possible combination.
- **Resolver.** Expand presets, deduplicate shared dependencies and order scripts, modules, CSS, fonts, icons and workers. Reject cycles, version conflicts, duplicate ownership of a drawing surface and unavailable offline assets. Give every view one shared model, clock, selection state and reset path.
- **Compatibility.** Preserve single-ID builds, existing lesson imports, the 90 original implementations and the masterclass handoff. Key filenames, scorecards, winner and runner-up by contender ID. Retain the legacy library field for old readers. Round-trip both formats in tests.
- **Entry criteria for new dependencies.** Show a learner task the existing options handle poorly. Check license, attribution, pinned mirror, offline packaging, payload, startup cost, accessible text, keyboard interaction and mobile layout. Include authoring notes, a worked example, toolkit tests and a gallery regression run. Keep major-version upgrades separate.

## Bake-off modes and judging

| Mode | Comparison |
| --- | --- |
| Quick | One verified visual, no competition or judge. Works without parallel agents. |
| Solo | Three registered presets under the existing contract. Useful for controlled renderer comparisons. |
| Composite | Three distinct approaches using compatible parts. Explain the teaching purpose of each additional part. |
| Hybrid | At least one simple baseline and one composite. Make this the default only after the 0.28 review. |

Keep Solo as the compatibility default until then. Hybrid bake-off and hybrid semantic retrieval are separate settings. For a competition use one objective, dataset, assumptions, controls, learner prompts and correctness check. Include at least one 2D option. Record rejected candidates and reasons. With fewer than two eligible results, report no contest.

**Eligibility before scoring.** Verify model fidelity, controls at extremes, synchronized animation, phone and desktop screenshots, keyboard use, text equivalents, reduced motion, runtime errors and requested offline behavior. Record size and timing. Show an independent judge the evidence and summaries without builder identities or code.

**Proposed 0.20 rubric.** Score each dimension from 1 to 5. Keep the browser rubric, skill instructions and scorecard tests synchronized. Version the rubric so historical scores remain interpretable.

| Criterion | Weight |
| --- | ---: |
| Teaches the objective | 30% |
| Faithful to the model | 20% |
| Clarity | 15% |
| Interaction value | 10% |
| Accessibility | 10% |
| Visual quality | 5% |
| Performance | 5% |
| Simplicity | 5% |

Break ties in favor of the simpler approach, then 2D. Polish once and reverify. Hand over the HTML, lesson JSON, resolved composition, verification evidence, scorecard, rationale and course embed. Keep the standalone skill usable without MCP.

## Planning and retrieval

Keep the original five tools and their single-ID responses compatible. Add four read-only tools at 0.21.

| Tool | Input and output |
| --- | --- |
| `recommend_composition` | Goal, audience and constraints → ranked supported compositions with rationale and alternatives |
| `validate_composition` | Proposed composition → resolved assets, incompatibilities, missing capabilities and fixes |
| `plan_bakeoff` | Teaching spec, mode and constraints → distinct contender briefs, common checks and judging criteria |
| `get_composition_examples` | Form or component IDs → verified gallery examples and source references |

The assistant or standalone skill coordinates builders and the judge. Keep arbitrary code execution, filesystem writes and publication outside the planning tools. For 0.30, use bounded validated data and an isolated local build. Do not forward prompts to a private Ollama endpoint from a remote service.

Keep the eight existing intents (process, protocol, physics, math, algorithm, trend, volume and terms). Add the following with explicit overrides, keyword rules, semantic descriptions and labeled evaluation prompts. Prefer an available fallback while an optional integration is pending.

| New intent | Existing starting point | Later candidate |
| --- | --- | --- |
| Hierarchy | D3 or Plotly | ECharts |
| Geospatial | D3 with bundled boundaries | Leaflet |
| Statistical analysis | Plotly or D3 | Vega-Lite |
| Architecture | React Flow or Story | React Flow with ELK.js |
| Temporal planning | Chart.js Gantt | vis-timeline if interactive scheduling warrants it |
| Decision logic | React Flow or SVG | DMN if formal rules are needed |
| State transitions | Mermaid after adapter verification, or SVG | Animated step highlighting |
| Multivariate exploration | Plotly or D3 | Vega-Lite or ECharts |

Preserve the original 200-prompt benchmark and add a separately reported extension for the new intents, competing interpretations, incompatible requests and abstention. Compare keyword, semantic and hybrid runs on identical inputs. Record model identity, thresholds, top-1, recall@3, MRR, abstention, latency and memory. Never score fallback as semantic success. Evaluate teaching quality separately from retrieval accuracy.

## Gallery work and deferred decisions

Use the following cross-library trials to test whether learners can explain a result.

| Lesson and shared question | Three approaches |
| --- | --- |
| Provider migration • Where did the missing records go? | React Flow with ELK and icons, animated D3 Sankey, Story with Chart.js counters. Reconcile the same synthetic source and target totals. |
| Gradient descent • Why does the next step overshoot? | Plotly with KaTeX, p5 with KaTeX, D3 with GSAP. Share the loss function and learning rate. |
| Retrieval • Why did this passage rank first? | Three.js with KaTeX, React Flow with ELK, Story with D3. Use identical vectors and scores. |

Close the eight form gaps with a treemap and icicle of an agent trace, Voronoi regions for nearest neighbors, a Venn diagram for identity overlap, cumulative flow for a ticket queue, a fishbone for an incident, a journey map for an address change and a choropleth of provider coverage. Give Word Cloud a ranked-bar comparison and D3 Sankey a second flow lesson. Preserve the vocabulary priorities and physics pause in the backlog.

**Evaluate only when a lesson requires it.** Consider bpmn-js and dmn-js for formal process and decision interchange after reviewing watermark obligations. Consider Observable Plot for statistical authoring, MapLibre and deck.gl for advanced maps, vis-timeline for scheduling, Sigma.js for large graphs, Excalidraw for editable whiteboards, Matter.js for collision physics, JSXGraph for interactive geometry and VexFlow for notation. Defer CAD and other specialized renderers until there is a concrete lesson and an export strategy.
