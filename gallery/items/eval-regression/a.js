// Before and after for each group on one percent scale: a ring for the version in use, a filled dot for the new one, a line between.
// The average has its own row on top, so the learner sees it rise first and the group that fell only when the rows open.
const NS = 'http://www.w3.org/2000/svg';
const C = { ink: '#1d2433', muted: '#5b6475', line: '#dbe0e8', accent: '#2b59c3', good: '#1f7a4d', bad: '#b42318', soft: '#f4f6f9', goodTint: '#e6f4ec', badTint: '#fdecea' };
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
const ease = k => { k = Math.min(1, Math.max(0, k)); return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; };

const pct = x => Math.round(x * 1000) / 10 + '%', signed = n => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n);

function build() {
  svg.textContent = '';
  const k = Math.min(1.6, Math.max(1, Math.min(host.clientWidth / 780, host.clientHeight / 460)));
  const W = Math.max(300, host.clientWidth / k), H = Math.max(300, host.clientHeight / k), narrow = W < 600, lines = narrow ? 4 : 2, top = 36 + lines * 18 + 4;
  svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
  el('rect', { x: 0, y: 0, width: W, height: H, fill: '#ffffff' }, svg);
  const axisY = H - 56, x0 = narrow ? 24 : 190, x1 = W - (narrow ? 66 : 112);
  L = { W, H, narrow, lines, top, axisY, rowH: (axisY - top - 6) / 5, X: r => x0 + (r - 0.5) / 0.5 * (x1 - x0), x0, x1, size: narrow ? 12.5 : 14 };
  head = { title: txt(svg, 14, 24, '', { size: narrow ? 14.5 : 16, weight: 700 }), note: Array.from({ length: lines }, (_, i) => txt(svg, 14, 44 + i * 18, '', { size: narrow ? 12.5 : 13.5, fill: C.muted })) };
  for (const r of [0.5, 0.6, 0.7, 0.8, 0.9, 1]) {
    el('line', { x1: L.X(r), y1: top + 4, x2: L.X(r), y2: axisY, stroke: C.line }, svg);
    txt(svg, L.X(r), axisY + 15, Math.round(r * 100) + (r === 1 || !narrow ? '%' : ''), { size: 11.5, anchor: 'middle', fill: C.muted });
  }
  body = el('g', {}, svg);
}

function row(i, name, now, next, points, o) {
  const y = L.top + (i + 0.5) * L.rowH + (L.narrow ? 7 : 0), col = points < 0 ? C.bad : points > 0 ? C.good : C.muted, r = o.strong ? 8 : 6.5;
  if (o.band) el('rect', { x: 4, y: L.top + i * L.rowH + 2, width: L.W - 8, height: L.rowH - 4, rx: 8, fill: o.band }, body);
  if (L.narrow) txt(body, 14, y - 14, name, { size: L.size, weight: o.strong ? 700 : 600 });
  else { txt(body, 14, y + (o.sub ? -2 : 5), name, { size: L.size, weight: o.strong ? 700 : 600 }); if (o.sub) txt(body, 14, y + 14, o.sub, { size: 11.5, fill: C.muted }); }
  if (o.now === 0) return;
  const a = L.X(now), b = a + (L.X(next) - a) * o.next, dir = b < a ? -1 : 1;
  if (o.next > 0 && Math.abs(b - a) > r * 2) el('line', { x1: a + dir * r, y1: y, x2: b - dir * r, y2: y, stroke: col, 'stroke-width': o.strong ? 4 : 3, opacity: 0.55 }, body);
  if (o.next > 0) el('circle', { cx: b, cy: y, r, fill: col }, body);
  el('circle', { cx: a, cy: y, r, fill: o.next > 0 && points === 0 ? col : '#ffffff', stroke: C.ink, 'stroke-width': 2 }, body);
  if (o.next === 1) {
    txt(body, L.W - 12, y + (L.narrow ? 4 : 1), signed(points) + (L.narrow ? '' : points === 1 || points === -1 ? ' point' : ' points'), { size: L.size, weight: 700, anchor: 'end', fill: col });
    if (!L.narrow) txt(body, L.W - 12, y + 16, pct(now) + ' to ' + pct(next), { size: 11.5, anchor: 'end', fill: C.muted });
  } else txt(body, L.W - 12, y + 5, pct(now), { size: L.size, weight: 600, anchor: 'end' });
}

function draw() {
  if (!L) return;
  const cur = Math.min(M.steps.length - 1, Math.floor(T / M.STEP + 1e-6)), s = M.steps[cur], done = T >= M.duration - 0.05, into = done ? 9 : T - cur * M.STEP, go = ease(into / 1);
  const verdict = cur === 5, vcol = M.ship && !M.escaped ? C.good : C.bad;
  head.title.textContent = 'Step ' + (cur + 1) + ' of ' + M.steps.length + ' · ' + s.title;
  head.title.setAttribute('fill', verdict ? vcol : C.ink);
  const lines = wrap(done ? M.summary : s.note, L.W - 28, L.narrow ? 12.5 : 13.5, L.lines);
  head.note.forEach((n, i) => { n.textContent = lines[i] || ''; });
  body.textContent = '';
  row(0, 'Average of all cases', M.avgNow, M.avgNew, M.avgPoints, { strong: true, band: C.soft, now: cur >= 1 ? 1 : 0, next: cur < 2 ? 0 : cur === 2 ? go : 1, sub: M.total + ' cases' });
  M.groups.forEach((g, i) => row(i + 1, g.label, g.rateNow, g.rateNew, g.points, { now: cur >= 1 ? 1 : 0, next: cur < 3 ? 0 : cur === 3 ? go : 1, band: cur >= 3 && g.points < 0 ? C.badTint : 'none',
    sub: cur >= 4 && (g.newFail || g.newPass) ? [g.newPass && g.newPass + ' fixed', g.newFail && g.newFail + ' broken'].filter(Boolean).join(', ') : g.n + ' cases' }));
  const y = L.H - 14;
  if (cur >= 1) {
    el('circle', { cx: 20, cy: y - 4, r: 5.5, fill: '#ffffff', stroke: C.ink, 'stroke-width': 2 }, body); txt(body, 31, y, 'now', { size: 12 });
    if (cur >= 2) { el('circle', { cx: 74, cy: y - 4, r: 5.5, fill: C.good }, body); txt(body, 85, y, L.narrow ? 'new, better' : 'new version, better', { size: 12 }); const x = L.narrow ? 164 : 214; el('circle', { cx: x, cy: y - 4, r: 5.5, fill: C.bad }, body); txt(body, x + 11, y, 'worse', { size: 12 }); }
  }
  if (!L.narrow) txt(body, L.x1, y, 'share of cases passed', { size: 11.5, anchor: 'end', fill: C.muted });
}

window.lab = {
  get duration() { return M ? M.duration : 10; },
  get markers() { return M ? M.markers : []; },
  get markerLabels() { return M ? M.markerLabels : []; },
  seek(t) { T = Math.min(t, M.duration); draw(); },
  mount(root, params) {
    host = root; M = model(params); T = 0;
    svg = el('svg', { width: '100%', height: '100%', role: 'img', 'aria-label': 'Pass rate before and after a change, for the average and for each group of test cases' }, root);
    svg.style.display = 'block';
    build(); draw();
    ro = new ResizeObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { if (svg) { build(); draw(); } }); });
    ro.observe(root);
  },
  update(params) { M = model(params); T = 0; build(); draw(); },
  destroy() { if (ro) ro.disconnect(); cancelAnimationFrame(raf); if (svg) svg.remove(); host = svg = M = ro = L = head = body = null; }
};
