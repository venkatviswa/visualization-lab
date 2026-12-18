// Sankey: D3 + d3-sankey. Band width is the number of conversations, so every one of the 1,000 stays visible
// from channel to outcome. Layout is computed once per update or resize; seek(t) only draws in the bands stage by stage.
const COLOR = { channel: '#5b6475', agent: '#2b59c3', resolved: '#1f7a4d', human: '#b4530f', humanResolved: '#0f766e', tier2: '#b42318' };
const COLUMN = { channel: 'Channel', agent: 'First answer', human: 'Hand-off', resolved: 'Outcome', humanResolved: 'Outcome', tier2: 'Outcome' };
const FONT = 'system-ui, -apple-system, Segoe UI, sans-serif', DRAW = 1.1;
let root = null, svg = null, M = null, G = null, T = 0, ro = null, resizeTimer = 0, size = '';

const clamp = v => Math.max(0, Math.min(1, v));
// Room above the bands for a wrapped title and note; fixed per width, so the bands never jump between steps.
const headRoom = narrow => narrow ? 124 : 92;
// SVG text does not wrap: break `s` into tspans no wider than `width`.
function wrap(node, s, width, lineHeight) {
  node.text(null);
  const x = node.attr('x'); let line = [], tspan = node.append('tspan').attr('x', x);
  for (const word of s.split(' ')) {
    line.push(word); tspan.text(line.join(' '));
    if (line.length > 1 && tspan.node().getComputedTextLength() > width) {
      line.pop(); tspan.text(line.join(' ')); line = [word];
      tspan = node.append('tspan').attr('x', x).attr('dy', lineHeight).text(word);
    }
  }
}
// How far stage k has drawn in at time t: stage 0 (the channels) is there from the start.
const reveal = (k, t) => k === 0 ? 1 : clamp((t - k * M.STEP) / DRAW);

function layout() {
  const W = root.clientWidth, H = root.clientHeight, narrow = W < 560;
  // d3-sankey replaces source/target ids with node objects and adds x0, y0, width, ... so hand it copies.
  // Zero-value bands (no escalations) are left out: d3-sankey would still give them a node and padding.
  const nodes = M.nodes.filter(n => n.value > 0).map(n => Object.assign({}, n));
  const links = M.links.filter(l => l.value > 0).map(l => Object.assign({}, l));
  G = d3.sankey().nodeId(d => d.id).nodeWidth(narrow ? 10 : 14).nodePadding(narrow ? 14 : 20)
    .nodeSort(null) // keep the model's order in every column, so bands do not swap places when a slider moves
    .extent([[narrow ? 4 : 12, headRoom(narrow)], [W - (narrow ? 4 : 12), H - 12]])({ nodes, links });
  // Columns come from node.layer (after alignment), not node.depth: justify moves every outcome to the last column.
  G.last = d3.max(G.nodes, n => n.layer);
}

function draw() {
  if (!svg || !M || !G) return;
  const W = root.clientWidth, H = root.clientHeight, narrow = W < 560, last = M.steps.length - 1;
  svg.attr('width', W).attr('height', H);
  const cur = Math.min(last, Math.floor(T / M.STEP + 1e-6)), s = M.steps[cur];
  const done = T >= last * M.STEP + DRAW + 0.3;
  const head = svg.selectAll('g.head').data([0]).join(e => {
    const g = e.append('g').attr('class', 'head');
    g.append('text').attr('class', 'title').attr('x', 12).attr('y', 24).attr('fill', '#1d2433').attr('font-weight', 700).attr('font-family', FONT);
    g.append('text').attr('class', 'sub').attr('x', 12).attr('font-family', FONT);
    return g;
  });
  head.select('.title').attr('font-size', narrow ? 15 : 17).call(n => wrap(n, 'Step ' + (cur + 1) + ' of ' + M.steps.length + ' · ' + s.title, W - 24, 19));
  const titleLines = head.select('.title').selectAll('tspan').size();
  head.select('.sub').attr('y', 48 + (titleLines - 1) * 19).attr('font-size', narrow ? 12.5 : 13.5).attr('fill', done ? '#1d2433' : '#5b6475')
    .call(n => wrap(n, done ? M.summary : s.note, W - 24, 16));

  // Column headings, shown with the first node of their column.
  const cols = d3.groups(G.nodes, n => n.layer).map(([layer, ns]) => ({ layer, name: COLUMN[ns[0].kind], x0: ns[0].x0, x1: ns[0].x1, stage: d3.min(ns, n => n.stage) }));
  svg.selectAll('text.col').data(cols, d => d.layer).join('text').attr('class', 'col')
    .attr('font-family', FONT).attr('font-size', 11).attr('font-weight', 600).attr('letter-spacing', '0.04em').attr('fill', '#9aa3b2')
    .attr('y', headRoom(narrow) - 12)
    .attr('x', d => d.layer === 0 ? d.x0 : d.layer === G.last ? d.x1 : (d.x0 + d.x1) / 2)
    .attr('text-anchor', d => d.layer === 0 ? 'start' : d.layer === G.last ? 'end' : 'middle')
    .attr('opacity', d => reveal(d.stage, T) > 0.7 ? 1 : 0)
    .text(d => d.name.toUpperCase());

  const path = d3.sankeyLinkHorizontal();
  svg.selectAll('g.links').data([0]).join('g').attr('class', 'links').attr('fill', 'none')
    .selectAll('path').data(G.links, d => d.source.id + '>' + d.target.id).join(e => e.append('path').call(p => p.append('title')))
    .attr('d', path).attr('stroke', d => COLOR[d.target.kind]).attr('stroke-width', d => Math.max(1, d.width))
    .attr('stroke-opacity', d => d.stage === cur && !done ? 0.55 : 0.38)
    .each(function (d) {
      const len = this.getTotalLength(), f = reveal(d.stage, T);
      this.setAttribute('stroke-dasharray', len + ' ' + len);
      this.setAttribute('stroke-dashoffset', len * (1 - f));
      this.setAttribute('visibility', f > 0 ? 'visible' : 'hidden');
    })
    .select('title').text(d => d.source.label + ' → ' + d.target.label + ': ' + d.value + ' conversations');

  // A node appears as its incoming bands arrive. Labels sit right of the node in the left half and left of it in the
  // right half, so a middle label never runs into the next column's label.
  const shown = n => clamp((reveal(n.stage, T) - 0.75) / 0.25);
  const node = svg.selectAll('g.nodes').data([0]).join('g').attr('class', 'nodes')
    .selectAll('g.n').data(G.nodes, d => d.id).join(e => {
      const g = e.append('g').attr('class', 'n');
      g.append('rect').attr('rx', 2); g.append('text').attr('class', 'l'); g.append('text').attr('class', 'v'); g.append('title');
      return g;
    })
    .attr('opacity', shown);
  node.select('rect').attr('x', d => d.x0).attr('y', d => d.y0).attr('width', d => d.x1 - d.x0).attr('height', d => Math.max(1, d.y1 - d.y0))
    .attr('fill', d => COLOR[d.kind]);
  const left = d => d.layer >= G.last / 2, lx = d => left(d) ? d.x0 - 6 : d.x1 + 6, anchor = d => left(d) ? 'end' : 'start';
  const twoLines = d => d.y1 - d.y0 >= 34;
  const halo = sel => sel.attr('paint-order', 'stroke').attr('stroke', '#ffffff').attr('stroke-width', 4).attr('stroke-linejoin', 'round');
  node.select('text.l').call(halo).attr('font-family', FONT).attr('font-size', narrow ? 11.5 : 13).attr('font-weight', 600).attr('fill', '#1d2433')
    .attr('x', lx).attr('text-anchor', anchor).attr('y', d => (d.y0 + d.y1) / 2 + (twoLines(d) ? -3 : 4))
    .text(d => twoLines(d) ? d.label : d.label + ' · ' + d.value);
  node.select('text.v').call(halo).attr('font-family', FONT).attr('font-size', narrow ? 11 : 12.5).attr('fill', d => COLOR[d.kind])
    .attr('x', lx).attr('text-anchor', anchor).attr('y', d => (d.y0 + d.y1) / 2 + 13)
    .text(d => twoLines(d) ? d.value + ' (' + Math.round(d.value / M.TOTAL * 100) + ' %)' : '');
  node.select('title').text(d => d.label + ': ' + d.value + ' of ' + M.TOTAL + ' conversations');
}

window.lab = {
  get duration() { return M ? M.duration : 10; },
  get markers() { return M ? M.markers : []; },
  get markerLabels() { return M ? M.markerLabels : []; },
  seek(t) { T = Math.min(t, M ? M.duration : t); draw(); },
  mount(r, params) {
    root = r; M = model(params); T = 0;
    svg = d3.select(root).append('svg').style('display', 'block').style('background', '#ffffff')
      .attr('role', 'img').attr('aria-label', 'Sankey diagram: where 1,000 customer conversations go, from channel to AI agent to outcome');
    layout(); draw();
    // Watch root itself, not the window: the host adds its status and control rows after mount, which shrinks root.
    ro = new ResizeObserver(() => {
      const now = root.clientWidth + 'x' + root.clientHeight;
      if (now === size) return; size = now;
      clearTimeout(resizeTimer); resizeTimer = setTimeout(() => { layout(); draw(); }, 60);
    });
    ro.observe(root);
  },
  update(params) { M = model(params); T = 0; layout(); draw(); },
  destroy() { if (ro) ro.disconnect(); clearTimeout(resizeTimer); if (svg) svg.remove(); svg = null; M = null; G = null; }
};
