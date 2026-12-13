// Transport rules shared by every place a lesson plays: the page template (kit/template.html, so every downloaded and
// toolkit page), the lab's preview frames and the lab page's own play bars. One copy, so the spec's `ui` options
// (stepChips, startPaused; AUTHORING.md section 2) and the step keys behave the same in the lab as in a download.
// Plain script, no dependencies: defines window.labTransport (globalThis in Node, for the unit tests).
(function (g) {
  // Markers in time order, as numbers
  function marks(markers) { return (Array.isArray(markers) ? markers : []).map(Number).filter(isFinite).sort(function (a, b) { return a - b; }); }
  // Where playback starts: at 0 and playing; at 0 and paused with ui.startPaused; with motion reduced, at the final state
  // (unless the lesson opens paused, where the first step is the point).
  function start(ui, reduce) { var paused = !!(ui && ui.startPaused); return { frac: reduce && !paused ? 1 : 0, playing: !reduce && !paused }; }
  // The time a step forward (dir > 0) or back lands on: the next or previous marker, the end or the start when there is
  // none, a tenth of the duration when the lesson has no markers. `cur` and the result are in playback seconds.
  function stepTarget(markers, cur, dur, dir) {
    var ms = marks(markers), t;
    if (!ms.length) return Math.max(0, Math.min(dur, cur + dir * dur / 10));
    if (dir > 0) t = ms.find(function (m) { return m > cur + 0.05; });
    else t = ms.slice().reverse().find(function (m) { return m < cur - 0.3; });
    return t == null ? (dir > 0 ? dur : 0) : t;
  }
  // Step chips (ui.stepChips): one chip per marker, named from the renderer's markerLabels and grouped by the name without
  // its trailing number, so "Step 1".."Step 4" read as  Step 1 2 3 4. A marker without a label is numbered.
  // Returns [{ label, items: [{ t, text, name }] }].
  function chipGroups(markers, labels) {
    var names = Array.isArray(labels) ? labels : [], out = [], last = null;
    marks(markers).forEach(function (m, i) {
      var name = String(names[i] == null ? i + 1 : names[i]), group = name.replace(/\d+$/, ''), text = name.slice(group.length) || String(i + 1);
      if (!out.length || group !== last) { out.push({ label: group.trim(), items: [] }); last = group; }
      out[out.length - 1].items.push({ t: m, text: text, name: name });
    });
    return out;
  }
  // The playback fraction a chip seeks to: just inside its step, so a renderer that floors t / STEP lands on that step
  function chipFrac(t, dur) { return dur > 0 ? Math.max(0, Math.min(1, (Number(t) + 0.01) / dur)) : 0; }
  // Index (in time order) of the step that time t is in, or -1 before the first marker
  function chipAt(markers, t) { var at = -1; marks(markers).forEach(function (m, i) { if (m <= t + 1e-6) at = i; }); return at; }
  g.labTransport = { marks: marks, start: start, stepTarget: stepTarget, chipGroups: chipGroups, chipFrac: chipFrac, chipAt: chipAt };
})(typeof window !== 'undefined' ? window : globalThis);
