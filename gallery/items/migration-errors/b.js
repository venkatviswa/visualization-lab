// Each exported contender runs independently with the same controls and model.
let plot, menu, caption, observer, data, focus;
const objects = ['#304978','#46669d','#57769f'];
const colors = ['#126b72','#704399','#9e4927'];
function selectObject(name) {
  focus = data.rows.find(r => r.name === name) || data.all;
  menu.value = focus.name;
  const parts = data.reasons.map((name,i) => ({name,value:focus.counts[i]}));
  caption.textContent = focus.name + ' · ' + focus.value + ' of ' + data.all.value + ' rejected · ' +
    parts.map(r => r.name + ' ' + r.value).join(' · ');
  render(parts);
}
window.lab = {
  duration:9, markers:[0,3,6], markerLabels:['Batch','Account','Contact'],
  mount(root,p) {
    root.style.cssText = 'display:flex;flex-direction:column;gap:6px;padding:10px;box-sizing:border-box;background:#f6fafc;color:#183449;font:14px/1.4 system-ui';
    root.innerHTML = '<div><label>Inspect <select></select></label> <button type="button">Reset</button></div><strong aria-live="polite"></strong><div style="flex:1;min-height:0"></div>';
    menu = root.querySelector('select');
    caption = root.querySelector('strong');
    plot = root.lastElementChild;
    const initial = model(p);
    for (const r of [initial.all,...initial.rows]) menu.add(new Option(r.name,r.name));
    menu.onchange = () => selectObject(menu.value);
    root.querySelector('button').onclick = () => selectObject('');
    initPlot();
    this.update(p);
    observer = new ResizeObserver(() => selectObject(focus.name));
    observer.observe(plot);
  },
  update(p) { data = model(p,0); selectObject(''); },
  seek(t) {
    const phase = Math.min(2, Math.floor(t/3));
    if (phase === data.phase) return;
    data = model({batch:data.batch},t);
    selectObject(data.focus.name);
  },
  destroy() { observer?.disconnect(); disposePlot(); }
};

function initPlot() {}
function disposePlot() { plot.replaceChildren(); }
function render(parts) {
  disposePlot();
  const w = plot.clientWidth, h = plot.clientHeight;
  if (!w || !h) return;
  const svg = d3.select(plot).append('svg').attr('width',w).attr('height',h);
  const tiles = focus === data.all ? data.rows : parts;
  const tree = d3.hierarchy({children:tiles}).sum(r => r.value);
  d3.treemap().tile(d3.treemapSliceDice).size([w,h*0.49]).paddingInner(3)(tree);
  const cells = svg.selectAll('g').data(tree.leaves()).join('g');
  if (focus === data.all) cells.style('cursor','pointer').on('click',(_,r) => selectObject(r.data.name));
  cells.append('rect').attr('x',r => r.x0).attr('width',r => r.x1-r.x0)
    .attr('height',r => r.y1).attr('fill',(_,i) => focus === data.all ? objects[i] : colors[i]);
  cells.append('text').attr('text-anchor','middle').attr('fill','white')
    .attr('x',r => (r.x0+r.x1)/2).attr('y',h*0.25)
    .text(r => (r.x1-r.x0 > 88 ? r.data.name+' ' : r.x1-r.x0 > 47 ? r.data.name.slice(0,3)+' ' : '') + r.value);
  const scale = d3.scaleLinear().domain([0,d3.max(data.all.counts)]).range([0,Math.max(1,w-116)]);
  parts.forEach((r,i) => {
    const row = svg.append('g').attr('transform','translate(0,'+h*(0.60+i*0.15)+')');
    row.append('rect').attr('x',82).attr('y',-10).attr('width',scale(r.value)).attr('height',20).attr('fill',colors[i]);
    row.append('text').attr('y',5).text(r.name);
    row.append('text').attr('x',88+scale(r.value)).attr('y',5).text(r.value);
  });
}
