// D3 Voronoi: the flat map cut into nearest-neighbour regions. Every point inside a cell is closer to that passage than
// to any other, so the cell the question lands in is its nearest neighbour. seek(t) redraws the exact state at time t
// from model(params). The Voronoi layout only draws borders; distances, order and the kept passages come from the model.
const COL = ['#2b59c3', '#0f766e', '#b4530f'], TINT = ['#e8eefb', '#e3f3f1', '#f8ece0'], INK = '#1d2433', MUTED = '#5b6475', HI = '#c2410c';
const CAP = ['Each cell is the area closer to one passage than to any other: 24 passages, 24 cells.',
  'The question lands in exactly one cell. That passage is its nearest neighbour on this map.',
  'Widen the search: cells are taken in order of distance from the question.',
  'The k passages kept by cosine score are filled in. A ring marks one the flat map would have ranked differently.'];
let svg = null, M = null, T = 0, rootEl = null, ro = null, timer = null;
const clamp = x => Math.max(0, Math.min(1, x)), ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const cut = (s, n) => s.length > n ? s.slice(0, n - 1) + '…' : s;
function text(g, x, y, s, o = {}) {
  return g.append('text').attr('x', x).attr('y', y).attr('fill', o.fill || INK).attr('font-size', o.size || 12).attr('font-weight', o.weight || 400)
    .attr('text-anchor', o.anchor || 'start').attr('stroke', o.halo ? '#fff' : null).attr('stroke-width', o.halo ? 3 : null).attr('paint-order', 'stroke').text(s);
}
function draw() {
  if (!svg || !M) return;
  const W = rootEl.clientWidth, H = rootEl.clientHeight, wide = W >= 640, P = M.phases, t = T;
  svg.attr('width', W).attr('height', H).selectAll('*').remove();
  const step = t < P.question[0] ? 0 : t < P.rank[0] ? 1 : t < P.topk[0] ? 2 : 3;
  const qIn = ease((t - P.question[0]) / 1.0), grow = clamp((t - P.rank[0]) / (P.rank[1] - P.rank[0])), kept = t >= P.topk[0], done = t >= P.context[0];
  text(svg, 12, 20, 'Nearest-neighbour regions · ' + M.question.text, { weight: 600, size: 14 });
  const cap = svg.append('foreignObject').attr('x', 12).attr('y', 26).attr('width', W - 24).attr('height', 36);
  cap.append('xhtml:div').style('font', '12.5px/1.35 system-ui,sans-serif').style('color', MUTED).text(done
    ? M.k + ' kept by cosine score; ' + M.flat.agree + ' of them ' + (M.flat.agree === 1 ? 'is' : 'are') + ' also among the ' + M.k + ' nearest on this flat map' + (M.flat.agree < M.k ? '. Flattening three dimensions to two moves some neighbours.' : '.')
    : CAP[step]);
  // map area (square), list on the right when there is room
  const top = 66, listW = wide ? Math.min(250, W * 0.3) : 0, size = Math.max(60, Math.min(W - listW - 24, H - top - 10));
  const x0 = 12 + Math.max(0, (W - listW - 24 - size) / 2), sx = d3.scaleLinear([-1.08, 1.08], [x0, x0 + size]), sy = d3.scaleLinear([-1.08, 1.08], [top + size, top]);
  const pts = M.chunks.map(c => [sx(c.xy[0]), sy(c.xy[1])]), q = [sx(M.question.xy[0]), sy(M.question.xy[1])];
  const vor = d3.Delaunay.from(pts).voronoi([x0, top, x0 + size, top + size]);
  const keptIds = new Set(M.context.map(c => c.id)), reach = grow * M.chunks[M.flat.order[Math.min(M.chunks.length - 1, M.k + 2)]].d2;
  const g = svg.append('g');
  M.chunks.forEach((c, i) => {
    const isKept = kept && keptIds.has(c.id), inReach = step === 2 && c.d2 <= reach, nearest = step >= 1 && qIn > 0.6 && c.id === M.flat.nearest;
    g.append('path').attr('d', vor.renderCell(i)).attr('fill', isKept ? COL[c.topic] : TINT[c.topic]).attr('fill-opacity', isKept ? 0.55 : inReach || nearest ? 1 : 0.55)
      .attr('stroke', nearest && !kept ? HI : '#fff').attr('stroke-width', nearest && !kept ? 2.5 : 1.5);
  });
  M.chunks.forEach((c, i) => {
    const isKept = kept && keptIds.has(c.id), mismatch = kept && (keptIds.has(c.id) !== (c.rank2d <= M.k));
    g.append('circle').attr('cx', pts[i][0]).attr('cy', pts[i][1]).attr('r', isKept ? 5 : 3.5).attr('fill', COL[c.topic]).attr('stroke', '#fff').attr('stroke-width', 1);
    if (mismatch) g.append('circle').attr('cx', pts[i][0]).attr('cy', pts[i][1]).attr('r', 10).attr('fill', 'none').attr('stroke', INK).attr('stroke-width', 1.5).attr('stroke-dasharray', '3 2');
    if (isKept) text(g, pts[i][0] + 8, pts[i][1] + 4, wide ? c.rank + '. ' + cut(c.title, 22) : String(c.rank), { size: 11.5, weight: 600, halo: true });
  });
  if (step === 2 && reach > 0) g.append('circle').attr('cx', q[0]).attr('cy', q[1]).attr('r', Math.abs(sx(reach) - sx(0))).attr('fill', 'none').attr('stroke', INK).attr('stroke-opacity', 0.5).attr('stroke-dasharray', '4 3');
  if (qIn > 0) {
    const r = 7; g.append('path').attr('d', `M${q[0]},${q[1] - r}L${q[0] + r},${q[1]}L${q[0]},${q[1] + r}L${q[0] - r},${q[1]}Z`).attr('fill', INK).attr('stroke', '#fff').attr('stroke-width', 1.5).attr('opacity', qIn);
    if (!kept) text(g, q[0] + 10, q[1] - 8, 'question', { size: 11.5, weight: 600, halo: true });
  }
  // legend, and the kept list when wide
  M.topics.forEach((name, i) => { const lx = x0 + 6 + i * (size / 3); g.append('rect').attr('x', lx).attr('y', top + size - 16).attr('width', 10).attr('height', 10).attr('rx', 2).attr('fill', COL[i]);
    text(g, lx + 14, top + size - 7, wide ? name : name.split(' ')[0], { size: 11, fill: MUTED, halo: true }); });
  if (wide) {
    const lx = W - listW + 4; text(svg, lx, top + 12, kept ? 'Sent to the model (top ' + M.k + ')' : 'Nearest on the map', { weight: 600, size: 12.5 });
    const rows = kept ? M.context.map(c => [c.rank + '. ' + cut(c.title, 26), 'cosine ' + c.sim.toFixed(3) + (c.rank2d > M.k ? ' · map rank ' + c.rank2d : ''), COL[c.topic]])
      : step >= 1 && qIn > 0.6 ? M.flat.order.slice(0, step === 2 ? Math.max(1, M.chunks.filter(c => c.d2 <= reach).length) : 1).slice(0, 8).map(id => { const c = M.chunks.find(x => x.id === id); return [cut(c.title, 28), 'distance ' + c.d2.toFixed(2), COL[c.topic]]; }) : [];
    rows.forEach((r, i) => { const y = top + 34 + i * 34; svg.append('rect').attr('x', lx).attr('y', y - 11).attr('width', 4).attr('height', 26).attr('fill', r[2]);
      text(svg, lx + 10, y, r[0], { size: 12, weight: 600 }); text(svg, lx + 10, y + 14, r[1], { size: 11, fill: MUTED }); });
  }
}
window.lab = {
  get duration() { return M ? M.duration : 12; },
  get markers() { return M ? M.markers : []; },
  mount(root, p) {
    rootEl = root; root.style.cssText = 'height:100%;background:#fff;overflow:hidden';
    svg = d3.select(root).append('svg').attr('role', 'img').attr('aria-label', 'Voronoi map of policy passages around the question').style('display', 'block').style('font-family', 'system-ui, sans-serif');
    M = model(p); T = 0; draw();
    ro = new ResizeObserver(() => { clearTimeout(timer); timer = setTimeout(draw, 60); }); ro.observe(root);
  },
  update(p) { M = model(p); T = 0; draw(); },
  seek(t) { T = t; draw(); },
  destroy() { clearTimeout(timer); if (ro) ro.disconnect(); if (rootEl) rootEl.replaceChildren(); svg = M = rootEl = ro = timer = null; T = 0; }
};
