// D3 icicle of the agent's trace: the run, its turns, and every step under its turn. Drawn twice with d3.partition:
// above, each band is as wide as the time the step took (model.trace, illustrative ms); below, every step has the same
// width so the quick ones can be read. seek(t) fills the bands that have happened by time t; nothing is timed here.
const KIND = { thought: ['#6d4bbf', 'Thinks'], action: ['#2b59c3', 'Calls a tool'], observation: ['#0f766e', 'Tool answers'], human: ['#b4530f', 'Waits for a person'], final: ['#1f7a4d', 'Replies'] };
const INK = '#1d2433', MUTED = '#5b6475', BAD = '#b42318';
let svg = null, M = null, T = 0, rootEl = null, ro = null, timer = null;
const secs = ms => ms >= 10000 ? Math.round(ms / 1000) + ' s' : (ms / 1000).toFixed(1) + ' s';
const cut = (s, px, size = 11) => { const n = Math.floor(px / (size * 0.56)); return n < 3 ? '' : s.length > n ? s.slice(0, n - 1) + '…' : s; };
function band(g, title, y, h, W, byTime, shown, cur) {
  const tree = d3.hierarchy({ run: true, children: M.trace.turns.map(u => ({ turn: u, children: u.steps.map(i => ({ step: M.steps[i] })) })) })
    .sum(d => d.step ? (byTime ? d.step.ms : 1) : 0);
  d3.partition().size([W - 24, h]).padding(1)(tree);
  g.append('text').attr('x', 12).attr('y', y - 6).attr('font-size', 12).attr('font-weight', 600).attr('fill', INK).text(title);
  tree.descendants().forEach(n => {
    const d = n.data, w = n.x1 - n.x0, hh = n.y1 - n.y0, s = d.step, on = d.run ? true : d.turn ? shown.has(d.turn.steps[0]) : shown.has(s.i);
    const fill = d.run ? '#eef1f5' : d.turn ? '#dbe3f3' : s.status === 'error' ? BAD : KIND[s.kind][0];
    g.append('rect').attr('x', 12 + n.x0).attr('y', y + n.y0).attr('width', Math.max(0.6, w)).attr('height', hh - 1).attr('rx', 2)
      .attr('fill', on ? fill : '#fff').attr('stroke', s && s.i === cur ? INK : on ? 'none' : '#dbe0e8').attr('stroke-width', s && s.i === cur ? 2 : 1);
    const label = d.run ? 'Run · ' + secs(M.trace.totalMs) + ' · ' + M.steps.length + ' steps' : d.turn ? 'Turn ' + d.turn.turn + (byTime ? ' · ' + secs(d.turn.ms) : '') : (s.short || KIND[s.kind][1]) + (byTime ? ' · ' + secs(s.ms) : '');
    const txt = cut(label, w - 8);
    if (txt && on) g.append('text').attr('x', 12 + n.x0 + 5).attr('y', y + n.y0 + hh / 2 + 3).attr('font-size', 11).attr('fill', d.run || d.turn ? INK : '#fff').text(txt);
  });
}
function draw() {
  if (!svg || !M) return;
  const W = rootEl.clientWidth, H = rootEl.clientHeight, narrow = W < 560;
  svg.attr('width', W).attr('height', H).selectAll('*').remove();
  const shown = new Set(M.steps.filter(s => s.start <= T + 1e-6).map(s => s.i)), cur = shown.size ? Math.max(...shown) : -1, s = cur >= 0 ? M.steps[cur] : null;
  const soFar = M.steps.filter(x => shown.has(x.i)).reduce((a, x) => a + x.ms, 0), done = cur === M.steps.length - 1, slow = M.steps[M.trace.slowest.i];
  svg.append('text').attr('x', 12).attr('y', 20).attr('font-size', 14).attr('font-weight', 600).attr('fill', INK).text('Where the time goes · ' + secs(soFar) + ' of ' + secs(M.trace.totalMs));
  const cap = svg.append('foreignObject').attr('x', 12).attr('y', 26).attr('width', W - 24).attr('height', narrow ? 52 : 36);
  cap.append('xhtml:div').style('font', '12.5px/1.35 system-ui,sans-serif').style('color', MUTED).style('max-height', (narrow ? 51 : 34) + 'px').style('overflow', 'hidden')
    .text(done ? Math.round(100 * M.trace.waitingMs / M.trace.totalMs) + ' % of the run was waiting on a timeout or a person. The longest step: ' + (slow.short || KIND[slow.kind][1]) + ', ' + secs(slow.ms) + ' (' + Math.round(100 * M.trace.slowest.share) + ' %).'
      : s ? 'Turn ' + s.loop + ' · ' + KIND[s.kind][1] + ' · ' + secs(s.ms) + ' · ' + s.text : 'The customer writes: ' + M.request);
  const top = narrow ? 98 : 82, legendH = 22, each = Math.max(60, (H - top - legendH - 30) / 2);
  const g = svg.append('g');
  band(g, 'Width = time', top, each, W, true, shown, cur);
  band(g, 'Width = one step each', top + each + 24, each, W, false, shown, cur);
  let lx = 12; const ly = H - 8;
  Object.values(KIND).concat([[BAD, 'Times out']]).forEach(([col, name]) => { const label = narrow ? name.split(' ')[0] : name;
    g.append('rect').attr('x', lx).attr('y', ly - 9).attr('width', 10).attr('height', 10).attr('rx', 2).attr('fill', col);
    g.append('text').attr('x', lx + 14).attr('y', ly).attr('font-size', 11).attr('fill', MUTED).text(label); lx += 22 + label.length * 6.2; });
}
window.lab = {
  get duration() { return M ? M.duration : 25; },
  get markers() { return M ? M.markers : []; },
  mount(root, p) {
    rootEl = root; root.style.cssText = 'height:100%;background:#fff;overflow:hidden';
    svg = d3.select(root).append('svg').attr('role', 'img').attr('aria-label', 'Icicle of the agent run: turns and steps, by time and by step').style('display', 'block').style('font-family', 'system-ui, sans-serif');
    M = model(p); T = 0; draw();
    ro = new ResizeObserver(() => { clearTimeout(timer); timer = setTimeout(draw, 60); }); ro.observe(root);
  },
  update(p) { M = model(p); T = 0; draw(); },
  seek(t) { T = t; draw(); },
  destroy() { clearTimeout(timer); if (ro) ro.disconnect(); if (rootEl) rootEl.replaceChildren(); svg = M = rootEl = ro = timer = null; T = 0; }
};
