// ELK owns the layout and edge sections. React Flow draws the same port coordinates.
const h = React.createElement, RF = ReactFlow;
const W = 154, H = 66;
let host, renderer, observer, current, layout, revision = 0;
function graph(m) {
  const ports = id => m.links.flatMap(e => {
    const port = (name,side) => ({ id: id + '-' + name, width: 0, height: 0,
      layoutOptions: { 'elk.port.side': side } });
    if (e.source === id) return [port(e.output, 'SOUTH')];
    if (e.target === id) return [port(e.input, 'NORTH')];
    return [];
  });
  return { id: 'delivery', layoutOptions: {
    'elk.algorithm': 'layered', 'elk.direction': 'DOWN', 'elk.edgeRouting': 'ORTHOGONAL',
    'elk.layered.spacing.nodeNodeBetweenLayers': '38', 'elk.padding': '[top=6,left=16,bottom=6,right=16]'
  }, children: m.nodes.map(n => ({ id:n.id, width:W, height:H, ports:ports(n.id),
    layoutOptions: { 'elk.portConstraints':'FIXED_ORDER' } })),
    edges: m.links.map(e => ({ id:e.id, sources:[e.source+'-'+e.output], targets:[e.target+'-'+e.input] })) };
}
function Card({ data }) {
  const { node, ports } = data;
  return h('div', { style:{ background: data.fill, borderRadius:10, width:W, height:H,
    color:'#18334a', boxShadow:'inset 0 0 0 1px #8da8b9', display:'grid', placeContent:'center',
    textAlign:'center', font:'13px/1.4 system-ui' } },
    h('strong',null,node.label), h('span',null,node.note),
    ...ports.map(p => {
      const bottom = p.y > H/2;
      const name = p.id.slice(node.id.length + 1);
      return h(React.Fragment,{key:p.id},
        h(RF.Handle,{ id:p.id, type:bottom?'source':'target', position:bottom?RF.Position.Bottom:RF.Position.Top,
          isConnectable:false, title:name, style:{ left:p.x, top:p.y, bottom:'auto', transform:'translate(-50%,-50%)',
            width:7,height:7,background:'#174865' } }),
        h('span',{style:{position:'absolute',left:p.x,top:bottom?H-14:2,transform:'translateX(-50%)',
          font:'10px system-ui',color:'#40617a'}},name));
    }));
}
function Wire({ data, markerEnd }) {
  return h('path',{ d:data.path, markerEnd, 'data-route':data.id, 'data-active':String(data.active),
    fill:'none',stroke:data.color,strokeWidth:data.active?3:1.6,strokeDasharray:data.active?'none':'5 4' });
}
const nodeTypes = { card: Card }, edgeTypes = { wire: Wire };
function draw() {
  if (!layout || !host || !host.clientWidth || !host.clientHeight) return;
  const scale = Math.min(1.4, host.clientWidth/layout.width, host.clientHeight/layout.height);
  const nodes = layout.children.map(n => {
    const node = current.nodes.find(v => v.id === n.id);
    const fill = node.note === 'Offline' ? '#fee4df' : node.note === '1 waiting' ? '#fff0c8' :
      node.note === 'Idle' ? '#f2f5f8' : '#e0f4ef';
    return { id:n.id, type:'card', position:{x:n.x,y:n.y}, width:W,height:H, data:{node,ports:n.ports,fill} };
  });
  const edges = layout.edges.map(e => {
    const link = current.links.find(l => l.id === e.id);
    const line = e.sections.map(s => [s.startPoint,...(s.bendPoints || []),s.endPoint]
      .map((p,i) => (i?'L':'M')+p.x+' '+p.y).join(' ')).join(' ');
    const color = link.active ? '#087865' : '#9cabb8';
    return { id:e.id, type:'wire', source:link.source,target:link.target,
      sourceHandle:e.sources[0],targetHandle:e.targets[0], data:{...link,path:line,color},
      markerEnd:{type:RF.MarkerType.ArrowClosed,color,width:6,height:6} };
  });
  renderer.render(h(RF.ReactFlow,{nodes,edges,nodeTypes,edgeTypes, nodesDraggable:false,nodesConnectable:false,
    elementsSelectable:false,panOnDrag:false,zoomOnScroll:false,zoomOnPinch:false,zoomOnDoubleClick:false,
    minZoom:0.1,viewport:{x:(host.clientWidth-layout.width*scale)/2,y:(host.clientHeight-layout.height*scale)/2,zoom:scale}}));
}
function paint(p,t) { current = model(p,t); draw(); }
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
    const session = ++revision;
    host = document.createElement('div');
    host.style.cssText = 'height:calc(100% - 52px);width:100%';
    const legend = document.createElement('div');
    legend.style.cssText = 'font:13px/1.4 system-ui;color:#21465b;padding:7px;text-align:center';
    legend.textContent = 'Solid green · route taken   /   Dashed · unused route';
    root.replaceChildren(legend,host);
    renderer = ReactDOM.createRoot(host);
    current = model(p,0);
    observer = new ResizeObserver(draw); observer.observe(host);
    new ELK().layout(graph(current)).then(result => {
      if (session === revision) { layout = result; draw(); }
    }).catch(error => {
      if (session === revision) { host.textContent = 'Layout failed'; setTimeout(() => { throw error; }); }
    });
  },

  destroy() { ++revision; observer?.disconnect(); renderer?.unmount(); layout = host = renderer = null; }
};
