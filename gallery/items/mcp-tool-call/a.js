// Story: five lanes, one travelling message at a time, and two panels under them: what the model reads on each call and
// what the MCP server has seen. Everything comes from model(); seek(t) places the message by hand, so any time draws exactly.
const NS = 'http://www.w3.org/2000/svg';
const C = { ink: '#1d2433', muted: '#5b6475', line: '#dbe0e8', accent: '#2b59c3', hi: '#c2410c', good: '#1f7a4d', bad: '#b42318',
  soft: '#f4f6f9', tint: '#e8eefb', goodTint: '#e6f4ec', badTint: '#fdecea', amberTint: '#fff4e5' };
const LANE_ICON = { U: 'user', H: 'smartphone', M: 'brain', S: 'server', O: 'database' };
const ITEM_ICON = { system: 'file-text', tools: 'wrench', ask: 'mail', request: 'ticket', decision: 'user-check', key: 'lock', record: 'file-text', error: 'bug', result: 'package', answer: 'lightbulb' };
let host = null, svg = null, M = null, T = 0, ro = null, L = null, scene = null, raf = 0;

function el(tag, attrs, parent) { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); if (parent) parent.appendChild(n); return n; }
function txt(parent, x, y, s, o) {
  o = o || {};
  const n = el('text', { x, y, 'font-size': o.size || 13, 'font-weight': o.weight || 400, fill: o.fill || C.ink, 'text-anchor': o.anchor || 'start', 'font-family': 'system-ui, -apple-system, sans-serif' }, parent);
  n.textContent = s; return n;
}
const icon = (parent, name, x, y, size, color) => parent.appendChild(labIcon(name, { x, y, width: size, height: size, stroke: color || C.ink }));
// Greedy wrap by estimated width (0.52 em per character), so the picture is the same in every browser.
function wrap(s, width, size, max) {
  const fit = Math.max(8, Math.floor(width / (size * 0.52))), out = [''];
  for (const w of s.split(' ')) { const k = out.length - 1; if (!out[k]) out[k] = w; else if ((out[k] + ' ' + w).length <= fit) out[k] += ' ' + w; else out.push(w); }
  if (max && out.length > max) { out.length = max; out[max - 1] = out[max - 1].slice(0, fit - 1) + '…'; }
  return out;
}
const lane = id => M.participants.findIndex(q => q.id === id);
const nameOf = id => M.participants[lane(id)].label;
const colorOf = s => s.bad ? C.bad : s.from === 'S' || s.to === 'S' ? C.hi : C.accent;
const num = n => Math.round(n).toLocaleString('en-US');

function layout() {
  // On a large screen everything is drawn larger (the viewBox shrinks), so the text grows with the picture.
  const k = Math.min(1.6, Math.max(1, Math.min(host.clientWidth / 780, host.clientHeight / 460)));
  const W = Math.max(300, host.clientWidth / k), H = Math.max(300, host.clientHeight / k), narrow = W < 600, n = M.participants.length, edge = narrow ? 36 : 66;
  const noteLines = narrow ? 3 : 2, top = narrow ? 24 : 28, laneY = top + 14 + noteLines * 18 + (H < 440 ? 2 : 10);
  const r = narrow ? 17 : 21, msgY = laneY + r * 2 + 56, panelY = msgY + 38;
  return { W, H, narrow, noteLines, top, laneY, r, msgY, panelY, panelH: Math.max(120, H - panelY - 10), X: i => edge + i * ((W - 2 * edge) / (n - 1)) };
}

function build() {
  svg.textContent = '';
  L = layout();
  svg.setAttribute('viewBox', '0 0 ' + L.W + ' ' + L.H);
  el('rect', { x: 0, y: 0, width: L.W, height: L.H, fill: '#ffffff' }, svg);
  const title = txt(svg, 14, L.top, '', { size: L.narrow ? 14 : 16, weight: 700 });
  const note = Array.from({ length: L.noteLines }, (_, i) => txt(svg, 14, L.top + 20 + i * 18, '', { size: L.narrow ? 12.5 : 13.5, fill: C.muted }));
  // The host app sits between the two halves it connects: the model on one side, the server on the other.
  const lanes = M.participants.map((q, i) => {
    const x = L.X(i), y = L.laneY + L.r;
    el('line', { x1: x, y1: y + L.r + 18, x2: x, y2: L.panelY - 6, stroke: C.line, 'stroke-width': 2, 'stroke-dasharray': '4 5' }, svg);
    const ring = el('circle', { cx: x, cy: y, r: L.r, fill: '#ffffff', stroke: C.line, 'stroke-width': 2 }, svg), z = L.r * 1.05;
    icon(svg, LANE_ICON[q.id], x - z / 2, y - z / 2, z, C.ink);
    txt(svg, x, y + L.r + 14, L.narrow ? q.short : q.label, { anchor: 'middle', size: L.narrow ? 11.5 : 12.5, weight: 600 });
    return ring;
  });
  scene = { title, note, lanes, msg: el('g', {}, svg), panels: el('g', {}, svg), key: '' };
}

// The message on the wire: an arrow between two lanes, its words above, and a packet that shows what it carries.
function drawMessage(s, into) {
  const g = scene.msg, col = colorOf(s), a = L.X(lane(s.from)), b = L.X(lane(s.to)), dir = b > a ? 1 : -1, y = L.msgY, size = L.narrow ? 12 : 13.5;
  g.textContent = '';
  el('line', { x1: a, y1: y, x2: b - 10 * dir, y2: y, stroke: col, 'stroke-width': 2.5, 'stroke-dasharray': s.reply ? '6 5' : 'none' }, g);
  el('path', { d: 'M' + b + ' ' + y + 'l' + (-10 * dir) + ' -6v12z', fill: col }, g);
  const half = s.text.length * size * 0.27, x = Math.min(L.W - 12 - half, Math.max(12 + half, (a + b) / 2));
  const words = txt(g, x, y - 12, s.text, { anchor: 'middle', size, weight: 700, fill: col });
  words.setAttribute('paint-order', 'stroke'); words.setAttribute('stroke', '#ffffff'); words.setAttribute('stroke-width', 5);
  const k = Math.min(1, Math.max(0, (into - 0.2) / 1.1)), ease = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
  const things = s.carries || [], w = Math.max(1, things.length) * 24 + 10, px = a + (b - a) * ease - w / 2;
  el('rect', { x: px, y: y + 7, width: w, height: 25, rx: 7, fill: '#ffffff', stroke: col, 'stroke-width': 2 }, g);
  (things.length ? things : ['ask']).forEach((id, j) => icon(g, things.length ? ITEM_ICON[id] : 'search', px + 9 + j * 24, y + 11.5, 16, col));
}

function drawPanels(cur) {
  const g = scene.panels, gap = 10, mw = L.narrow ? Math.round((L.W - 24 - gap) * 0.54) : Math.round((L.W - 28 - gap) * 0.56), left = L.narrow ? 12 : 14, sx = left + mw + gap, sw = L.W - left - sx;
  const y = L.panelY, h = L.panelH, big = L.narrow ? 12 : 13, small = L.narrow ? 11 : 12;
  g.textContent = '';
  const panel = (x, w, name, col) => { el('rect', { x, y, width: w, height: h, rx: 10, fill: C.soft }, g); txt(g, x + 12, y + 18, name, { size: big, weight: 700, fill: col }); };
  // Left: the blocks of the latest model call, each with a bar for its share of the words the model reads.
  const at = M.calls.filter(c => c.step <= cur), call = at[at.length - 1], most = M.calls[M.calls.length - 1];
  panel(left, mw, 'What the model reads', C.accent);
  const never = M.seen.M.key === undefined && M.items.some(i => i.id === 'key') ? 'Never sees: the server\'s key, the full record' : 'Never sees: anything the server did not send';
  const rowH = Math.min(L.narrow ? 19 : 23, (h - 62 - (L.narrow ? 14 : 0)) / most.blocks.length);
  if (!call) txt(g, left + 12, y + 40, 'Nothing yet', { size: small, fill: C.muted });
  else {
    const before = at.length > 1 ? at[at.length - 2].blocks.length : call.blocks.length, tokX = left + mw - 10, barMax = L.narrow ? 0 : mw * 0.26, barX = tokX - 44 - barMax;
    call.blocks.forEach((b, i) => {
      const yy = y + 26 + i * rowH, fresh = i >= before && call.step === cur, col = b.id === 'error' || b.id === 'decision' ? C.bad : b.id === 'result' ? C.hi : C.accent;
      if (fresh) el('rect', { x: left + 7, y: yy, width: mw - 12, height: rowH - 2, rx: 5, fill: C.amberTint }, g);
      icon(g, ITEM_ICON[b.id], left + 12, yy + rowH / 2 - 7.5, 13, col);
      txt(g, left + 30, yy + rowH / 2 + 3, b.id === 'tools' ? (L.narrow ? b.count + ' tool descriptions' : b.count + ' tool description' + (b.count > 1 ? 's' : '')) : b.label, { size: small, weight: fresh ? 700 : 400 });
      if (barMax) el('rect', { x: barX, y: yy + rowH / 2 - 4, width: Math.max(2, barMax * b.tokens / Math.max(...most.blocks.map(q => q.tokens))), height: 7, rx: 2, fill: col }, g);
      if (!L.narrow || b.id === 'tools') txt(g, tokX, yy + rowH / 2 + 3, num(b.tokens), { size: small, anchor: 'end', fill: C.muted });
    });
  }
  const foot = y + h - 9;
  if (call) txt(g, left + 12, foot - (L.narrow ? 28 : 16), 'Call ' + at.length + (L.narrow ? ': ' : ' of ' + M.calls.length + ', the whole conversation again: ').replace(at.length === 1 ? ', the whole conversation again' : '\u0000', '') + num(call.tokens) + ' tokens', { size: small, weight: 600 });
  wrap(never, mw - 20, small, 2).forEach((s, i, all) => txt(g, left + 12, foot - (all.length - 1 - i) * 13, s, { size: 11, fill: C.muted }));
  // Right: only what has reached or been made by the MCP server so far.
  panel(sx, sw, L.narrow ? 'What the server sees' : 'What the MCP server sees', C.hi);
  const rows = [];
  for (const s of M.steps.slice(0, cur + 1)) {
    if (s.from === 'H' && s.to === 'S') rows.push(s.args ? ['ticket', (L.narrow ? '' : s.args.order_id + ', ') + s.args.date, 'reschedule_delivery'] : ['search', '"Which tools?"', '']);
    if (s.from === 'S' && s.to === 'O') rows.push(['lock', 'Its own key', '']);
    if (s.from === 'O') rows.push(['file-text', L.narrow ? 'Address, phone' : 'Full record: address, phone', '']);
  }
  if (!rows.length) txt(g, sx + 12, y + 40, 'Nothing yet', { size: small, fill: C.muted });
  let ry = y + 26;
  rows.forEach((r, i) => {
    const two = r[2] && !(rows.length > 4 && h < 190), rh = two ? 34 : 20;
    icon(g, r[0], sx + 12, ry + 3, 13, C.hi);
    if (two) txt(g, sx + 30, ry + 13, r[2], { size: small, weight: 600 });
    wrap(r[1], sw - 36, small, 1).forEach(s => txt(g, sx + 30, ry + (two ? 28 : 13), s, { size: small, fill: two ? C.muted : C.ink }));
    ry += rh;
  });
  wrap(L.narrow ? 'Never sees: your message' : 'Never sees: your message, the other tools', sw - 20, small, 2).forEach((s, i, all) => txt(g, sx + 12, foot - (all.length - 1 - i) * 13, s, { size: 11, fill: C.muted }));
}

function draw() {
  if (!scene) return;
  const cur = Math.min(M.steps.length - 1, Math.floor(T / M.STEP + 1e-6)), s = M.steps[cur], done = T >= M.duration - 0.05;
  const into = T - cur * M.STEP, arrived = done || into >= 1.3 ? cur : cur - 1;
  scene.title.textContent = 'Step ' + (cur + 1) + ' of ' + M.steps.length + ' · ' + nameOf(s.from) + ' → ' + nameOf(s.to);
  const lines = wrap(done ? M.summary : s.note, L.W - 28, L.narrow ? 12.5 : 13.5, L.noteLines);
  scene.note.forEach((n, i) => { n.textContent = lines[i] || ''; n.setAttribute('fill', done ? C.good : C.muted); });
  scene.lanes.forEach((ring, i) => {
    const id = M.participants[i].id, on = id === s.from || id === s.to;
    ring.setAttribute('stroke', on ? colorOf(s) : C.line); ring.setAttribute('stroke-width', on ? 3 : 2); ring.setAttribute('fill', on ? C.tint : '#ffffff');
  });
  drawMessage(s, done ? 99 : into);
  drawPanels(arrived);
}

window.lab = {
  get duration() { return M ? M.duration : 10; },
  get markers() { return M ? M.markers : []; },
  get markerLabels() { return M ? M.markerLabels : []; },
  seek(t) { T = Math.min(t, M.duration); draw(); },
  mount(root, params) {
    host = root; M = model(params); T = 0;
    svg = el('svg', { width: '100%', height: '100%', role: 'img', 'aria-label': 'One MCP tool call told as a story: who sends each message, what the model reads and what the MCP server sees' }, root);
    svg.style.display = 'block';
    build(); draw();
    ro = new ResizeObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { if (svg) { build(); draw(); } }); });
    ro.observe(root);
  },
  update(params) { M = model(params); T = 0; build(); draw(); },
  destroy() { if (ro) ro.disconnect(); cancelAnimationFrame(raf); if (svg) svg.remove(); host = svg = M = ro = L = scene = null; }
};
