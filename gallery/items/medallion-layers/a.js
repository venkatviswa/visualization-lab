// Story: the same six rows as cards in three columns. Cards slide from bronze to silver to gold, the field a rule changes lights
// up, and rows that are dropped or held stay visible with the reason. On a phone one layer fills the width at a time.
const NS = 'http://www.w3.org/2000/svg';
const C = { ink: '#1d2433', muted: '#5b6475', line: '#dbe0e8', accent: '#2b59c3', hi: '#c2410c', good: '#1f7a4d', bad: '#b42318', bronze: '#b4530f', teal: '#0f766e',
  soft: '#f4f6f9', tint: '#e8eefb', goodTint: '#e6f4ec', badTint: '#fdecea', amberTint: '#fff4e5' };
const LAYERS = [{ id: 'bronze', name: 'Bronze', what: 'as it came', icon: 'inbox', color: C.bronze }, { id: 'silver', name: 'Silver', what: 'cleaned and checked', icon: 'filter', color: C.muted }, { id: 'gold', name: 'Gold', what: 'one answer', icon: 'badge-check', color: C.hi }];
let host = null, svg = null, M = null, T = 0, ro = null, raf = 0, L = null, head = null, body = null;

function el(tag, attrs, parent) { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); if (parent) parent.appendChild(n); return n; }
function txt(parent, x, y, s, o) {
  o = o || {};
  const n = el('text', { x, y, 'font-size': o.size || 13, 'font-weight': o.weight || 400, fill: o.fill || C.ink, 'text-anchor': o.anchor || 'start', 'font-family': 'system-ui, -apple-system, sans-serif' }, parent);
  if (o.strike) n.setAttribute('text-decoration', 'line-through');
  n.textContent = s; return n;
}
const icon = (parent, name, x, y, size, color) => parent.appendChild(labIcon(name, { x, y, width: size, height: size, stroke: color || C.ink }));
// Greedy wrap by estimated width (0.52 em per character), so the picture is the same in every browser.
function wrap(s, width, size, max) {
  const fit = Math.max(8, Math.floor(width / (size * 0.52))), out = [''];
  for (const w of s.split(' ')) { const k = out.length - 1; if (!out[k]) out[k] = w; else if ((out[k] + ' ' + w).length <= fit) out[k] += ' ' + w; else out.push(w); }
  if (out.length > max) { out.length = max; out[max - 1] = out[max - 1].slice(0, fit - 1) + '…'; }
  return out;
}
const money = n => '$' + n.toFixed(2);
const ease = k => { k = Math.min(1, Math.max(0, k)); return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; };

function build() {
  svg.textContent = '';
  const k = Math.min(1.6, Math.max(1, Math.min(host.clientWidth / 780, host.clientHeight / 460)));
  const W = Math.max(300, host.clientWidth / k), H = Math.max(300, host.clientHeight / k), narrow = W < 600, lines = narrow ? 3 : 2;
  svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
  el('rect', { x: 0, y: 0, width: W, height: H, fill: '#ffffff' }, svg);
  const top = 34 + lines * 18 + 8, colW = (W - 28 - 2 * 14) / 3;
  L = { W, H, narrow, lines, top, colW, X: i => 14 + i * (colW + 14), size: narrow ? 13 : 12, cardY: top + (narrow ? 42 : 46) };
  L.cardH = Math.min(narrow ? 46 : 48, (H - 8 - L.cardY) / 6);
  head = { title: txt(svg, 14, 24, '', { size: narrow ? 14.5 : 16, weight: 700 }), note: Array.from({ length: lines }, (_, i) => txt(svg, 14, 44 + i * 18, '', { size: narrow ? 12.5 : 13.5, fill: C.muted })) };
  body = el('g', {}, svg);
}

function layerHead(i, x, w, on, count) {
  const q = LAYERS[i];
  if (!L.narrow) el('rect', { x, y: L.top, width: w, height: L.H - 6 - L.top, rx: 10, fill: C.soft }, body);
  else el('rect', { x, y: L.top, width: w, height: 32, rx: 8, fill: on ? C.tint : C.soft, stroke: on ? C.accent : 'none' }, body);
  if (!L.narrow) icon(body, q.icon, x + 10, L.top + 9, 18, q.color);
  txt(body, L.narrow ? x + w / 2 : x + 34, L.top + (L.narrow ? 20 : 17), q.name + (L.narrow && count ? ' · ' + count : ''), { size: 13.5, weight: 700, anchor: L.narrow ? 'middle' : 'start', fill: on || !L.narrow ? C.ink : C.muted });
  if (!L.narrow) txt(body, x + 34, L.top + 32, q.what + (count ? ' · ' + count : ''), { size: 11.5, fill: C.muted });
}

// One row as a card. lit names the fields the current step changed.
function card(x, y, w, r, o) {
  const h = L.cardH - 5, s = L.size, g = el('g', { opacity: o.fade || 1 }, body), off = o.state === 'dropped' || o.state === 'held', red = o.state === 'held';
  el('rect', { x, y, width: w, height: h, rx: 7, fill: red ? C.badTint : off ? C.soft : '#ffffff', stroke: red ? C.bad : o.on ? C.accent : C.line, 'stroke-width': o.on ? 2 : 1.2, 'stroke-dasharray': o.state === 'dropped' ? '4 3' : 'none' }, g);
  const lit = f => (o.lit || []).includes(f), y1 = y + h / 2 - 3, y2 = y + h / 2 + s + 0.5, col = off ? C.muted : C.ink;
  txt(g, x + 9, y1, r.id, { size: s, weight: 700, fill: col });
  txt(g, x + 9 + r.id.length * s * 0.6 + 7, y1, o.email, { size: s - 0.8, fill: lit('email') ? C.hi : col, weight: lit('email') ? 700 : 400, strike: o.state === 'dropped' });
  if (off) { txt(g, x + 9, y2, (o.state === 'dropped' ? 'Dropped: ' : 'Held: ') + r.reason, { size: s - 0.8, weight: 700, fill: red ? C.bad : C.muted }); return; }
  txt(g, x + 9, y2, o.amount, { size: s, fill: lit('amount') ? C.hi : col, weight: lit('amount') ? 700 : 400 });
  txt(g, x + w - 9, y2, o.date, { size: s, anchor: 'end', fill: lit('amount') ? C.hi : C.muted, weight: lit('amount') ? 700 : 400 });
}

function bronzeCards(x, w, traced, dim) {
  M.bronze.forEach((r, i) => card(x, L.cardY + i * L.cardH, w, r, { email: r.email.trim(), amount: '"' + r.amount + '"', date: r.date, on: traced.includes(r.row), fade: dim && !traced.includes(r.row) ? 0.35 : 1 }));
}
function silverCards(x, w, k, move, fromX, traced, dim) {
  M.silver.forEach((r, i) => {
    const raw = M.bronze[i], state = (r.state === 'dropped' && k >= 3) || (r.state === 'held' && k >= 4) ? r.state : 'kept';
    card(fromX + (x - fromX) * move, L.cardY + i * L.cardH, w, r, { state, email: k >= 2 ? r.customer : raw.email.trim(), amount: r.amount === null ? '"n/a"' : r.amount.toFixed(2), date: r.date,
      lit: k === 1 && r.amount !== null ? ['amount'] : k === 2 && M.cleanEmail && r.customer !== raw.email.trim() ? ['email'] : [], on: traced.includes(r.row), fade: dim && !traced.includes(r.row) ? 0.35 : 1 });
  });
}
function goldCards(x, w, show, only) {
  const n = only ? M.gold.filter(g => /^maya/i.test(g.customer)) : M.gold, h = Math.min(74, (L.H - 14 - L.cardY - (only && L.narrow ? 170 : 0)) / n.length);
  n.forEach((g, i) => {
    const y = L.cardY + i * h, maya = /^maya/i.test(g.customer), bad = maya && !M.right, gg = el('g', { opacity: show }, body);
    el('rect', { x, y, width: w, height: h - 6, rx: 8, fill: bad ? C.badTint : maya ? C.goodTint : '#ffffff', stroke: bad ? C.bad : maya ? C.good : C.line, 'stroke-width': 1.5 }, gg);
    txt(gg, x + 10, y + h * 0.3, g.customer, { size: L.size });
    txt(gg, x + 10, y + h * 0.66 + 2, money(g.total), { size: Math.min(20, h * 0.32), weight: 700, fill: bad ? C.bad : maya ? C.good : C.ink });
    txt(gg, x + w - 10, y + h * 0.66 + 2, g.orders + (g.orders === 1 ? ' order' : ' orders') + (bad ? ', wrong' : ''), { size: L.size, anchor: 'end', fill: bad ? C.bad : C.muted });
  });
  return n.length * h;
}

function draw() {
  if (!L) return;
  const cur = Math.min(M.steps.length - 1, Math.floor(T / M.STEP + 1e-6)), s = M.steps[cur], done = T >= M.duration - 0.05, into = done ? 9 : T - cur * M.STEP;
  head.title.textContent = 'Step ' + (cur + 1) + ' of ' + M.steps.length + ' · ' + s.title;
  const lines = wrap(done ? M.summary : s.note, L.W - 28, L.narrow ? 12.5 : 13.5, L.lines);
  head.note.forEach((n, i) => { n.textContent = lines[i] || ''; n.setAttribute('fill', done ? (M.right ? C.good : C.bad) : C.muted); });
  body.textContent = '';
  const at = { bronze: 0, silver: 1, gold: 2, trace: 2 }[s.layer], trace = s.layer === 'trace', move = cur === 1 ? ease(into / 1.1) : 1, show = cur === 5 ? ease(into / 0.9) : 1;
  const traced = trace ? M.gold.filter(g => /^maya/i.test(g.customer)).flatMap(g => g.rows) : [];
  const counts = ['6 rows', cur >= 1 ? (cur >= 5 ? M.kept + ' kept' : cur >= 4 ? M.kept + ' kept' : cur === 3 && M.dedupe ? '5 left' : '6 rows') : '', cur >= 5 ? M.gold.length + (L.narrow ? '' : ' customers') : ''];
  if (L.narrow) {
    const w = (L.W - 28 - 12) / 3, x = 14, full = L.W - 28;
    LAYERS.forEach((q, i) => layerHead(i, 14 + i * (w + 6), w, i === at, ''));
    if (s.layer === 'bronze') bronzeCards(x, full, [], false);
    else if (s.layer === 'silver') silverCards(x, full, cur, 1, x, [], false);
    else {
      const used = goldCards(x, full, show, trace);
      // Under the total: the silver rows it is made of, each beside the raw text bronze still holds.
      if (trace) traced.forEach((row, i) => { const r = M.silver[row - 1], b = M.bronze[row - 1], y = L.cardY + used + 16 + i * 34;
        txt(body, x + 6, y, r.id + ' · silver ' + r.amount.toFixed(2) + ' · ' + r.date, { size: 12, weight: 600 }); txt(body, x + 6, y + 14, 'bronze "' + b.amount + '" · ' + b.date, { size: 11.5, fill: C.bronze }); });
    }
    return;
  }
  LAYERS.forEach((q, i) => layerHead(i, L.X(i), L.colW, true, counts[i]));
  if (trace) for (const row of traced) {
    const y = L.cardY + (row - 0.5) * L.cardH - 2, gi = M.gold.findIndex(g => g.rows.includes(row)), gh = Math.min(74, (L.H - 14 - L.cardY) / M.gold.length), gy = L.cardY + gi * gh + gh / 2 - 3;
    el('path', { d: 'M' + (L.X(0) + L.colW - 8) + ' ' + y + 'H' + (L.X(1) + 8), stroke: C.accent, 'stroke-width': 2, fill: 'none' }, body);
    el('path', { d: 'M' + (L.X(1) + L.colW - 8) + ' ' + y + 'C' + (L.X(2) - 4) + ' ' + y + ' ' + (L.X(1) + L.colW) + ' ' + gy + ' ' + (L.X(2) + 8) + ' ' + gy, stroke: C.accent, 'stroke-width': 2, fill: 'none' }, body);
  }
  bronzeCards(L.X(0) + 8, L.colW - 16, traced, trace);
  if (cur >= 1) silverCards(L.X(1) + 8, L.colW - 16, cur, move, L.X(0) + 8, traced, trace);
  if (cur >= 5) goldCards(L.X(2) + 8, L.colW - 16, show, false);
}

window.lab = {
  get duration() { return M ? M.duration : 10; },
  get markers() { return M ? M.markers : []; },
  get markerLabels() { return M ? M.markerLabels : []; },
  seek(t) { T = Math.min(t, M.duration); draw(); },
  mount(root, params) {
    host = root; M = model(params); T = 0;
    svg = el('svg', { width: '100%', height: '100%', role: 'img', 'aria-label': 'Six sales rows moving through the bronze, silver and gold layers of a data platform' }, root);
    svg.style.display = 'block';
    build(); draw();
    ro = new ResizeObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { if (svg) { build(); draw(); } }); });
    ro.observe(root);
  },
  update(params) { M = model(params); T = 0; build(); draw(); },
  destroy() { if (ro) ro.disconnect(); cancelAnimationFrame(raf); if (svg) svg.remove(); host = svg = M = ro = L = head = body = null; }
};
