// Lineage picture: every raw row is one strand, so you can follow a final number back to the text it came from. Strands that
// are dropped or held leave the flow and keep a label. All strands are one row wide; the picture counts rows, not dollars.
const NS = 'http://www.w3.org/2000/svg';
const C = { ink: '#1d2433', muted: '#5b6475', line: '#dbe0e8', accent: '#2b59c3', hi: '#c2410c', good: '#1f7a4d', bad: '#b42318', bronze: '#b4530f',
  soft: '#f4f6f9', goodTint: '#e6f4ec', badTint: '#fdecea' };
let host = null, svg = null, M = null, T = 0, ro = null, raf = 0, L = null, head = null, body = null;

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
const money = n => '$' + n.toFixed(2), isMaya = g => /^maya/i.test(g.customer);
const ease = k => { k = Math.min(1, Math.max(0, k)); return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; };

function build() {
  svg.textContent = '';
  const k = Math.min(1.6, Math.max(1, Math.min(host.clientWidth / 780, host.clientHeight / 460)));
  const W = Math.max(300, host.clientWidth / k), H = Math.max(300, host.clientHeight / k), narrow = W < 600, lines = narrow ? 3 : 2;
  svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
  el('rect', { x: 0, y: 0, width: W, height: H, fill: '#ffffff' }, svg);
  const top = 34 + lines * 18 + 30, foot = narrow ? 58 : 50, x1 = narrow ? 98 : W * 0.24, x3 = W - (narrow ? 88 : W * 0.21), size = narrow ? 11.5 : 13;
  L = { W, H, narrow, lines, top, size, x1, x2: x1 + (x3 - x1) * (narrow ? 0.42 : 0.46), x3, bar: narrow ? 8 : 12, pitch: Math.min(56, (H - top - foot - 8) / 6), footY: H - foot };
  L.thick = Math.min(20, L.pitch * 0.42);
  head = { title: txt(svg, 14, 24, '', { size: narrow ? 14.5 : 16, weight: 700 }), note: Array.from({ length: lines }, (_, i) => txt(svg, 14, 44 + i * 18, '', { size: narrow ? 12.5 : 13.5, fill: C.muted })) };
  body = el('g', {}, svg);
}

const rowY = i => L.top + (i + 0.5) * L.pitch;
function strand(xa, ya, xb, yb, color, opacity, grow) {
  const c = (xa + xb) / 2, p = el('path', { d: 'M' + xa + ' ' + ya + 'C' + c + ' ' + ya + ' ' + c + ' ' + yb + ' ' + xb + ' ' + yb, fill: 'none', stroke: color, 'stroke-width': L.thick, opacity }, body);
  if (grow < 1) { p.setAttribute('pathLength', 1); p.setAttribute('stroke-dasharray', grow + ' 2'); }
}

function draw() {
  if (!L) return;
  const cur = Math.min(M.steps.length - 1, Math.floor(T / M.STEP + 1e-6)), s = M.steps[cur], done = T >= M.duration - 0.05, into = done ? 9 : T - cur * M.STEP, go = ease(into / 1.1);
  head.title.textContent = 'Step ' + (cur + 1) + ' of ' + M.steps.length + ' · ' + s.title;
  const lines = wrap(done ? M.summary : s.note, L.W - 28, L.narrow ? 12.5 : 13.5, L.lines);
  head.note.forEach((n, i) => { n.textContent = lines[i] || ''; n.setAttribute('fill', done ? (M.right ? C.good : C.bad) : C.muted); });
  body.textContent = '';
  const traced = cur === 6 ? M.gold.filter(isMaya).flatMap(g => g.rows) : null, dim = row => traced && !traced.includes(row), b = L.bar;
  // Gold customers share the height; each strand lands in its own slot of its customer's bar.
  const block = 6 * L.pitch / M.gold.length, slot = {}, goldY = gi => L.top + (gi + 0.5) * block;
  M.gold.forEach((g, gi) => g.rows.forEach((row, j) => { slot[row] = goldY(gi) + (j - (g.rows.length - 1) / 2) * L.thick; }));
  // Where a strand leaves silver: at the foot of the picture once it is dropped (step 4) or held (step 5).
  const outAt = { dropped: 3, held: 4 };
  M.silver.forEach((r, i) => {
    const ya = rowY(i), out = r.state !== 'kept' && cur >= outAt[r.state], color = isMaya(r) ? C.accent : C.good, op = dim(r.row) ? 0.1 : 0.45;
    if (cur >= 1) strand(L.x1 + b, ya, L.x2, ya, color, op, cur === 1 ? go : 1);
    if (out) {
      const p = cur === outAt[r.state] ? go : 1, yb = L.footY - 4, xb = L.x2 + b + (r.state === 'held' ? 0.62 : 0.3) * (L.x3 - L.x2 - b);
      const q = el('path', { d: 'M' + (L.x2 + b) + ' ' + ya + 'C' + xb + ' ' + ya + ' ' + xb + ' ' + ya + ' ' + xb + ' ' + yb, fill: 'none', stroke: r.state === 'held' ? C.bad : C.muted, 'stroke-width': 3, 'stroke-dasharray': r.state === 'held' ? 'none' : '5 4', opacity: (dim(r.row) ? 0.3 : 1) * p }, body);
      el('path', { d: 'M' + (xb - 6) + ' ' + (yb - 2) + 'h12l-6 8z', fill: r.state === 'held' ? C.bad : C.muted, opacity: q.getAttribute('opacity') }, body);
    }
    if (cur >= 5 && slot[r.row]) strand(L.x2 + b, ya, L.x3, slot[r.row], color, op, cur === 5 ? go : 1);
  });
  // Columns: the layer bars and their names.
  const bar = (x, y, h, color) => el('rect', { x, y, width: b, height: h, rx: 2, fill: color }, body);
  [[L.x1, 'Bronze', 'as it came', C.bronze, 0], [L.x2, 'Silver', 'cleaned', C.muted, 1], [L.x3, 'Gold', 'one answer', C.hi, 5]].forEach(([x, name, what, color, from]) => {
    txt(body, x + b / 2, L.top - 9, name, { anchor: 'middle', size: 13.5, weight: 700, fill: cur >= from ? color : C.muted });
    if (cur >= from && from < 5) M.silver.forEach((r, i) => bar(x, rowY(i) - L.thick / 2 - 1, L.thick + 2, color));
  });
  if (cur >= 5) M.gold.forEach((g, gi) => {
    const h = g.rows.length * L.thick + 2, y = goldY(gi), bad = isMaya(g) && !M.right, op = traced && !isMaya(g) ? 0.35 : go, x = L.x3 + b + 7, col = bad ? C.bad : isMaya(g) ? C.good : C.ink;
    bar(L.x3, y - h / 2, h, C.hi);
    txt(body, x, y - 9, L.narrow ? g.customer.split('@')[0] : g.customer.split('@')[0] + '@…', { size: L.size }).setAttribute('opacity', op);
    txt(body, x, y + 9, money(g.total), { size: L.narrow ? 14 : 17, weight: 700, fill: col }).setAttribute('opacity', op);
    txt(body, x, y + 24, (bad ? 'wrong, ' : '') + g.orders + (g.orders === 1 ? ' order' : ' orders'), { size: 11.5, fill: bad ? C.bad : C.muted }).setAttribute('opacity', op);
  });
  // Row labels: the raw text on the left, the cleaned value on the silver side.
  M.bronze.forEach((r, i) => {
    const y = rowY(i), v = M.silver[i], op = dim(r.row) ? 0.35 : 1, x = L.x1 - 8, gone = v.state !== 'kept' && cur >= outAt[v.state];
    txt(body, x, y - 2, r.id + (L.narrow ? '' : ' · ' + r.email.split('@')[0]), { size: L.size, weight: 700, anchor: 'end' }).setAttribute('opacity', op);
    txt(body, x, y + 13, '"' + r.amount + '"' + (L.narrow ? '' : ' · ' + r.date), { size: L.narrow ? 11 : 12, anchor: 'end', fill: C.muted }).setAttribute('opacity', op);
    if (cur >= 1 && !(gone && L.narrow)) {
      const clean = v.amount === null ? '"n/a"' : v.amount.toFixed(2), email = (cur >= 2 ? v.customer : r.email).split('@')[0], hot = cur === 1 && v.amount !== null || cur === 2 && M.cleanEmail && v.customer !== r.email;
      const t = txt(body, L.x2 - 7, y + 4, cur === 1 || L.narrow && cur !== 2 ? clean : email + (L.narrow ? '' : ' ' + clean), { size: L.narrow ? 11 : 12, anchor: 'end', weight: hot ? 700 : 400, fill: hot ? C.hi : C.ink });
      t.setAttribute('opacity', op * (cur === 1 ? go : 1)); t.setAttribute('paint-order', 'stroke'); t.setAttribute('stroke', '#ffffff'); t.setAttribute('stroke-width', 3); t.setAttribute('stroke-linejoin', 'round');
    }
  });
  const foot = [];
  if (cur >= 3) foot.push([C.muted, M.dedupe ? 'Dropped: the second copy of W-101' : 'Nothing dropped: both copies of W-101 count']);
  if (cur >= 4) foot.push([C.bad, 'Held for a person to fix: S-78, amount "n/a"']);
  foot.forEach(([color, s], i) => txt(body, 14, L.footY + 22 + i * 17, s, { size: 12, weight: 600, fill: color }));
  if (!foot.length) txt(body, 14, L.footY + 22, 'Each strand is one row.', { size: 12, fill: C.muted });
}

window.lab = {
  get duration() { return M ? M.duration : 10; },
  get markers() { return M ? M.markers : []; },
  get markerLabels() { return M ? M.markerLabels : []; },
  seek(t) { T = Math.min(t, M.duration); draw(); },
  mount(root, params) {
    host = root; M = model(params); T = 0;
    svg = el('svg', { width: '100%', height: '100%', role: 'img', 'aria-label': 'Lineage of six sales rows through the bronze, silver and gold layers, one strand per row' }, root);
    svg.style.display = 'block';
    build(); draw();
    ro = new ResizeObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { if (svg) { build(); draw(); } }); });
    ro.observe(root);
  },
  update(params) { M = model(params); T = 0; build(); draw(); },
  destroy() { if (ro) ro.disconnect(); cancelAnimationFrame(raf); if (svg) svg.remove(); host = svg = M = ro = L = head = body = null; }
};
