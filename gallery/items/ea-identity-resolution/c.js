// Plain SVG Venn diagram for one member. Left set: the records the match rule put in the same profile as Maria's portal
// record. Right set: the records that really are hers. Overlap = right; left crescent = other people merged in; right
// crescent = her own records left out. seek(t) draws the exact frame from model(params); the sets come from model.overlap.
const C = { ink: '#1d2433', muted: '#5b6475', line: '#dbe0e8', rule: '#2b59c3', truth: '#1f7a4d', bad: '#b42318', amber: '#b4530f', soft: '#f4f6f9' };
const PERSON = { P1: '#1f7a4d', P2: '#b42318', P3: '#b4530f' };
const NS = 'http://www.w3.org/2000/svg';
let rootEl = null, svg = null, M = null, T = 0, ro = null, timer = null;
const clamp = x => Math.max(0, Math.min(1, x)), ease = x => { x = clamp(x); return x * x * (3 - 2 * x); }, lerp = (a, b, k) => a + (b - a) * k;
function el(tag, attrs, parent, textContent) {
  const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]);
  if (textContent !== undefined) n.textContent = textContent; (parent || svg).appendChild(n); return n;
}
const cut = (s, n) => s.length > n ? s.slice(0, n - 1) + '…' : s;
function draw() {
  if (!svg || !M) return;
  const W = rootEl.clientWidth, H = rootEl.clientHeight, narrow = W < 560, S = Object.fromEntries(M.steps.map(s => [s.id, s.t])), ov = M.overlap;
  svg.setAttribute('width', W); svg.setAttribute('height', H); svg.replaceChildren();
  const step = M.steps.filter(s => s.t <= T + 1e-6).pop() || M.steps[0];
  const ruleIn = ease((T - S.rule) / 2.2), gather = ease((T - S.match) / 3.2), truthIn = ease((T - S.reveal) / 1.6), done = T >= S.reveal + 1.6;
  // header: the lesson's own step title and note
  el('text', { x: 12, y: 21, 'font-size': 14, 'font-weight': 600, fill: C.ink }, svg, step.title + ' · ' + M.ruleShort);
  const fo = el('foreignObject', { x: 12, y: 27, width: W - 24, height: narrow ? 52 : 36 });
  const note = document.createElement('div'); note.style.cssText = 'font:12.5px/1.35 system-ui,sans-serif;color:' + C.muted + ';overflow:hidden;max-height:' + (narrow ? 51 : 34) + 'px';
  note.textContent = done ? ov.both.length + ' of Maria\'s ' + ov.truth.length + ' records are in her profile; ' + ov.onlyProfile.length + ' belong to someone else; ' + ov.onlyTruth.length + ' of hers were left out.' : step.note;
  fo.appendChild(note);
  // geometry: two circles side by side, three chip columns (left crescent, overlap, right crescent)
  const top = narrow ? 88 : 72, bottom = H - 30, cy = (top + bottom) / 2, r = Math.max(40, Math.min((bottom - top) / 2, W * 0.3)), gap = r * 0.62;
  const cxL = W / 2 - gap, cxR = W / 2 + gap, chipW = Math.max(54, Math.min(128, r * 0.74)), chipH = 20, rowH = 24;
  const colX = { onlyProfile: cxL - r * 0.52, both: W / 2, onlyTruth: cxR + r * 0.52 };
  if (ruleIn > 0) {
    el('circle', { cx: cxL, cy, r, fill: C.rule, 'fill-opacity': 0.08 * ruleIn, stroke: C.rule, 'stroke-width': 2, 'stroke-dasharray': (2 * Math.PI * r * ruleIn) + ' ' + (2 * Math.PI * r) });
    el('text', { x: cxL - r * 0.2, y: cy - r - 8, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 600, fill: C.rule, opacity: ruleIn }, svg, narrow ? 'Rule says: Maria' : 'What the rule calls Maria (' + ov.profile.length + ')');
  }
  if (truthIn > 0) {
    el('circle', { cx: cxR, cy, r, fill: C.truth, 'fill-opacity': 0.08 * truthIn, stroke: C.truth, 'stroke-width': 2, opacity: truthIn });
    el('text', { x: cxR + r * 0.2, y: cy - r - 8, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 600, fill: C.truth, opacity: truthIn }, svg, narrow ? 'Really Maria' : 'Records that really are Maria (' + ov.truth.length + ')');
  }
  // every record is a chip: it waits in a row at the bottom, joins the rule's circle if the rule took it, then settles
  // into its region when the truth appears. Records in neither set stay in the row.
  const region = i => ov.both.includes(i) ? 'both' : ov.onlyProfile.includes(i) ? 'onlyProfile' : ov.onlyTruth.includes(i) ? 'onlyTruth' : null;
  const slots = { both: ov.both, onlyProfile: ov.onlyProfile, onlyTruth: ov.onlyTruth };
  const poolCols = Math.max(1, Math.floor((W - 24) / (chipW + 6))), poolRows = Math.ceil(M.records.length / poolCols), poolTop = H - 6 - poolRows * rowH;
  const arrived = ease((T - S.arrive) / 2.4);
  M.records.forEach(rec => {
    const reg = region(rec.i), px = 12 + (rec.i % poolCols) * (chipW + 6) + chipW / 2, py = poolTop + Math.floor(rec.i / poolCols) * rowH + chipH / 2;
    let x = px, y = py, op = rec.i === ov.anchor ? 1 : arrived;
    if (rec.i === ov.anchor && T < S.arrive) { x = W / 2; y = cy; }
    const inProfile = ov.profile.includes(rec.i), list = reg ? slots[reg] : [], k = list.indexOf(rec.i), ry = cy - (list.length - 1) * rowH / 2 + k * rowH;
    if (inProfile) { const gx = truthIn > 0 ? lerp(cxL - r * 0.18, colX[reg], truthIn) : cxL - r * 0.18, gy = truthIn > 0 ? lerp(cy - (ov.profile.length - 1) * rowH / 2 + ov.profile.indexOf(rec.i) * rowH, ry, truthIn) : cy - (ov.profile.length - 1) * rowH / 2 + ov.profile.indexOf(rec.i) * rowH;
      x = lerp(rec.i === ov.anchor && T < S.arrive ? W / 2 : px, gx, gather); y = lerp(rec.i === ov.anchor && T < S.arrive ? cy : py, gy, gather); }
    else if (reg === 'onlyTruth') { x = lerp(px, colX.onlyTruth, truthIn); y = lerp(py, ry, truthIn); }
    else if (truthIn > 0) op = arrived * lerp(1, 0.45, truthIn);
    const col = truthIn > 0.5 ? PERSON[rec.person] : C.muted, g = el('g', { transform: `translate(${x - chipW / 2},${y - chipH / 2})`, opacity: op });
    el('rect', { width: chipW, height: chipH, rx: 5, fill: '#fff', stroke: col, 'stroke-width': rec.i === ov.anchor ? 2 : 1.2 }, g);
    el('text', { x: 6, y: 14, 'font-size': 11, fill: C.ink, 'font-weight': rec.i === ov.anchor ? 600 : 400 }, g, cut(rec.id + ' ' + rec.name, Math.floor((chipW - 10) / 6.1)));
  });
  if (done) {
    const lab = (x, s, col) => el('text', { x, y: bottom + 18 > poolTop - 4 ? cy + r + 14 : bottom + 18, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 600, fill: col }, svg, s);
    lab(colX.onlyProfile, ov.onlyProfile.length + (narrow ? ' wrong' : ' merged in wrongly'), ov.onlyProfile.length ? C.bad : C.muted);
    lab(colX.both, ov.both.length + ' right', C.truth);
    lab(colX.onlyTruth, ov.onlyTruth.length + (narrow ? ' missed' : ' left out (duplicates)'), ov.onlyTruth.length ? C.amber : C.muted);
  }
}
window.lab = {
  get duration() { return M ? M.duration : 23.5; },
  get markers() { return M ? M.markers : []; },
  get markerLabels() { return M ? M.steps.map(s => s.title) : []; },
  mount(root, p) {
    rootEl = root; root.style.cssText = 'height:100%;background:#fff;overflow:hidden';
    svg = document.createElementNS(NS, 'svg'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'Venn diagram: the profile a match rule builds for Maria against her real records');
    svg.style.cssText = 'display:block;font-family:system-ui,sans-serif'; root.appendChild(svg);
    M = model(p); T = 0; draw();
    ro = new ResizeObserver(() => { clearTimeout(timer); timer = setTimeout(draw, 60); }); ro.observe(root);
  },
  update(p) { M = model(p); T = 0; draw(); },
  seek(t) { T = t; draw(); },
  destroy() { clearTimeout(timer); if (ro) ro.disconnect(); if (rootEl) rootEl.replaceChildren(); svg = M = rootEl = ro = timer = null; T = 0; }
};
