// Dependency arrows point from a caller to the service it calls.
let cy, observer, m, label, selected = 'directory';
function describe(id) {
  selected = id;
  const callers = m.links.filter(l => l.target === id).map(l => m.nodes.find(n => n.id === l.source).label);
  const n = m.nodes.find(n => n.id === id);
  label.textContent = n.label + ' · ' + n.note + '. ' + (callers.length ? 'Called by ' + callers.join(' and ') + '.' : 'Starts the update.');
  cy.nodes().removeClass('focus');
  cy.getElementById(id).addClass('focus');
}
function paint(p,t) {
  m = model(p,t);
  cy.batch(() => {
    for (const e of m.links) cy.getElementById(e.id).toggleClass('used',e.active);
    for (const n of m.nodes) {
      const node = cy.getElementById(n.id);
      node.data('caption',n.label+'\n'+n.note);
      node.toggleClass('down',n.note === 'Offline');
    }
  });
  describe(selected);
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
    m = model(p,0);
    const box = document.createElement('div'), menu = document.createElement('select');
    menu.setAttribute('aria-label','Inspect service dependencies');
    menu.style.cssText = 'font:14px system-ui;padding:5px;margin:5px;color:#16364b;background:white';
    for (const n of m.nodes) menu.add(new Option(n.label,n.id));
    menu.value = selected; menu.onchange = () => describe(menu.value);
    label = document.createElement('div');
    label.setAttribute('aria-live','polite');
    label.style.cssText = 'font:14px/1.4 system-ui;color:#15344a;padding:4px 10px';
    root.style.display = 'flex'; root.style.flexDirection = 'column';
    box.style.cssText = 'position:relative;min-height:0;flex:1;width:100%';
    root.replaceChildren(menu,label,box);
    const pos = {crm:[0,0],api:[0,105],queue:[88,220],directory:[-80,320]};
    cy = cytoscape({container:box, layout:{name:'preset'}, autoungrabify:true,
      userZoomingEnabled:false,userPanningEnabled:false, elements:[
        ...m.nodes.map(n => ({data:{id:n.id,caption:n.label},position:{x:pos[n.id][0],y:pos[n.id][1]}})),
        ...m.links.map(e => ({data:{id:e.id,source:e.source,target:e.target}}))],
      style:[
        {selector:'node',style:{shape:'round-rectangle',width:136,height:54,'background-color':'#e0f4ef',
          label:'data(caption)','text-valign':'center','text-wrap':'wrap','font-size':14,color:'#14364b'}},
        {selector:'node.down',style:{'background-color':'#fee4df'}},
        {selector:'node.focus',style:{'border-width':3,'border-color':'#174865'}},
        {selector:'edge',style:{width:2,'line-style':'dashed','line-color':'#9aabba',
          'curve-style':'bezier','target-arrow-shape':'triangle','target-arrow-color':'#9aabba'}},
        {selector:'edge.used',style:{width:3,'line-style':'solid','line-color':'#087865','target-arrow-color':'#087865'}}
      ]});
    cy.on('tap','node',e => { menu.value = e.target.id(); describe(menu.value); });
    observer = new ResizeObserver(() => { if (cy) { cy.resize(); cy.fit(undefined,18); } });
    observer.observe(box);
    paint(p,0);
  },

  destroy() { observer?.disconnect(); cy?.destroy(); cy = null; }
};
