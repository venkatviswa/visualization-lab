# What stays the same in 1.0

Three things are fixed from 0.35 on, so that a lesson, a score or a script written against them keeps working through every 1.x release: the composition schema, the scoring rubric and the eleven MCP tools.

## The promise

| In a 1.x release | |
| --- | --- |
| Can happen | A new tool, a new optional input, a new field in an answer, a new library or a new kind of goal. Clearer words in descriptions, notes and error messages. A different ranking. |
| Needs 2.0 | Removing or renaming a tool, an input, an answer's field, a library or a component. Making an optional input required, narrowing a limit, or giving a field another meaning. |

A client should ignore fields it does not know. Do not match on the words of an error: a refused call has `isError` set, and that is the part to rely on.

`test/unit/contracts.test.mjs` compares the code with the block below, and `test/unit/mcp.test.mjs` compares what the server announces. Either fails when the two differ, even for an addition, so a change here is always made on purpose.

## Composition schema, version 1

A composition names one primary library and the parts that go with it. `node kit/compose.mjs --schema` prints it as JSON Schema 2020-12, and the site publishes it as `composition-schema.json`. The [0.18 guide](v0.18.md) explains each field. A saved lesson records `schemaVersion: 1`; any other version is refused.

## Rubric, version 0.20

Eight criteria, each scored from 1 to 5, weighted to a total of 100. The version keeps the name of the release that introduced it. Saved lessons, scorecards and reviewers' files carry it, and files with different versions are never compared. Changing a criterion, its weight or its question needs a new version, and lessons scored with 0.20 keep their label.

## The tools

`open_studio` is the only one that starts something; every other tool only reads. The [remote planner](v0.34.md) has all of them except `open_studio` and `show_comparison`, with the same inputs and answers.

How to read the block:

- A name that ends in `?` can be left out. An input after `=` is what you get when you leave it out.
- `text 1-100` is a length, and `list 1-12 of` is a number of items. Spaces around a text do not count.
- `library`, `intent` and `component` mean the ids in the catalog. `list_libraries` returns the libraries. An `intent` can also be `auto`, which is the same as leaving it out.
- A name in capitals is a shape described under `shapes`.

```json
{
  "composition": {
    "schemaVersion": 1,
    "fields": { "primary": "library", "schemaVersion?": "1", "id?": "text", "form?": "text", "strategy?": "text", "layout?": "component", "animation?": "component", "style?": "component", "supporting?": "list of component", "constraints?": { "dimension?": "2D|3D", "offline?": "true/false", "accessible?": "true/false" } },
    "libraries": ["p5", "three", "chartjs", "plotly", "d3", "wordcloud", "d3sankey", "reactflow", "cytoscape", "mermaid", "story", "story3d", "vegalite", "echarts", "svg"],
    "roles": {
      "layout": ["elkjs", "d3-sankey", "d3-cloud", "cytoscape-native"],
      "animation": ["gsap"],
      "supporting": ["katex", "lucide", "chartjs", "d3"],
      "style": ["rough", "default"]
    }
  },
  "rubric": {
    "version": "0.20",
    "weights": { "teach": 30, "faithful": 20, "clarity": 15, "interaction": 10, "accessibility": 10, "visual": 5, "performance": 5, "simplicity": 5 },
    "scores": "1-5",
    "tieBreak": ["simplicity", "2D"]
  },
  "intents": ["volume", "protocol", "hierarchy", "geospatial", "statistics", "planning", "decision", "state", "multivariate", "algorithm", "physics", "math", "terms", "trend", "process", "architecture"],
  "tools": {
    "recommend_visualization": {
      "input": { "goal": "text 1-2000", "intent?": "intent", "dimension?": "any|2D|3D", "topK?": "whole number 1-3" },
      "answer": { "intent": "text or null", "matches": "list of MATCH", "recommendations": "list of FORM", "question": "text or null", "retrieval?": "object" }
    },
    "list_libraries": { "input": {}, "answer": { "libraries": "list of LIBRARY" } },
    "get_library": {
      "input": { "id": "library" },
      "answer": { "id": "text", "name": "text", "dim": "text", "purpose": "text", "notes": "text", "comparisons": "list of COMPARISON" }
    },
    "compare_libraries": {
      "input": { "a": "library", "b": "library" },
      "answer": { "libraries": "list of LIBRARY", "comparison": "COMPARISON or null", "guidance": "text" }
    },
    "search_gallery": {
      "input": { "query": "text 1-250", "libraryId?": "library", "limit?": "whole number 1-10" },
      "answer": { "total": "number", "lessons": "list of LESSON" }
    },
    "recommend_composition": {
      "input": { "goal": "text 1-2000", "audience?": "text 1-300", "intent?": "intent", "constraints?": { "dimension?": "2D|3D", "offline?": "true/false", "accessible?": "true/false", "allowedLibraries?": "list 1- of library" } },
      "answer": { "intent": "text or null", "objective": "text", "audience?": "text", "retrieval?": "object", "recommendations": "list of APPROACH", "alternatives": "list of APPROACH", "question": "text or null" }
    },
    "validate_composition": {
      "input": { "composition": ["text 1-100", { "primary": "text 1-100", "schemaVersion?": "whole number", "id?": "text 1-100", "form?": "text 1-100", "strategy?": "text 1-2000", "layout?": "text 1-100", "animation?": "text 1-100", "style?": "text 1-100", "supporting?": "list 0-12 of text 1-100", "constraints?": { "dimension?": "2D|3D", "offline?": "true/false", "accessible?": "true/false" } }] },
      "answer": { "valid": "true/false", "issues": "list of text", "missing": "list of text", "fixes": "list of text", "lib?": "text", "composition?": "COMPOSITION", "buildMode?": "text", "scripts?": "list of text", "extraScripts?": "list of text", "assets?": "list of text" }
    },
    "plan_bakeoff": {
      "input": { "audience?": "text 1-300", "intent?": "intent", "constraints?": { "dimension?": "2D|3D", "offline?": "true/false", "accessible?": "true/false", "allowedLibraries?": "list 1- of library" }, "mode?": "quick|solo|composite|hybrid = solo", "spec": { "objective": "text 1-2000", "assumptions?": "list 0-12 of text 1-2000", "controls?": "list 0-12 of text 1-100", "learnerPrompts?": { "predict": "text 1-2000", "explain": "text 1-2000" } } },
      "answer": { "intent": "text or null", "objective": "text", "audience?": "text", "retrieval?": "object", "mode": "text", "contenders": "list of APPROACH", "question": "text or null", "spec?": "object", "checks?": "list of text", "judging?": "JUDGING or null" }
    },
    "get_composition_examples": {
      "input": { "form?": "text 1-100", "components?": "list 1-10 of text 1-100", "limit?": "whole number 1-10", "verifiedOnly?": "true/false" },
      "answer": { "total": "number", "examples": "list of EXAMPLE" }
    },
    "open_studio": {
      "input": { "openBrowser?": "true/false" },
      "answer": { "url": "text", "alreadyRunning": "true/false", "browserOpened": "true/false", "modes": "object", "claude": "text or null", "projects": "text" }
    },
    "show_comparison": {
      "input": { "project?": "uuid", "version?": "A|B|C|D|E" },
      "answer": { "project": "text", "title": "text", "goal": "text", "mode": "text", "made": "text", "scoredBy": "text or null", "notice": "text", "versions": "list of VERSION", "otherProjects": "list of PROJECT" }
    }
  },
  "shapes": {
    "MATCH": { "intent": "text", "terms": "list of text" },
    "FORM": { "id": "text", "name": "text", "intent": "text", "form": "text", "why": "text", "dimension": "text" },
    "LIBRARY": { "id": "text", "name": "text", "dim": "text", "purpose": "text" },
    "COMPARISON": { "kind": "text", "when": "text", "a": "text", "b": "text", "learn": "text", "formA?": "text", "formB?": "text" },
    "LESSON": { "slug": "text", "path": "text", "title": "text", "category": "text", "goal": "text", "libraries": "list of text", "forms": "list of text", "score": "number" },
    "COMPOSITION": { "schemaVersion": "number", "id": "text", "primary": "text", "form?": "text", "strategy?": "text", "layout?": "text", "animation?": "text", "style": "text", "supporting": "list of text", "constraints": "object" },
    "APPROACH": { "lib": "text", "composition": "COMPOSITION", "buildMode": "text", "scripts": "list of text", "extraScripts": "list of text", "why": "text" },
    "JUDGING": { "rubricVersion": "text", "rubric": "list of CRITERION", "minimumEligible": "number", "tieBreak": "list of text" },
    "CRITERION": { "id": "text", "label": "text", "weight": "number", "q": "text" },
    "EXAMPLE": { "slug": "text", "title": "text", "form": "text", "composition": "COMPOSITION", "verified": "true/false", "meta": "text", "source": "text" },
    "VERSION": { "id": "text", "form": "text", "library": "text", "why": "text", "status": "text", "from": "text", "shows?": "text", "revision?": "number", "checks?": "object", "score?": "object", "problem?": "text", "bestFit": "true/false", "chosen": "true/false" },
    "PROJECT": { "project": "text", "title": "text", "made": "text" }
  }
}
```
