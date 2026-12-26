// Mermaid renders only fixed lesson labels. A later update always wins a pending render.
let target, generation = 0;
mermaid.initialize({ startOnLoad:false, securityLevel:'strict', theme:'base',
  themeVariables:{ primaryColor:'#eaf1f7', primaryTextColor:'#15344a', primaryBorderColor:'#88a1b6',
    lineColor:'#40617a', fontFamily:'system-ui', fontSize:'15px' } });
async function paint(p,t) {
  const ticket = ++generation, m = model(p,t);
  const source = ['stateDiagram-v2', '[*] --> Saved', ...m.transitions.map(([a,b,event]) => a+' --> '+b+' : '+event),
    'classDef active fill:#a6ebd6,stroke:#087865,color:#123c38,stroke-width:3px',
    'class '+m.current+' active'].join('\n');
  target.firstChild.textContent = m.current + ' · ' + m.summary;
  target.dataset.current = m.current;
  const { svg } = await mermaid.render('deliveryState'+ticket,source);
  if (ticket !== generation) return;
  const box = target.lastChild;
  box.innerHTML = svg;
  Object.assign(box.firstElementChild.style, { width:'100%', height:'100%', maxWidth:'none', display:'block' });
}
let parameters, phase;
window.lab = {
  duration:9, markers:[0,3,6], markerLabels:['Save','Route','Outcome'],
  seek(t) {
    const next = t < 3 ? 0 : t < 6 ? 1 : 2;
    if (phase === next) return;
    phase = next;
    paint(parameters,t);
  },
  update(p) { parameters = p; phase = 0; paint(p,0); },
  mount(root,p) {
    parameters = p; phase = 0;
    target = root;
    const label = document.createElement('div'), diagram = document.createElement('div');
    label.style.cssText = 'padding:10px 14px;font:14px/1.4 system-ui;color:#15344a;background:#edf8f5';
    diagram.style.cssText = 'min-height:0;flex:1';
    root.style.display = 'flex'; root.style.flexDirection = 'column';
    root.replaceChildren(label,diagram);
    paint(p,0);
  },

  destroy() { ++generation; target?.replaceChildren(); target = null; }
};
