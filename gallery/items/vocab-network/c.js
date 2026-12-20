// Word cloud: D3 + d3-cloud. Each term is sized by its degree (how many other terms it links to, from the model) and
// coloured by theme; with a focus term, it and its neighbours stay dark and the rest fade. The layout is computed once per
// update or resize from a seeded random source, so the cloud is stable; seek(t) only reveals terms in the model's order.
const COLORS = ['#2b59c3', '#0f766e', '#b4530f'], MUTED = '#c3c9d4', INK = '#1d2433', SUB = '#5b6475', FONT = 'system-ui, -apple-system, Segoe UI, sans-serif';
let root = null, svg = null, M = null, placed = [], T = 0, ro = null, timer = 0;
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function layout() {
  const W = root.clientWidth, H = root.clientHeight - 84, lo = Math.min(...M.terms.map(t => t.degree)), hi = Math.max(...M.terms.map(t => t.degree));
  let scale = 1;
  for (let attempt = 0; attempt < 6; attempt++) {
    const top = Math.max(20, Math.min(46, W / 16)) * scale, size = d3.scaleLinear().domain([lo, Math.max(hi, lo + 1)]).range([top * 0.5, top]);
    let out = [];
    d3.layout.cloud().size([Math.max(60, W - 16), Math.max(60, H)]).words(M.terms.map(t => ({ text: t.name, src: t })))
      .padding(5).rotate(0).font(FONT).fontWeight(600).fontSize(d => size(d.src.degree)).random(rng(7)).timeInterval(Infinity).on('end', w => { out = w; }).start();
    placed = out;
    if (out.length === M.terms.length) break;
    scale *= 0.85;
  }
}
function draw() {
  if (!svg || !M) return;
  const W = root.clientWidth, H = root.clientHeight, focused = !!M.focusId, at = T >= M.focusAt;
  svg.attr('width', W).attr('height', H).selectAll('*').remove();
  svg.append('text').attr('x', 12).attr('y', 21).attr('font-size', 14).attr('font-weight', 600).attr('fill', INK).attr('font-family', FONT).text('Which terms are the hubs?');
  const cap = svg.append('foreignObject').attr('x', 12).attr('y', 27).attr('width', W - 24).attr('height', 36);
  cap.append('xhtml:div').style('font', '12.5px/1.35 ' + FONT).style('color', SUB).style('max-height', '34px').style('overflow', 'hidden')
    .text(focused && at ? M.summary : 'Bigger means linked to more of the other terms. Position means nothing.');
  M.themes.forEach((name, i) => { const x = 12 + i * Math.min(150, (W - 24) / M.themes.length);
    svg.append('rect').attr('x', x).attr('y', 68).attr('width', 10).attr('height', 10).attr('rx', 2).attr('fill', COLORS[i]);
    svg.append('text').attr('x', x + 14).attr('y', 77).attr('font-size', 11.5).attr('fill', SUB).attr('font-family', FONT).text(name); });
  const g = svg.append('g').attr('transform', `translate(${W / 2},${84 + (H - 84) / 2})`);
  placed.forEach(d => { const t = d.src, dim = focused && at && !t.highlighted;
    g.append('text').attr('text-anchor', 'middle').attr('font-family', FONT).attr('font-weight', 600).attr('font-size', d.size).attr('transform', `translate(${d.x},${d.y})`)
      .attr('fill', dim ? MUTED : COLORS[t.themeIndex]).attr('opacity', Math.max(0, Math.min(1, (T - t.revealAt) / 0.3)))
      .attr('text-decoration', focused && at && t.isFocus ? 'underline' : null).text(d.text)
      .append('title').text(t.name + ': linked to ' + t.degree + ' other terms (' + t.theme + ')'); });
}
window.lab = {
  get duration() { return M ? M.duration : 12; },
  get markers() { return M ? M.markers : []; },
  mount(r, p) {
    root = r; root.style.cssText = 'height:100%;background:#fff;overflow:hidden'; M = model(p); T = 0;
    svg = d3.select(root).append('svg').style('display', 'block').attr('role', 'img').attr('aria-label', 'Word cloud of data governance terms sized by how many other terms each links to');
    layout(); draw();
    ro = new ResizeObserver(() => { clearTimeout(timer); timer = setTimeout(() => { if (svg) { layout(); draw(); } }, 120); }); ro.observe(root);
  },
  update(p) { M = model(p); T = 0; layout(); draw(); },
  seek(t) { T = t; draw(); },
  destroy() { clearTimeout(timer); if (ro) ro.disconnect(); if (root) root.replaceChildren(); svg = null; M = null; placed = []; root = null; ro = null; T = 0; }
};
