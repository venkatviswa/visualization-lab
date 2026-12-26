// Highlight table: every piece of information against every participant. A cell fills at the step when that participant
// first has it; at the end the cells still empty say "never", which is the lesson. seek(t) draws any time exactly.
const NS = 'http://www.w3.org/2000/svg';
const C = { ink: '#1d2433', muted: '#5b6475', line: '#dbe0e8', accent: '#2b59c3', hi: '#c2410c', good: '#1f7a4d', soft: '#f4f6f9', tint: '#e8eefb', goodTint: '#e6f4ec', amberTint: '#fff4e5' };
let host = null, svg = null, M = null, T = 0, ro = null, raf = 0, cells = [], parts = null;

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
// The gaps the lesson is about; every other gap is shown quietly.
const POINTS = ['M-key', 'M-record', 'S-ask', 'S-decision'];
const lane = id => M.participants.findIndex(q => q.id === id);
const nameOf = id => M.participants[lane(id)].label;

function build() {
  svg.textContent = ''; cells = [];
  const k = Math.min(1.6, Math.max(1, Math.min(host.clientWidth / 780, host.clientHeight / 480)));
  const W = Math.max(300, host.clientWidth / k), H = Math.max(300, host.clientHeight / k), narrow = W < 600, n = M.participants.length;
  svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
  el('rect', { x: 0, y: 0, width: W, height: H, fill: '#ffffff' }, svg);
  const noteLines = narrow ? 3 : 2, capH = 28 + noteLines * 17, top = 54, nameW = narrow ? 118 : 160, colW = (W - nameW - 10) / n;
  const rowH = Math.min(46, (H - top - capH - 10) / M.items.length), size = narrow ? 11 : 13;
  txt(svg, 12, 20, narrow ? 'Who sees what (★ starts here, number = step)' : 'Who sees what, and at which step they first see it', { size: narrow ? 13.5 : 15, weight: 700 });
  const heads = M.participants.map((q, c) => txt(svg, nameW + colW * (c + 0.5), 45, narrow ? q.short : q.label, { anchor: 'middle', size: narrow ? 11.5 : 13, weight: 600 }));
  M.items.forEach((it, r) => {
    const y = top + r * rowH;
    if (r) el('line', { x1: 12, y1: y, x2: W - 8, y2: y, stroke: C.line }, svg);
    txt(svg, 12, y + rowH / 2 + 4, it.label, { size: narrow ? 11.5 : 13, weight: 600 });
    M.participants.forEach((q, c) => {
      const x = nameW + c * colW + 3, w = colW - 6, h = rowH - 6;
      const box = el('rect', { x, y: y + 3, width: w, height: h, rx: 6, fill: C.soft, stroke: 'none', 'stroke-width': 1.5 }, svg);
      cells.push({ point: POINTS.includes(q.id + '-' + it.id) && (it.id !== 'decision' || !M.changed), at: M.seen[q.id][it.id], made: it.madeBy === q.id, box, label: txt(svg, x + w / 2, y + rowH / 2 + 4, '', { anchor: 'middle', size }) });
    });
  });
  const cy = H - capH + 4;
  el('line', { x1: 0, y1: cy - 8, x2: W, y2: cy - 8, stroke: C.line }, svg);
  parts = { heads, width: W, narrow, roomy: colW > 92, head: txt(svg, 12, cy + 12, '', { size: narrow ? 12.5 : 14, weight: 700 }), note: Array.from({ length: noteLines }, (_, i) => txt(svg, 12, cy + 30 + i * 17, '', { size: narrow ? 12 : 13, fill: C.muted })) };
}

function draw() {
  if (!parts) return;
  const cur = Math.min(M.steps.length - 1, Math.floor(T / M.STEP + 1e-6)), s = M.steps[cur], done = T >= M.duration - 0.05;
  for (const c of cells) {
    const has = c.at !== undefined && c.at <= cur, now = has && c.at === cur && !done, never = done && c.at === undefined;
    c.label.textContent = has ? (parts.roomy ? (c.made ? 'starts, step ' : 'step ') : c.made ? '★ ' : '') + (c.at + 1) : never ? 'never' : '';
    c.box.setAttribute('fill', now ? C.amberTint : !has ? (never && c.point ? '#ffffff' : C.soft) : c.made ? C.tint : C.goodTint);
    c.box.setAttribute('stroke', now ? C.hi : has && c.made ? C.accent : never && c.point ? C.ink : 'none');
    c.label.setAttribute('fill', never ? (c.point ? C.ink : C.muted) : now ? C.hi : has && c.made ? C.accent : has ? C.good : C.muted);
    c.label.setAttribute('font-weight', now || (never && c.point) || (has && c.made) ? 700 : 400);
  }
  parts.heads.forEach((h, i) => { const id = M.participants[i].id, on = !done && (id === s.from || id === s.to); h.setAttribute('fill', on ? C.hi : C.ink); h.setAttribute('font-weight', on ? 700 : 600); });
  parts.head.textContent = done ? 'What each one never sees' : 'Step ' + (cur + 1) + ' of ' + M.steps.length + ' · ' + nameOf(s.from) + ' → ' + nameOf(s.to) + (parts.narrow ? '' : ': ' + s.text);
  const last = M.changed ? 'The model never gets the server\'s key or the full order record, and the MCP server never gets your message.' : 'The MCP server never hears about your message, the request or your no, and the order system is never touched.';
  const lines = wrap(done ? last : s.note, parts.width - 24, parts.narrow ? 12 : 13, parts.note.length);
  parts.note.forEach((x, i) => { x.textContent = lines[i] || ''; });
}

window.lab = {
  get duration() { return M ? M.duration : 10; },
  get markers() { return M ? M.markers : []; },
  get markerLabels() { return M ? M.markerLabels : []; },
  seek(t) { T = Math.min(t, M.duration); draw(); },
  mount(root, params) {
    host = root; M = model(params); T = 0;
    svg = el('svg', { width: '100%', height: '100%', role: 'img', 'aria-label': 'Table of who sees what in one MCP tool call, filled in step by step' }, root);
    svg.style.display = 'block';
    build(); draw();
    ro = new ResizeObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { if (svg) { build(); draw(); } }); });
    ro.observe(root);
  },
  update(params) { M = model(params); T = 0; build(); draw(); },
  destroy() { if (ro) ro.disconnect(); cancelAnimationFrame(raf); if (svg) svg.remove(); host = svg = M = ro = parts = null; cells = []; }
};
