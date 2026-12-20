let panel, pNow, phase, sketch, equation, diagram, caption;
function draw(t) {
  const m = model(pNow,t);
  phase = m.phase;
  panel.dataset.next = m.next;
  const formula = 'x_1 = x_0 - \\eta(2x_0)';
  const substitution = 'x_1 = '+m.x+' - '+m.rate+'(' +m.slope+') = '+m.next;
  for (const [i,tex] of [formula,substitution].entries()) {
    katex.render(tex,equation.children[i],{output:'mathml',trust:false,throwOnError:true});
  }
  const X = x => 260+44*x;
  const a = X(m.x), b = X(m.next);
  const ticks = [-5,-4,-3,-2,-1,0,1,2,3,4,5].map(x =>
    `<path d="M${X(x)} 114v12" stroke="#506377"/><text x="${X(x)}" y="148">${x}</text>`).join('');
  diagram.innerHTML = `<g fill="#19334a" text-anchor="middle" font-size="19">
    <path d="M40 120H480M260 102V120" stroke="#506377" stroke-width="2"/>
    ${ticks}
    <text x="${a}" y="178" fill="#135d92" font-weight="bold">Start ${m.x}</text>
    <circle cx="${a}" cy="120" r="7" fill="#135d92"/>
    ${phase ? `<text x="260" y="30">Move ${-m.step} left</text>` : ''}
    ${phase !== 1 ? `<circle cx="${b}" cy="120" r="7" fill="#a93918"/>
      <text x="${b}" y="96" fill="#a93918" font-weight="bold">${m.next}</text>` : ''}
    </g>`;
  const line = 'M'+a+' 110V58H'+b+'m12 -8l-12 8 12 8';
  const ink = '#a93918';
  if (sketch.checked) {
    diagram.append(rough.svg(diagram).path(line,{seed:26,roughness:0.8,stroke:ink,strokeWidth:2}));
  } else {
    const path = document.createElementNS(diagram.namespaceURI,'path');
    path.setAttribute('d',line);
    path.setAttribute('stroke',ink);
    path.setAttribute('stroke-width',3);
    path.setAttribute('fill','none');
    diagram.append(path);
  }
  caption.textContent = m.caption;
}
window.lab = {
  duration:9, markers:[0,3,6], markerLabels:['Start','Slope','Update'],
  mount(root,p) {
    panel = root;
    root.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:6px;padding:12px;box-sizing:border-box;background:#fffaf0;color:#19334a;text-align:center;font:15px/1.4 system-ui';
    root.innerHTML = '<div style="font-size:clamp(17px,4vw,22px)"><div></div><div></div></div>'+
      '<svg role="img" aria-label="Signed step on a number line" viewBox="0 0 520 194" style="width:100%;flex:1;min-height:0"></svg>'+
      '<label><input type="checkbox" checked> Sketch the step</label><div aria-live="polite"></div>';
    equation = root.firstElementChild;
    diagram = root.querySelector('svg');
    caption = root.lastElementChild;
    sketch = root.querySelector('input');
    sketch.onchange = () => draw(phase*3);
    this.update(p);
  },
  update(p) { pNow = p; draw(0); },
  seek(t) { if (phase !== model(pNow,t).phase) draw(t); }
};
