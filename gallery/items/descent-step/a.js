let panel, pNow, phase;
function draw(t) {
  const m = model(pNow,t);
  phase = m.phase;
  const X = x => 260+44*x, Y = loss => 258-9*loss;
  const start = '#135d92', end = '#a93918';
  const ticks = [-4,-2,0,2,4].map(x =>
    `<text x="${X(x)}" y="284">${x}</text>`).join('');
  const grid = [4,9,16,25].map(n =>
    `<path d="M40 ${Y(n)}H480" stroke="#ccd9e2"/><text x="20" y="${Y(n)+6}">${n}</text>`).join('');
  const point = (x,y,color) => `<path d="M${X(x)} ${Y(y)}V258" stroke="${color}" stroke-dasharray="5 4" stroke-width="2"/>
    <circle cx="${X(x)}" cy="${Y(y)}" r="8" fill="${color}" stroke="white" stroke-width="2"/>`;
  const left = Math.max(m.x/2,m.x-1.65), right = Math.min(5,m.x+1.65);
  const tangent = x => Y(m.before+m.slope*(x-m.x));
  panel.innerHTML = `<strong>Loss L(x) = x² · Learning rate ${m.rate}</strong>
    <svg viewBox="0 0 520 306" role="img" aria-label="Quadratic loss with minimum at zero" style="width:100%;flex:1;min-height:0">
      <g text-anchor="middle" fill="#344960" font-size="19">
        ${grid}${ticks}
        <path d="M40 258H480M260 25V258" stroke="#64788d" stroke-width="1.6"/>
        <text x="496" y="265">x</text>
        <path d="M40 33Q260 483 480 33" stroke="#127467" stroke-width="4" fill="none"/>
        ${phase === 1 ? `<path d="M${X(left)} ${tangent(left)}L${X(right)} ${tangent(right)}" stroke="${start}" stroke-width="3"/>` : ''}
        ${point(m.x,m.before,start)}
        ${point(m.next,m.after,end)}
      </g>
    </svg>
    <div><b style="color:${start}">Start (${m.x}, ${m.before})</b> · <b style="color:${end}">Next (${m.next}, ${m.after})</b></div>
    <div aria-live="polite">${m.caption}</div>`;
  panel.dataset.next = m.next;
}
window.lab = {
  duration:9, markers:[0,3,6], markerLabels:['Start','Slope','Update'],
  mount(root,p) {
    panel = root;
    root.style.cssText = 'display:flex;flex-direction:column;gap:6px;padding:12px;box-sizing:border-box;background:#f8fbff;color:#19334a;text-align:center;font:15px/1.4 system-ui';
    this.update(p);
  },
  update(p) { pNow = p; draw(0); },
  seek(t) { if (phase !== model(pNow,t).phase) draw(t); }
};
