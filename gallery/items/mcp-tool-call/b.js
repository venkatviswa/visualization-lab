// Sequence diagram drawn as one SVG: the notation the MCP specification uses, with every message on its own row, so all of
// them fit on a phone at a readable size. seek(t) only changes what is lit, so any time draws exactly.
const NS = 'http://www.w3.org/2000/svg';
const C = { ink: '#1d2433', muted: '#5b6475', line: '#dbe0e8', accent: '#2b59c3', hi: '#c2410c', good: '#1f7a4d', bad: '#b42318', soft: '#f4f6f9', tint: '#e8eefb' };
let host = null, svg = null, M = null, T = 0, ro = null, raf = 0, rows = [], parts = null;

function el(tag, attrs, parent) { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); if (parent) parent.appendChild(n); return n; }
function txt(parent, x, y, s, o) {
  o = o || {};
  const n = el('text', { x, y, 'font-size': o.size || 13, 'font-weight': o.weight || 400, fill: o.fill || C.ink, 'text-anchor': o.anchor || 'start', 'font-family': 'system-ui, -apple-system, sans-serif' }, parent);
  n.textContent = s; return n;
}
// Greedy wrap by estimated width (0.52 em per character), so the picture is the same in every browser.
function wrap(s, width, size, max) {
  const fit = Math.max(8, Math.floor(width / (size * 0.52))), out = [''];
  for (const w of s.split(' ')) { const k = out.length - 1; if (!out[k]) out[k] = w; else if ((out[k] + ' ' + w).length <= fit) out[k] += ' ' + w; else out.push(w); }
  if (out.length > max) { out.length = max; out[max - 1] = out[max - 1].slice(0, fit - 1) + '…'; }
  return out;
}
const lane = id => M.participants.findIndex(q => q.id === id);
const nameOf = id => M.participants[lane(id)].label;
const colorOf = s => s.bad ? C.bad : s.from === 'S' || s.to === 'S' ? C.hi : C.accent;

function build() {
  svg.textContent = ''; rows = [];
  const k = Math.min(1.6, Math.max(1, Math.min(host.clientWidth / 780, host.clientHeight / 520)));
  const W = Math.max(300, host.clientWidth / k), H = Math.max(300, host.clientHeight / k), narrow = W < 600, n = M.participants.length;
  svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
  el('rect', { x: 0, y: 0, width: W, height: H, fill: '#ffffff' }, svg);
  const noteLines = narrow ? 3 : 2, capH = 26 + noteLines * 17, top = 34, edge = 70, X = i => narrow ? W * (i + 0.5) / n : edge + i * ((W - 2 * edge) / (n - 1));
  const rowH = Math.min(38, (H - top - capH - 8) / M.steps.length), size = Math.min(13, Math.max(11, rowH * 0.5)), y0 = top + rowH * 0.78, bottom = top + rowH * M.steps.length + 4;
  M.participants.forEach((q, i) => {
    const w = narrow ? W / n - 6 : 104, x = X(i) - w / 2;
    el('line', { x1: X(i), y1: 28, x2: X(i), y2: bottom, stroke: C.line, 'stroke-width': 2 }, svg);
    el('rect', { x, y: 5, width: w, height: 23, rx: 6, fill: q.id === 'M' ? C.tint : '#ffffff', stroke: q.id === 'M' ? C.accent : C.muted, 'stroke-width': 1.3 }, svg);
    txt(svg, x + w / 2, 21, narrow ? q.short : q.label, { anchor: 'middle', size: narrow ? 11.5 : 13, weight: 600 });
  });
  const lit = el('rect', { x: 2, y: 0, width: W - 4, height: rowH, rx: 5, fill: C.soft, opacity: 0 }, svg);
  svg.insertBefore(lit, svg.children[1]);
  M.steps.forEach((s, i) => {
    const g = el('g', {}, svg), a = X(lane(s.from)), b = X(lane(s.to)), dir = b > a ? 1 : -1, y = y0 + i * rowH, col = colorOf(s);
    const line = el('line', { x1: a, y1: y, x2: b - 8 * dir, y2: y, stroke: col, 'stroke-width': 1.6, 'stroke-dasharray': s.reply ? '5 4' : 'none' }, g);
    el('path', { d: 'M' + b + ' ' + y + 'l' + (-8 * dir) + ' -4.5v9z', fill: col }, g);
    const label = narrow && s.text.length > 34 ? s.text.slice(0, 33) + '…' : s.text, half = label.length * size * 0.27 + 12;
    const x = Math.min(W - 6 - half, Math.max(6 + half, (a + b) / 2));
    const t = txt(g, x, y - 5.5, (i + 1) + '  ' + label, { anchor: 'middle', size, fill: C.ink });
    t.setAttribute('paint-order', 'stroke'); t.setAttribute('stroke', '#ffffff'); t.setAttribute('stroke-width', 3); t.setAttribute('stroke-linejoin', 'round');
    rows.push({ s, g, line, t, y: top + i * rowH });
  });
  const cy = H - capH + 4;
  el('line', { x1: 0, y1: cy - 8, x2: W, y2: cy - 8, stroke: C.line }, svg);
  parts = { lit, width: W, narrow, head: txt(svg, 12, cy + 11, '', { size: narrow ? 12.5 : 14, weight: 700 }), note: Array.from({ length: noteLines }, (_, i) => txt(svg, 12, cy + 29 + i * 17, '', { size: narrow ? 12 : 13, fill: C.muted })) };
}

function draw() {
  if (!parts) return;
  const cur = Math.min(M.steps.length - 1, Math.floor(T / M.STEP + 1e-6)), s = M.steps[cur], done = T >= M.duration - 0.05;
  for (const r of rows) {
    const on = r.s.i === cur && !done;
    r.g.setAttribute('opacity', r.s.i > cur ? 0.18 : 1);
    r.t.setAttribute('font-weight', on ? 700 : 400);
    r.t.setAttribute('fill', on || r.s.bad ? colorOf(r.s) : C.ink);
    r.line.setAttribute('stroke-width', on ? 3 : 1.6);
  }
  parts.lit.setAttribute('y', rows[cur].y); parts.lit.setAttribute('opacity', done ? 0 : 1);
  parts.head.textContent = done ? 'All ' + M.steps.length + ' messages' : 'Step ' + (cur + 1) + ' of ' + M.steps.length + ' · ' + nameOf(s.from) + ' → ' + nameOf(s.to);
  parts.head.setAttribute('fill', done ? C.ink : colorOf(s));
  const lines = wrap(done ? M.summary : s.note, parts.width - 24, parts.narrow ? 12 : 13, parts.note.length);
  parts.note.forEach((n, i) => { n.textContent = lines[i] || ''; });
}

window.lab = {
  get duration() { return M ? M.duration : 10; },
  get markers() { return M ? M.markers : []; },
  get markerLabels() { return M ? M.markerLabels : []; },
  seek(t) { T = Math.min(t, M.duration); draw(); },
  mount(root, params) {
    host = root; M = model(params); T = 0;
    svg = el('svg', { width: '100%', height: '100%', role: 'img', 'aria-label': 'Sequence diagram of one MCP tool call, one numbered message per step' }, root);
    svg.style.display = 'block';
    build(); draw();
    ro = new ResizeObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { if (svg) { build(); draw(); } }); });
    ro.observe(root);
  },
  update(params) { M = model(params); T = 0; build(); draw(); },
  destroy() { if (ro) ro.disconnect(); cancelAnimationFrame(raf); if (svg) svg.remove(); host = svg = M = ro = parts = null; rows = []; }
};
