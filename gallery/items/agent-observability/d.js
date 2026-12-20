// Plain SVG fishbone with Rough.js strokes (a composition: svg + the rough style). The breach is the head; four bones
// carry the candidate causes from model.causes. Before the breach the causes are open questions; after it each is marked
// as the cause, a contributor or ruled out, with the evidence the model gives. seek(t) only reveals; nothing is judged here.
const C = { ink: '#1d2433', muted: '#5b6475', line: '#8a94a6', cause: '#b42318', contributes: '#b4530f', out: '#5b6475', soft: '#f4f6f9' };
const STATE = { cause: ['Cause', C.cause], contributes: ['Contributes', C.contributes], 'ruled out': ['Ruled out', C.out] };
const NS = 'http://www.w3.org/2000/svg';
let rootEl = null, svg = null, M = null, T = 0, ro = null, timer = null;
function el(tag, attrs, parent, textContent) {
  const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]);
  if (textContent !== undefined) n.textContent = textContent; (parent || svg).appendChild(n); return n;
}
function block(parent, x, y, w, h, cause, judged) {
  const fo = el('foreignObject', { x, y, width: Math.max(1, w), height: Math.max(1, h) }, parent), d = document.createElement('div'), [word, col] = STATE[cause.state];
  d.style.cssText = 'font:12px/1.3 system-ui,sans-serif;color:' + C.ink + ';overflow:hidden;max-height:' + Math.max(1, h) + 'px';
  const b = document.createElement('div'); b.style.cssText = 'font-weight:600;' + (judged && cause.state === 'ruled out' ? 'text-decoration:line-through;color:' + C.muted : ''); b.textContent = cause.text;
  d.appendChild(b);
  if (judged) { const e = document.createElement('div'); e.style.cssText = 'font-size:11.5px;color:' + C.muted;
    const tag = document.createElement('span'); tag.style.cssText = 'font-weight:600;color:' + col; tag.textContent = word + '. '; e.append(tag, cause.evidence); d.appendChild(e); }
  fo.appendChild(d);
}
function draw() {
  if (!svg || !M) return;
  const W = rootEl.clientWidth, H = rootEl.clientHeight, narrow = W < 640, sketch = rough.svg(svg), opt = (stroke, w) => ({ seed: 11, roughness: 1.1, bowing: 0.8, stroke, strokeWidth: w });
  svg.setAttribute('width', W); svg.setAttribute('height', H); svg.replaceChildren();
  const breachAt = M.steps.find(s => s.id === 'breach').t, changed = T >= M.changeHour, judged = T >= breachAt, bones = [...new Set(M.causes.map(c => c.bone))];
  el('text', { x: 12, y: 21, 'font-size': 14, 'font-weight': 600, fill: C.ink }, svg, 'Incident review · what could have caused it?');
  const fo = el('foreignObject', { x: 12, y: 27, width: W - 24, height: narrow ? 36 : 20 }), note = document.createElement('div');
  note.style.cssText = 'font:12.5px/1.35 system-ui,sans-serif;color:' + C.muted + ';overflow:hidden;max-height:' + (narrow ? 35 : 19) + 'px';
  note.textContent = judged ? M.causes.filter(c => c.state === 'cause').length + ' cause' + (M.causes.filter(c => c.state === 'cause').length === 1 ? '' : 's') + ', ' + M.causes.filter(c => c.state === 'contributes').length + ' contributing, ' + M.causes.filter(c => c.state === 'ruled out').length + ' ruled out, each on the day\'s own numbers.'
    : changed ? 'A change shipped at ' + M.changeLabel + '. Nothing has alerted yet; every cause is still an open question.' : 'Before anything goes wrong: the usual suspects, on four bones.';
  fo.appendChild(note);
  const top = narrow ? 70 : 56;
  if (narrow) {   // the same bones as a list down the page, the head last
    const rows = M.causes.length + 1, rowH = (H - top - 6) / rows; svg.appendChild(sketch.line(20, top, 20, H - rowH / 2, opt(C.line, 2)));
    M.causes.forEach((c, i) => { const y = top + i * rowH; svg.appendChild(sketch.line(20, y + rowH / 2, 38, y + rowH / 2, opt(judged ? STATE[c.state][1] : C.line, 1.6)));
      el('text', { x: 44, y: y + 11, 'font-size': 10.5, 'font-weight': 600, fill: C.muted }, svg, c.bone.toUpperCase()); block(svg, 44, y + 14, W - 56, rowH - 16, c, judged); });
    const y = top + M.causes.length * rowH; el('rect', { x: 12, y: y + 4, width: W - 24, height: rowH - 10, rx: 8, fill: judged ? '#fdecea' : C.soft }, svg);
    const hf = el('foreignObject', { x: 22, y: y + 8, width: W - 44, height: rowH - 18 }), hd = document.createElement('div'); hd.style.cssText = 'font:600 12.5px/1.3 system-ui,sans-serif;color:' + (judged ? C.cause : C.muted); hd.textContent = judged ? M.effect : 'The effect: not yet known'; hf.appendChild(hd);
    return;
  }
  const headW = Math.min(210, W * 0.22), spineY = top + (H - top - 10) / 2, x0 = 16, x1 = W - headW - 20, cols = Math.ceil(bones.length / 2), colW = (x1 - x0) / cols, boneLen = (H - top - 10) / 2 - 26;
  svg.appendChild(sketch.line(x0, spineY, x1, spineY, opt(C.ink, 2.6)));
  svg.appendChild(sketch.rectangle(x1, spineY - 44, headW, 88, { ...opt(judged ? C.cause : C.line, 2), fill: judged ? '#fdecea' : C.soft, fillStyle: 'solid' }));
  const hf = el('foreignObject', { x: x1 + 12, y: spineY - 36, width: headW - 24, height: 72 }), hd = document.createElement('div');
  hd.style.cssText = 'font:600 13px/1.3 system-ui,sans-serif;color:' + (judged ? C.cause : C.muted) + ';display:flex;align-items:center;height:72px'; hd.textContent = judged ? M.effect : 'The effect: not yet known'; hf.appendChild(hd);
  bones.forEach((name, k) => {
    const up = k % 2 === 0, col = Math.floor(k / 2), bx = x0 + (col + 1) * colW - 8, dir = up ? -1 : 1, tipX = bx - 46, tipY = spineY + dir * boneLen, mine = M.causes.filter(c => c.bone === name);
    const hot = judged && mine.some(c => c.state === 'cause'), warm = judged && mine.some(c => c.state === 'contributes');
    svg.appendChild(sketch.line(bx, spineY, tipX, tipY, opt(hot ? C.cause : warm ? C.contributes : C.line, hot ? 2.6 : 1.8)));
    el('text', { x: tipX - 6, y: up ? tipY + 4 : tipY + 10, 'text-anchor': 'end', 'font-size': 11.5, 'font-weight': 600, fill: hot ? C.cause : warm ? C.contributes : C.muted, 'letter-spacing': '.04em' }, svg, name.toUpperCase());
    const slotH = (boneLen - 26) / Math.max(1, mine.length), bw = colW - 78;
    mine.forEach((c, i) => { const f = (i + 0.5) / mine.length, ry = spineY + dir * (18 + f * (boneLen - 26)), rx = bx - 46 * ((Math.abs(ry - spineY)) / boneLen);
      svg.appendChild(sketch.line(rx, ry, rx - 22, ry, opt(judged ? STATE[c.state][1] : C.line, 1.4)));
      block(svg, rx - 26 - bw, ry - Math.min(slotH, 64) / 2, bw, Math.min(slotH, 64), c, judged); });
  });
}
window.lab = {
  get duration() { return M ? M.duration : 24; },
  get markers() { return M ? M.markers : []; },
  mount(root, p) {
    rootEl = root; root.style.cssText = 'height:100%;background:#fff;overflow:hidden';
    svg = document.createElementNS(NS, 'svg'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'Fishbone diagram of the candidate causes of the latency breach');
    svg.style.cssText = 'display:block;font-family:system-ui,sans-serif'; root.appendChild(svg);
    M = model(p); T = 0; draw();
    ro = new ResizeObserver(() => { clearTimeout(timer); timer = setTimeout(draw, 60); }); ro.observe(root);
  },
  update(p) { M = model(p); T = 0; draw(); },
  seek(t) { T = t; draw(); },
  destroy() { clearTimeout(timer); if (ro) ro.disconnect(); if (rootEl) rootEl.replaceChildren(); svg = M = rootEl = ro = timer = null; T = 0; }
};
