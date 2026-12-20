// Plain SVG journey map with Lucide icons (a composition: svg + lucide). One column per scene, from Maria's side: what
// she sees, which systems are busy, and a line for how it feels. Stages she does not witness are faded. Everything shown
// comes from model.journey; seek(t) reveals the stages reached by time t. On a narrow screen the stages run down the page.
const C = { ink: '#1d2433', muted: '#5b6475', line: '#dbe0e8', soft: '#f4f6f9', good: '#1f7a4d', ok: '#2b59c3', warn: '#b4530f', bad: '#b42318' };
const FEEL = { '2': ['Delighted', C.good], '1': ['Relieved', C.good], '0': ['Neutral', C.ok], '-1': ['Impatient', C.warn], '-2': ['Let down', C.bad] };
const NS = 'http://www.w3.org/2000/svg';
let rootEl = null, svg = null, M = null, T = 0, ro = null, timer = null;
function el(tag, attrs, parent, textContent) {
  const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]);
  if (textContent !== undefined) n.textContent = textContent; (parent || svg).appendChild(n); return n;
}
function para(parent, x, y, w, h, textContent, css) {
  const fo = el('foreignObject', { x, y, width: Math.max(1, w), height: Math.max(1, h) }, parent), d = document.createElement('div');
  d.style.cssText = 'font:12px/1.3 system-ui,sans-serif;color:' + C.ink + ';overflow:hidden;max-height:' + Math.max(1, h) + 'px;' + (css || ''); d.textContent = textContent; fo.appendChild(d); return fo;
}
function icon(parent, name, x, y, size, title) {
  const key = String(name).replace(/(^|-)([a-z0-9])/g, (m, p, c) => c.toUpperCase()), node = lucide.createElement(lucide[key] || lucide.Circle);
  for (const [k, v] of Object.entries({ x, y, width: size, height: size, stroke: C.muted, 'stroke-width': 1.8, 'aria-label': title, role: 'img' })) node.setAttribute(k, v);
  parent.appendChild(node);
}
function face(parent, cx, cy, r, feeling, faded) {
  const col = FEEL[feeling][1], g = el('g', { opacity: faded ? 0.45 : 1 }, parent);
  el('circle', { cx, cy, r, fill: '#fff', stroke: col, 'stroke-width': 2 }, g);
  el('circle', { cx: cx - r * 0.35, cy: cy - r * 0.2, r: r * 0.11, fill: col }, g); el('circle', { cx: cx + r * 0.35, cy: cy - r * 0.2, r: r * 0.11, fill: col }, g);
  const bend = feeling * r * 0.18; el('path', { d: `M${cx - r * 0.42},${cy + r * 0.32} Q${cx},${cy + r * 0.32 + bend} ${cx + r * 0.42},${cy + r * 0.32}`, fill: 'none', stroke: col, 'stroke-width': 2, 'stroke-linecap': 'round' }, g);
}
function draw() {
  if (!svg || !M) return;
  const W = rootEl.clientWidth, H = rootEl.clientHeight, narrow = W < 640, J = M.journey, n = J.length, sys = Object.fromEntries(M.systems.map(s => [s.id, s]));
  svg.setAttribute('width', W); svg.setAttribute('height', H); svg.replaceChildren();
  const reached = J.filter(j => j.start <= T + 1e-6).length, cur = J[Math.max(0, reached - 1)], done = T >= M.duration - 1e-6;
  el('text', { x: 12, y: 21, 'font-size': 14, 'font-weight': 600, fill: C.ink }, svg, 'Maria\'s journey · ' + (M.style === 'event' ? 'event-driven' : 'point-to-point') + (M.outage ? ', billing down' : ''));
  para(svg, 12, 27, W - 24, narrow ? 34 : 18, done ? M.outcome : cur.title + ': ' + cur.sees + ' (' + FEEL[cur.feeling][0].toLowerCase() + ').', 'color:' + C.muted + ';font-size:12.5px');
  const top = narrow ? 68 : 54;
  if (narrow) {
    const rowH = (H - top - 6) / n;
    J.forEach((j, k) => { const y = top + k * rowH, on = k < reached, g = el('g', { opacity: on ? (j.seen ? 1 : 0.5) : 0.12 });
      el('rect', { x: 8, y: y + 1, width: W - 16, height: rowH - 3, rx: 6, fill: k === reached - 1 ? '#eef3fd' : C.soft }, g);
      face(g, 28, y + rowH / 2, Math.min(13, rowH / 2 - 4), j.feeling, false);
      el('text', { x: 50, y: y + Math.min(17, rowH / 2), 'font-size': 12, 'font-weight': 600, fill: C.ink }, g, j.title.length > 30 ? j.title.slice(0, 29) + '…' : j.title);
      if (rowH > 34) para(g, 50, y + Math.min(20, rowH / 2 + 2), W - 62 - j.systems.length * 20, rowH - 24, j.sees, 'font-size:11.5px;color:' + C.muted);
      j.systems.forEach((id, i) => icon(g, sys[id].icon, W - 30 - i * 20, y + rowH / 2 - 8, 16, sys[id].name)); });
    return;
  }
  const labelW = 118, colW = (W - 24 - labelW) / n, x0 = 12 + labelW, rows = { stage: top, sees: top + 44, systems: top + 44 + 70 }, feelTop = rows.systems + 62, feelH = Math.max(50, H - feelTop - 26);
  [['Stage', rows.stage + 16], ['Maria', rows.sees + 16], ['Behind the scenes', rows.systems + 16], ['How it feels', feelTop + 12]].forEach(([s, y]) => el('text', { x: 12, y, 'font-size': 11.5, 'font-weight': 600, fill: C.muted }, svg, s));
  const fy = f => feelTop + feelH * (0.12 + 0.76 * (2 - f) / 4);
  [2, 0, -2].forEach(f => { el('line', { x1: x0, x2: W - 12, y1: fy(f), y2: fy(f), stroke: C.line, 'stroke-dasharray': f === 0 ? '' : '2 4' }); el('text', { x: 12, y: fy(f) + (f === 2 ? 18 : f === 0 ? 4 : -8), 'font-size': 10.5, fill: C.muted }, svg, FEEL[f][0]); });
  J.forEach((j, k) => { const x = x0 + k * colW, on = k < reached, g = el('g', { opacity: on ? (j.seen ? 1 : 0.5) : 0.12 });
    el('rect', { x: x + 2, y: top, width: colW - 4, height: feelTop + feelH - top, rx: 6, fill: k === reached - 1 ? '#eef3fd' : C.soft }, g);
    para(g, x + 8, rows.stage + 4, colW - 16, 34, j.title, 'font-weight:600');
    para(g, x + 8, rows.sees + 4, colW - 16, 62, j.seen ? j.sees : j.sees + ' (not watching)', 'font-size:11.5px;color:' + (j.feeling < 0 && j.seen ? FEEL[j.feeling][1] : C.ink));
    j.systems.slice(0, Math.max(1, Math.floor((colW - 12) / 24))).forEach((id, i) => icon(g, sys[id].icon, x + 8 + i * 24, rows.systems + 6, 18, sys[id].name));
    if (j.systems.length) para(g, x + 8, rows.systems + 28, colW - 16, 30, j.systems.map(id => sys[id].name).join(', '), 'font-size:10.5px;color:' + C.muted); });
  for (let k = 1; k < reached; k++) el('line', { x1: x0 + (k - 0.5) * colW, y1: fy(J[k - 1].feeling), x2: x0 + (k + 0.5) * colW, y2: fy(J[k].feeling), stroke: FEEL[J[k].feeling][1], 'stroke-width': 2.5, 'stroke-dasharray': J[k].seen ? '' : '5 4', 'stroke-linecap': 'round' });
  J.slice(0, reached).forEach((j, k) => face(svg, x0 + (k + 0.5) * colW, fy(j.feeling), Math.min(13, colW / 5), j.feeling, !j.seen));
}
window.lab = {
  get duration() { return M ? M.duration : 20; },
  get markers() { return M ? M.markers : []; },
  get markerLabels() { return M ? M.scenes.map(s => s.title) : []; },
  mount(root, p) {
    rootEl = root; root.style.cssText = 'height:100%;background:#fff;overflow:hidden';
    svg = document.createElementNS(NS, 'svg'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'Journey map of the address change from Maria\'s side');
    svg.style.cssText = 'display:block;font-family:system-ui,sans-serif'; root.appendChild(svg);
    M = model(p); T = 0; draw();
    ro = new ResizeObserver(() => { clearTimeout(timer); timer = setTimeout(draw, 60); }); ro.observe(root);
  },
  update(p) { M = model(p); T = 0; draw(); },
  seek(t) { T = t; draw(); },
  destroy() { clearTimeout(timer); if (ro) ro.disconnect(); if (rootEl) rootEl.replaceChildren(); svg = M = rootEl = ro = timer = null; T = 0; }
};
