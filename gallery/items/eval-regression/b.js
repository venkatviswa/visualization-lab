// Every test case as one square, grouped, in the same place for both versions. A pass rate becomes something you can count, and
// the squares that broke are marked with a cross as well as a colour. seek(t) draws any time exactly.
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
const pct = x => Math.round(x * 1000) / 10 + '%';

function build() {
  svg.textContent = '';
  const k = Math.min(1.6, Math.max(1, Math.min(host.clientWidth / 780, host.clientHeight / 460)));
  const W = Math.max(300, host.clientWidth / k), H = Math.max(300, host.clientHeight / k), narrow = W < 600, lines = narrow ? 4 : 2, top = 36 + lines * 18 + 6, foot = narrow ? 44 : 30;
  svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
  el('rect', { x: 0, y: 0, width: W, height: H, fill: '#ffffff' }, svg);
  const gridX = narrow ? 14 : 170, gridW = W - gridX - (narrow ? 14 : 100), blockH = (H - top - foot) / 4, room = blockH - (narrow ? 28 : 14), n = M.groups[0].n;
  // The largest square that fits every case of a group in its block.
  let cell = 8, cols = 10;
  for (let c = 5; c <= n; c++) { const q = Math.min(26, gridW / c, room / Math.ceil(n / c)); if (q > cell) { cell = q; cols = c; } }
  L = { W, H, narrow, lines, top, blockH, gridX, cell, cols, foot };
  head = { title: txt(svg, 14, 24, '', { size: narrow ? 14.5 : 16, weight: 700 }), note: Array.from({ length: lines }, (_, i) => txt(svg, 14, 44 + i * 18, '', { size: narrow ? 12.5 : 13.5, fill: C.muted })) };
  body = el('g', {}, svg);
}

// kind: none (not run), pass, fail, or a change: newPass, newFail.
function square(parent, x, y, q, kind, quiet) {
  const look = { none: [C.soft, C.line], pass: [C.goodTint, 'none'], fail: ['#ffffff', C.muted], newPass: [C.good, C.good], newFail: [C.bad, C.bad] }[kind], g = el('g', { opacity: quiet ? 0.45 : 1 }, parent), p = q * 0.3;
  el('rect', { x: x + 1.2, y: y + 1.2, width: q - 2.4, height: q - 2.4, rx: Math.min(4, q * 0.2), fill: look[0], stroke: look[1], 'stroke-width': 1.2 }, g);
  if (kind === 'none') return;
  const cx = x + q / 2, cy = y + q / 2, s = q / 2 - p, white = kind === 'newPass' || kind === 'newFail';
  const d = kind === 'pass' || kind === 'newPass' ? 'M' + (cx - s) + ' ' + cy + 'l' + s * 0.7 + ' ' + s * 0.8 + 'l' + s * 1.3 + ' ' + -s * 1.6 : 'M' + (cx - s) + ' ' + (cy - s) + 'l' + 2 * s + ' ' + 2 * s + 'M' + (cx + s) + ' ' + (cy - s) + 'l' + -2 * s + ' ' + 2 * s;
  el('path', { d, fill: 'none', stroke: white ? '#ffffff' : kind === 'pass' ? C.good : C.muted, 'stroke-width': Math.max(1.4, q * 0.1), 'stroke-linecap': 'round' }, g);
}

function draw() {
  if (!L) return;
  const cur = Math.min(M.steps.length - 1, Math.floor(T / M.STEP + 1e-6)), s = M.steps[cur], done = T >= M.duration - 0.05, into = done ? 9 : T - cur * M.STEP;
  head.title.textContent = 'Step ' + (cur + 1) + ' of ' + M.steps.length + ' · ' + s.title;
  head.title.setAttribute('fill', cur === 5 ? (M.ship && !M.escaped ? C.good : C.bad) : C.ink);
  const lines = wrap(done ? M.summary : s.note, L.W - 28, L.narrow ? 12.5 : 13.5, L.lines);
  head.note.forEach((n, i) => { n.textContent = lines[i] || ''; });
  body.textContent = '';
  // Steps 2 and 3 fill the squares from left to right, as a run would.
  const shown = cur === 1 || cur === 2 ? Math.min(1, into / 1.4) : 1;
  M.groups.forEach((g, gi) => {
    const y = L.top + gi * L.blockH, gy = y + (L.narrow ? 20 : 4), fell = cur >= 3 && g.points < 0;
    if (gi) el('line', { x1: 14, y1: y - 3, x2: L.W - 14, y2: y - 3, stroke: C.line }, body);
    const rate = cur === 0 ? g.n + ' cases' : cur < 3 ? (cur === 1 ? pct(g.rateNow) : '') : pct(g.rateNow) + ' to ' + pct(g.rateNew);
    txt(body, 14, y + (L.narrow ? 13 : 20), g.label, { size: L.narrow ? 12.5 : 14, weight: 700, fill: fell ? C.bad : C.ink });
    if (L.narrow) txt(body, L.W - 14, y + 13, rate, { size: 12, anchor: 'end', weight: fell ? 700 : 400, fill: fell ? C.bad : C.muted });
    else {
      txt(body, 14, y + 38, rate, { size: 12.5, weight: fell ? 700 : 400, fill: fell ? C.bad : C.muted });
      if (cur >= 3) txt(body, L.W - 14, y + 20, g.newPass ? g.newPass + ' fixed' : '', { size: 13, weight: 700, anchor: 'end', fill: C.good });
      if (cur >= 3) txt(body, L.W - 14, y + (g.newPass ? 38 : 20), g.newFail ? g.newFail + ' broken' : '', { size: 13, weight: 700, anchor: 'end', fill: C.bad });
    }
    g.cases.forEach((c, i) => {
      const ran = i < shown * g.n - 1e-6 || shown === 1, was = c === 'stillPass' || c === 'newFail' ? 'pass' : 'fail', is = c === 'stillPass' || c === 'newPass' ? 'pass' : 'fail';
      const kind = cur === 0 ? 'none' : cur === 1 ? (ran ? was : 'none') : cur === 2 ? (ran ? is : was) : c === 'stillPass' ? 'pass' : c === 'stillFail' ? 'fail' : c;
      square(body, L.gridX + (i % L.cols) * L.cell, gy + Math.floor(i / L.cols) * L.cell, L.cell, kind, cur === 4 && M.newFail > 0 && c !== 'newFail');
    });
  });
  if (cur >= 1) {
    const legend = cur < 3 ? [['pass', 'passes'], ['fail', 'fails']] : [['pass', 'still passes'], ['newPass', M.newPass + ' fixed'], ['newFail', M.newFail + ' broken'], ['fail', 'still fails']], w = L.narrow ? 100 : 122;
    legend.forEach(([kind, label], i) => { const x = 14 + i * w * (L.narrow ? 0.98 : 1), y = L.H - 24; square(body, x, y, 16, kind); txt(body, x + 21, y + 12, label, { size: L.narrow ? 11.5 : 12.5 }); });
    if (!L.narrow) txt(body, L.W - 14, L.H - 12, 'Average ' + (cur === 1 ? pct(M.avgNow) : pct(M.avgNow) + ' to ' + pct(M.avgNew)), { size: 13, weight: 700, anchor: 'end' });
  }
}

window.lab = {
  get duration() { return M ? M.duration : 10; },
  get markers() { return M ? M.markers : []; },
  get markerLabels() { return M ? M.markerLabels : []; },
  seek(t) { T = Math.min(t, M.duration); draw(); },
  mount(root, params) {
    host = root; M = model(params); T = 0;
    svg = el('svg', { width: '100%', height: '100%', role: 'img', 'aria-label': 'Every test case as a square, grouped by topic, marked as still passing, fixed, broken or still failing' }, root);
    svg.style.display = 'block';
    build(); draw();
    ro = new ResizeObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { if (svg) { build(); draw(); } }); });
    ro.observe(root);
  },
  update(params) { M = model(params); T = 0; build(); draw(); },
  destroy() { if (ro) ro.disconnect(); cancelAnimationFrame(raf); if (svg) svg.remove(); host = svg = M = ro = L = head = body = null; }
};
