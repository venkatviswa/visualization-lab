# Visualization Lab roadmap · 0.16–0.41

**Updated December 26, 2026 · Working version 0.37.1 · 0.32, 0.35 and 0.36 in progress until people have tested them · 0.38 is next, then 0.39, 0.40 and 0.41**

The goal is to turn a learning objective into comparable, working visualizations and explain which design teaches it best. The [backlog](BACKLOG.md) tracks tasks. The [changelog](CHANGELOG.md) records changes by version.

## Release tracker

**Merged** means the PR landed on main. **Implemented** means the feature is in the working branch and still awaits merge. **In progress** means work has started. **Planned** means work remains. Deployment is tracked separately in [GitHub Actions](https://github.com/venkatviswa/visualization-lab/actions).

| Version | Status | Delivery | Evidence |
| --- | --- | --- | --- |
| 0.16 | Merged | Offline recommender | [Guide](docs/v0.16.md) · [#4](https://github.com/venkatviswa/visualization-lab/pull/4) |
| 0.17 | Merged | Local MCP, optional Ollama and hybrid retrieval through 0.17.2 | [Guide](docs/v0.17.md) · [#5](https://github.com/venkatviswa/visualization-lab/pull/5) |
| 0.18 | Merged | Composition schema and capability catalog | [Guide](docs/v0.18.md) · [#7](https://github.com/venkatviswa/visualization-lab/pull/7), merged with [#15](https://github.com/venkatviswa/visualization-lab/pull/15) |
| 0.19 | Merged | Dependency resolution and rendering | [Guide](docs/v0.19.md) · [#8](https://github.com/venkatviswa/visualization-lab/pull/8) |
| 0.20 | Merged | Composite bake-off and shared scoring | [Guide](docs/v0.20.md) · [#9](https://github.com/venkatviswa/visualization-lab/pull/9), merged with [#15](https://github.com/venkatviswa/visualization-lab/pull/15) |
| 0.21 | Merged | Read-only MCP planning and intent expansion | [Guide](docs/v0.21.md) · [#10](https://github.com/venkatviswa/visualization-lab/pull/10), merged with [#15](https://github.com/venkatviswa/visualization-lab/pull/15) |
| 0.22 | Merged | Vega-Lite and declarative specifications | [Guide](docs/v0.22.md) · [#11](https://github.com/venkatviswa/visualization-lab/pull/11), merged with [#15](https://github.com/venkatviswa/visualization-lab/pull/15) |
| 0.23 | Merged | ELK.js layouts and diagram coverage | [Guide](docs/v0.23.md) · [#12](https://github.com/venkatviswa/visualization-lab/pull/12), merged with [#15](https://github.com/venkatviswa/visualization-lab/pull/15) |
| 0.24 | Merged | Apache ECharts and analytical exploration | [Guide](docs/v0.24.md) · [#13](https://github.com/venkatviswa/visualization-lab/pull/13), merged with [#15](https://github.com/venkatviswa/visualization-lab/pull/15) |
| 0.25 | Merged | Offline geography | [Guide](docs/v0.25.md) · [#14](https://github.com/venkatviswa/visualization-lab/pull/14), merged with [#15](https://github.com/venkatviswa/visualization-lab/pull/15) |
| 0.26 | Merged | KaTeX and optional Rough.js styling | [Guide](docs/v0.26.md) · [#15](https://github.com/venkatviswa/visualization-lab/pull/15) |
| 0.27 | Merged | Six missing forms, second examples and packaged composites | [Guide](docs/v0.27.md) · [#16](https://github.com/venkatviswa/visualization-lab/pull/16) |
| 0.28 | Implemented | Verification and evaluation, the machine-measured part | [Guide](docs/v0.28.md) |
| 0.29 | Implemented | Visualization Studio, run from a checkout | [Guide](docs/v0.29.md) |
| 0.30 | Implemented | Installable local package: the MCP server and the Studio, with a tool that opens the Studio | [Guide](docs/v0.30.md) |
| 0.31 | Implemented | Direct builders: your own data in more forms, with no model; a view-only comparison inside the chat | [Guide](docs/v0.31.md) |
| 0.32 | In progress | Studio round two: user test and real-reviewer judging. The blind scoring, its report and the facilitator script are built; the sessions need people | [Guide](docs/v0.32.md) |
| 0.33 | Implemented | Outputs and hand-offs: a slide with a link, a course bundle and a shared gallery folder, each saved from the revision on screen | [Guide](docs/v0.33.md) |
| 0.34 | Implemented | Remote planning pilot: the planning tools over Streamable HTTP with tokens and limits, and a local host that builds, checks and scores the plan. Hosting is the owner's call | [Guide](docs/v0.34.md) |
| 0.35 | In progress | 1.0 candidate: p5 and Plotly upgraded and three majors held, contracts frozen, clearer text versions, documentation. The full gallery run and the screen-reader walkthrough remain | [Guide](docs/v0.35.md) |
| 0.36 | In progress | Lessons that travel: MCP tool calling, medallion layers and evals in the gallery; a link that opens one lesson or one version; an image or a short clip saved from a version | [Backlog](BACKLOG.md#milestone-checklist) |
| 0.37 | Implemented | Direct mode from your own table: several real pictures of the same numbers, and a choice of the columns to draw. 0.37.1 checks the table's own total in every column, down to one record | [Guide](docs/v0.37.md) · [0.37.1](docs/v0.37.1.md) |
| 0.38 | Planned | An independent check from the pasted table to the finished picture: reading, grouping, arithmetic, the values shown, and whether all versions agree. A small report says Verified, Warning or Failed for each measure | [Backlog](BACKLOG.md#milestone-checklist) |
| 0.39 | Planned | Easier to install, on Windows too: one `npx` command, a guided setup for the MCP server, and Direct mode without Claude Code | [Backlog](BACKLOG.md#milestone-checklist) |
| 0.40 | Planned | Larger tables, prepared on your computer: filter, group, calculated columns, weighted averages and ratios of sums. The picture stays small | [Backlog](BACKLOG.md#milestone-checklist) |
| 0.41 | Planned | Why this picture: the reason each form is offered, and why the others are not | [Backlog](BACKLOG.md#milestone-checklist) |

Merge status is as GitHub records it on December 20, 2026. 0.18 and 0.20 to 0.25 were reviewed as their own pull requests (#7 and #9 to #14); those were closed when the whole stack reached `main` in #15.

**Current coverage** includes 15 primary renderers, 16 recommendation intents, eleven MCP tools and 45 gallery lessons with 115 implementations. ELK.js is an optional layout engine for React Flow. Mermaid, Cytoscape, Vega-Lite and ECharts each have a second gallery example, and Word Cloud has a gallery lesson beside the built-in one.

**Open verification.** 0.28 measured what a machine can: every gallery version at its defaults and extremes, offline, and under an accessibility audit, plus the keyword retrieval benchmark ([results](docs/v0.28.md)). **Three checks need a person and are still open:** the 0.32 user test with three people, the 0.35 walkthrough with a real screen-reader user, and opening the files 0.36 exports by hand (image, clip and shared link). Three runs are built and waiting on something this repository does not hold: the generation check needs a model key, the fill check (0.31) needs live Claude, and semantic and hybrid retrieval need a local embedding model. What needs people (independent judging with real reviewers, the user test) is 0.32, where the Studio is the instrument for running it. Live embedding comparisons need a local model and are reported when one is available. The [Studio](BACKLOG.md#visualization-studio) is 0.29; its tasks and open decisions are in the backlog.

## Order and gates

The order after 0.28 was set on December 20, 2026: the Studio first, then one package that carries it, then the work that makes each mode stronger, then the work that needs other people.

- **0.28 depended on nothing** and ran while the Studio mockups were reviewed. Its keyword benchmark bears on 0.29: Direct mode ranks forms with the same keyword match, which reads a request that names its form and misses one that describes it in other words.
- **0.29 followed the mockups agreed on December 21, 2026.** The Studio reaches Claude through the Claude Code sign-in on the machine, or an API key when there is none.
- **0.30's npm publication waits on the owner's call** about passing on GSAP, p5 and ELK. A tarball can be packed and tested before that. The package itself carries no library file: `setup` and the Studio fetch them to the computer that uses them.
- **0.30 has an MCP tool that opens the Studio**, agreed on December 21, 2026. It returns a local address, so it works in every client. A view-only comparison inside the chat (an MCP App) followed in 0.31, agreed on December 23, 2026.
- **0.31 followed the package** because Direct mode built only a bar, line or dot chart from a user's table; the builders are what make it useful alone. One run in it still waits for live Claude: what filling in data costs, and how often it passes, against drawing code.
- **0.32 needs three people and two or more reviewers.** It is scheduled after the builders so testers meet both modes at their intended reach.
- **0.34 pays off once other people use the tool**, so it follows the user test and the hand-offs.

- **0.35 takes a new major version only when saved lessons keep working.** That let p5 and Plotly in and held Mermaid 13, d3-cloud 2 and React Flow 13, each with its reason in the [guide](docs/v0.35.md#why-three-are-held). The owner can overrule it for any of them.
- **0.36 was agreed on December 26, 2026**, with the MCP lesson first. It adds no library, no MCP tool and no change to a frozen contract, so it can ship before or after the open 0.32 and 0.35 sessions.
- **0.36.1, 0.37, 0.38 and 0.39 come from an outside review of 0.36**, ordered on December 26, 2026. The numbers come first (0.36.1), because every later picture and check stands on them. The independent check (0.38) follows the new pictures, so it covers them.
- **0.37.1, 0.40 and 0.41 come from the review of 0.37**, on December 26, 2026, which also widened 0.38. The two wrong totals it found were fixed first (0.37.1). 0.38 stays next, because it is the check that would have caught them. 0.39 comes before new features, so that more people can try what is there. 0.40 comes before quizzes and courses, because most real tables need preparing and a weighted average cannot be had without it.
- **0.39 can be built before the npm decision**, but the one command needs the package on npm, and publishing still waits for the owner (see 0.30). Desktop installers for Mac and Windows are not scheduled. They follow if people ask.
- **Not scheduled:** course authoring, quizzes, an instructor view, distribution inside a company and an optional color theme by meaning. The list is in the [backlog](BACKLOG.md#milestone-checklist).

**Gallery lessons are a standing track, not a milestone**: two or three a release, vocabulary first, then the topics with no lesson yet. Physics stays paused. The list is in the [backlog](BACKLOG.md#gallery-balance).

## Acceptance criteria

| Milestone | Completion check |
| --- | --- |
| 0.18 | A legacy library ID and its equivalent preset resolve to the same plan. Invalid roles, unknown IDs and incompatible dimensions give actionable errors. |
| 0.19 | The CLI, preview, offline export and packaged skill resolve the same ordered assets. Two contenders can use the same primary renderer without overwriting files. |
| 0.20 | Run the four modes below. The lab and skill use the same rubric. A simple eligible design can win against a composite. |
| 0.21 | Four planning tools pass discovery and invocation tests alongside the existing five. All 16 intents work through CLI and MCP. The skill still works without a server. |
| 0.22 | Compare a common dataset in Chart.js, Vega-Lite and D3. Validate a bounded inline-data specification and reject external sources before rendering. |
| 0.23 | A React Flow architecture lesson routes edges through explicit ports. Demonstrate a Mermaid state diagram and a Cytoscape dependency graph with the existing renderers. |
| 0.24 | Compare a hierarchical drill-down with D3 and a linked analytical view with Vega-Lite. Verify selections, totals and reset behavior. |
| 0.25 | Compare a bundled boundary map with a ranked table using identical regional rates. Add Leaflet only if pan, zoom or selectable layers improve the task over the existing stack. |
| 0.26 | Render an equation with KaTeX and keep values synchronized with controls. Test Rough.js as an optional style against plain SVG. Ship the style only if legibility holds. |
| 0.27 | Demonstrate the eight missing forms below, give each underrepresented option a second example and include worked composite examples in the standalone archive. |
| 0.28 | Run the legacy gallery, the offline archive, the browser accessibility checks, the generation checks and the expanded retrieval benchmark, each from one documented command. Publish the measured trade-offs in the release guide. List every run that needs people or a live model as not done, with what it would take. |
| 0.29 | From a checkout, one command opens the Studio in a browser. A user gives a goal, an audience and constraints, asks for one to five alternatives and gets that many comparable previews, each built, verified and scored by the code the CLI and the skill already use. The user refines one, picks a winner and saves it as interactive HTML or an image. It runs in two modes, chosen up front: **Claude**, which drafts the spec and writes the versions, and **Direct**, which calls the MCP planning tools with no model and builds only what needs none (verified gallery matches and declarative charts from the user's data). No other model is wired in for now. Browser tests cover both paths and the accessibility audit passes. |
| 0.30 | Test a packed tarball in a clean directory without a checkout. Verify stdio, all tools, bundled catalog and gallery metadata, optional model fallback and documented client configurations before npm publication. The same package starts the Studio, from its command and from the MCP tool `open_studio`, which returns the local address, reuses a running Studio and ends with the client. The terms for passing on GSAP, p5 and ELK are decided before publication. |
| 0.31 | Direct mode builds a flow, a sequence, an architecture diagram and a timeline from a pasted table or a CSV file, with no model, each verified like any lesson. Input is bounded and validated, and external sources are rejected before rendering. Claude mode can fill the same specifications in place of drawing code; the release guide reports the difference in cost and pass rate. In a client that renders MCP Apps, the versions show side by side in the chat, view only; in any other client the same tool still returns its text result and `open_studio` works as before. |
| 0.32 | Three people run the Studio on goals of their own, with the facilitator script and a findings log. Real reviewers score the same candidates as Claude, without seeing the builders or each other's scores, and the guide reports where they agree. Each blocking finding is fixed or listed. Hybrid becomes the default bake-off mode only if this review supports it. |
| 0.33 | A winner exports to slides as an image with a link to the interactive page, to a course-ready embed the masterclass takes without edits, and to a shared gallery without a repository step. Each export is tested from a saved revision. |
| 0.34 | A remote client obtains a validated plan over Streamable HTTP. A local host builds, verifies and scores the lesson and returns a course-ready artifact. Confirm parity with local planning and document access controls and costs. |
| 0.35 | Each library with a newer major version is upgraded on its own, with its generator notes re-read and a full gallery run. The composition schema, the rubric version and the eleven tool contracts are frozen and documented. A screen-reader walkthrough with a real user is done and its findings fixed or listed. The documentation matches the product. |
| 0.36 | Three lessons are in the gallery, each with two or three versions, passing at every combination of their controls. The MCP lesson names the messages of the published specification, and its check fails if the model ever holds what only the server saw. A link opens a lesson, a lesson and version, and says so when the name is unknown; it never replaces the designer's own work without a second click. **Save image** and **Save clip** work for every library the guide lists as covered, are made by stepping the lesson's own clock, and say plainly when a version is not covered. |
| 0.36.1 | No table is drawn with a value other than the one written. A number with two readings is asked about, and the choice reaches both modes and the saved project. Mixed units or currencies are refused with the rows named. Every column that is not drawn is named. The review's three tables are tests. See the [guide](docs/v0.36.1.md). |
| 0.37 | From one table of names and numbers, Direct mode builds several pictures of that table, each with its own check. A picture is offered only when the table supports it, no number appears that does not come from the table, and the Studio says when fewer fit than were asked for. The user can choose the columns. A verified example is never shown as if it were the user's data. See the [guide](docs/v0.37.md). |
| 0.37.1 | A total in the table is compared with the rows in every column drawn, as written and before scaling. A gap of one in two billion is told in the note, the waterfall, the Sankey and key numbers, and no shares are offered. 0.1 and 0.2 add up to 0.3. An average is named a simple average. Both of the review's tables are tests. See the [guide](docs/v0.37.1.md). |
| 0.38 | The table is kept as it was pasted, apart from the user's choices (format, columns, what happens to repeated rows), so a reading error cannot become the reference. The Studio saves only the table it read today; the guide says what is kept now, and that it stays in the project folder. Code that shares nothing with the builder reads it again, repeats the choices, and compares the result with what each finished version shows. All versions of a table agree. For each measure a report names the source rows, the sums, any unexplained difference, and Verified, Warning or Failed. A wrong value planted at each step (reading, grouping, arithmetic, display) is caught in both modes. |
| 0.39 | Someone who has not used the project installs it and opens the Studio on macOS and on Windows from the README alone, and the steps are timed. One command opens the Studio. The MCP setup asks which client to set up, shows what it will write, and changes nothing else. On a computer without Claude Code, Direct mode does everything its guide says and never asks for a sign-in. |
| 0.40 | A table larger than the 32 rows a picture takes is read, filtered, grouped and given calculated columns on the user's computer, and nothing of it is sent out. A weighted average asks which column holds the weights, and a ratio is worked out from two sums, never from an average of ratios. Each step is listed in words and saved with the project. The 0.38 check covers the prepared table. The largest size that is supported is measured and stated. |
| 0.41 | Every offered picture has a reason that names something in the table or the goal, and every form that is not offered has one too. The reason comes from the same rule that made the choice, so the two cannot disagree. |

Packaging is scheduled for 0.30, after the Studio (0.29), so that one package carries the server and the Studio and the schema and tool contracts have settled. Local checkout installation remains usable throughout. A release candidate can be packed and tested earlier.

## How compositions work

One contender represents a teaching approach. Give it a stable ID, a named form, an interaction strategy, one primary renderer and optional compatible parts. This plan is valid in 0.26.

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
| Hybrid | At least one simple baseline and one composite. Make this the default only after the 0.32 review. |

Keep Solo as the compatibility default until then. Hybrid bake-off and hybrid semantic retrieval are separate settings. For a competition use one objective, dataset, assumptions, controls, learner prompts and correctness check. Include at least one 2D option. Record rejected candidates and reasons. With fewer than two eligible results, report no contest.

**Eligibility before scoring.** Verify model fidelity, controls at extremes, synchronized animation, phone and desktop screenshots, keyboard use, text equivalents, reduced motion, runtime errors and requested offline behavior. Record size and timing. Show an independent judge the evidence and summaries without builder identities or code.

**0.20 rubric.** Score each dimension from 1 to 5. Keep the browser rubric, skill instructions and scorecard tests synchronized. Version the rubric so historical scores remain interpretable.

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

Version 0.21 retains the original five tools and adds four read-only tools.

| Tool | Input and output |
| --- | --- |
| `recommend_composition` | Goal, audience and constraints → ranked supported compositions with rationale and alternatives |
| `validate_composition` | Proposed composition → resolved assets, incompatibilities, missing capabilities and fixes |
| `plan_bakeoff` | Teaching spec, mode and constraints → distinct contender briefs, common checks and judging criteria |
| `get_composition_examples` | Form or component IDs → verified gallery examples and source references |

The assistant or standalone skill coordinates builders and the judge. Keep arbitrary code execution, filesystem writes and publication outside the planning tools. For 0.34, use bounded validated data and an isolated local build. Do not forward prompts to a private Ollama endpoint from a remote service.

Keep the eight existing intents (process, protocol, physics, math, algorithm, trend, volume and terms). The following eight also have explicit overrides, keyword rules, semantic descriptions and labeled evaluation prompts. Prefer an available fallback while an optional integration is pending.

| New intent | Existing starting point | Later candidate |
| --- | --- | --- |
| Hierarchy | D3, Plotly or ECharts | Nested organization examples |
| Geospatial | D3 with bundled boundaries and a ranked table | Leaflet for county or layer exploration |
| Statistical analysis | Plotly, D3 or Vega-Lite | More distribution comparisons |
| Architecture | React Flow with ELK.js or Story | More port-routing examples |
| Temporal planning | Chart.js Gantt | vis-timeline if interactive scheduling warrants it |
| Decision logic | React Flow or SVG | DMN if formal rules are needed |
| State transitions | Mermaid or SVG | Animated step highlighting |
| Multivariate exploration | Plotly, D3, Vega-Lite or ECharts | More linked comparisons |

Preserve the original 200-prompt benchmark and add a separately reported extension for the new intents, competing interpretations, incompatible requests and abstention. Compare keyword, semantic and hybrid runs on identical inputs. Record model identity, thresholds, top-1, recall@3, MRR, abstention, latency and memory. Never score fallback as semantic success. Evaluate teaching quality separately from retrieval accuracy.

## Gallery work and deferred decisions

Use the following cross-library trials to test whether learners can explain a result.

| Lesson and shared question | Three approaches |
| --- | --- |
| Provider migration • Where did the missing records go? | React Flow with ELK and icons, animated D3 Sankey, Story with Chart.js counters. Reconcile the same synthetic source and target totals. |
| Gradient descent • Why does the next step overshoot? | The [one-step lesson](docs/v0.26.md) compares a plain SVG curve and a KaTeX number line. Future contenders could add a Plotly surface or animated D3 trajectory. |
| Retrieval • Why did this passage rank first? | Three.js with KaTeX, React Flow with ELK, Story with D3. Use identical vectors and scores. |

The eight form gaps are closed: treemap (0.24), choropleth (0.25) and, in [0.27](docs/v0.27.md), an icicle of an agent trace, Voronoi regions for nearest neighbors, a Venn diagram for identity overlap, cumulative flow for a ticket queue, a fishbone for an incident and a journey map for an address change. Word Cloud has a second example on the vocabulary network. Still open: a second D3 Sankey flow lesson. Preserve the vocabulary priorities and physics pause in the backlog.

**Evaluate only when a lesson requires it.** Consider bpmn-js and dmn-js for formal process and decision interchange after reviewing watermark obligations. Consider Observable Plot for statistical authoring, MapLibre and deck.gl for advanced maps, vis-timeline for scheduling, Sigma.js for large graphs, Excalidraw for editable whiteboards, Matter.js for collision physics, JSXGraph for interactive geometry and VexFlow for notation. Defer CAD and other specialized renderers until there is a concrete lesson and an export strategy.
