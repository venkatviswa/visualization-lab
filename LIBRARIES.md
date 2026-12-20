# Which visualization library should I choose?

[Back to Visualization Lab](README.md) · [Open the Lab](https://venkatviswa.github.io/visualization-lab/) · [Writing lessons](AUTHORING.md)

Start with the question your audience should be able to answer. For example, a migration lead might ask three different questions about the same batch.

- **Where did the records go?** Use a Sankey diagram. Wider paths carry more records.
- **Which error should we fix first?** Use bars. People can compare 54 duplicates with 42 missing IDs on the same scale.
- **Does that answer change for Contacts?** Use a linked chart. Select Contact and the counts change to 8 duplicates and 24 missing IDs.

The Lab offers 15 ways to draw a lesson. Each short name in backticks is the ID used by the toolkit and MCP. Project names link to their homepages or source repositories.

## Compare numbers and explore data

| Choice | Why we chose it | When to reach for it |
| --- | --- | --- |
| [Chart.js](https://www.chartjs.org/) `chartjs` | A few settings produce familiar, readable charts. | Start here for weekly hires, monthly revenue or a simple ranking. |
| [Vega-Lite](https://vega.github.io/vega-lite/) `vegalite` | You describe which column controls position, length or color. That makes a chart easy to repeat on a new dataset. | Compare rejection counts across batches with the same scales and labels. |
| [Apache ECharts](https://echarts.apache.org/en/) `echarts` | A selection in one chart can drive a second chart with details. | Open a migration batch, choose an object and inspect its failure reasons. |
| [Plotly.js](https://plotly.com/javascript/) `plotly` | Zoom, hover and scientific plots help readers inspect individual observations. | Explore outliers, a distribution or the shape of a mathematical surface. |
| [D3](https://d3js.org/) `d3` | You control where every mark and label goes. That flexibility takes more code. | Build a custom comparison, annotate a turning point or animate a change in rank. |

**A useful bake-off.** Open **Get inspired** and search for **migration errors**. ECharts and D3 use area to show each object's share. Vega-Lite uses length. Ask a colleague to find the smallest group, then estimate its size before reading the label. Which version helped them get closer?

## Compare places

Search for **rejection rate** in **Get inspired**. Use **D3** to see whether neighboring states have similar rates. Use the **ranked table with SVG bars** to find the leader and check how many records it represents. Both work offline.

We tried [Leaflet](https://leafletjs.com/) with these boundaries. Zoom and pan would help someone explore local detail. For this six-state question the whole map fits on a phone, so we kept D3 and bundled the outlines with the lesson.

## Explain systems, relationships and flows

| Choice | Why we chose it | When to reach for it |
| --- | --- | --- |
| [Mermaid](https://mermaid.js.org/) `mermaid` | Short text descriptions generate diagrams that are easy to revise as the process changes. | Show the order of OAuth messages or the states of an address update. |
| [React Flow](https://reactflow.dev/) `reactflow` | Each box can show status, actions and specific connection points. | Trace a write from Salesforce through MuleSoft, including a retry path. |
| [Cytoscape.js](https://js.cytoscape.org/) `cytoscape` | It understands neighbors and paths through a network. | Select a service and highlight callers affected by an outage. |
| [D3 Sankey](https://github.com/d3/d3-sankey) `d3sankey` | It sizes each path by how much passes through it. | Reconcile incoming records with loaded, rejected and skipped totals. Use a sequence diagram for timing. |
| [D3 Cloud](https://github.com/jasondavies/d3-cloud) `wordcloud` | It packs weighted terms into a compact visual introduction. | Preview a glossary. Follow with ranked bars when precise frequency matters. |

**Try the distinction.** Search for **saved address**. React Flow answers “Where is the update?” Mermaid answers “What state is it in?” Cytoscape answers “Who depends on that service?”

## Teach motion and tell a story

| Choice | Why we chose it | When to reach for it |
| --- | --- | --- |
| [Plain SVG](https://developer.mozilla.org/en-US/docs/Web/SVG) `svg` | Browsers draw crisp shapes and text directly. A small diagram needs no extra chart library. | Label a triangle, draw a decision rule or highlight a single relationship. |
| [p5.js](https://p5js.org/) `p5` | A drawing loop makes it easy to show how a changing input affects motion. | Change launch angle and watch a projectile travel. |
| [Three.js](https://threejs.org/) `three` | A movable camera lets the learner inspect depth and orientation. | Rotate an orbit or inspect a shape that overlaps itself in a flat view. |
| Lab Story `story` | Our built-in 2D preset coordinates icons, movement and captions. | Follow one claim across desks and pause at each handoff. |
| Lab 3D Story `story3d` | Our built-in Three.js preset guides the camera between stations. | Walk through a process when physical position helps explain the next step. |

Try the flat version first. Keep the 3D view when rotating or moving through the scene answers a question the flat view leaves open.

## What works together?

The primary renderer draws the lesson. A helper handles a smaller job. For example, in the directory outage lesson **React Flow** draws the systems and **ELK.js** calculates where the boxes and connecting lines should go. They make one contender in the bake-off.

| Helper | Job in the Lab |
| --- | --- |
| [KaTeX](https://katex.org/) `katex` | Typesets a formula with the current numbers. Try it when a reader needs to connect the calculation to a moving point. |
| [Rough.js](https://roughjs.com/) `rough` | Draws an arrow or outline with a hand-drawn feel. Keep tick marks and labels precise so the sketch stays easy to read. |
| [ELK.js](https://github.com/kieler/elkjs) | Routes lines between named inputs and outputs, especially useful when a diagram has several paths. |
| [GSAP](https://gsap.com/) | Coordinates motion so a multi-step story can pause, resume and replay. |
| [Lucide](https://lucide.dev/) | Supplies consistent icons for people, documents and systems. |
| [React and React DOM](https://react.dev/) | Build and update the interactive boxes used by React Flow. |
| [Vega](https://vega.github.io/vega/) | Runs the detailed drawing instructions that Vega-Lite creates. |
| D3, Chart.js and built-in layouts | D3 draws the output of the cloud and Sankey layouts. Chart.js can add a small chart to a story. Cytoscape can arrange its own network. |

**Try the helpers together.** Search for **overshoot** in the gallery. The formula shows the exact update while the arrow shows which way the point moves. Clear **Sketch the step** to compare the same arrow drawn with straight lines. The equation uses the browser’s native MathML support and needs no separate font download.

Use the [authoring guide](AUTHORING.md) for compatible combinations and the [roadmap](ROADMAP.md) for planned additions.
