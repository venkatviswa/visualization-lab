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

let views = [];
function initPlot() {}
function disposePlot() {
  views.forEach(view => view.finalize());
  views = [];
  plot.replaceChildren();
}
function render(parts) {
  disposePlot();
  for (const [index,rows] of [data.rows,parts].entries()) {
    const node = document.createElement('div');
    plot.append(node);
    const spec = {
      width:Math.max(1,plot.clientWidth),height:Math.max(1,Math.floor(plot.clientHeight/2)-4),
      autosize:{type:'fit',contains:'padding'},background:'transparent',
      data:{values:rows.map(({name,value}) => ({name,value}))},
      encoding:{
        y:{field:'name',type:'nominal',sort:null,title:null,axis:{labelFontSize:12}},
        x:{field:'value',type:'quantitative',scale:{domain:[0,65]},axis:null}
      },
      layer:[
        {mark:{type:'bar',cursor:index ? 'default':'pointer'},encoding:{
          color:{field:'name',type:'nominal',legend:null,scale:{domain:rows.map(r => r.name),
            range:rows.map((r,i) => index ? colors[i] : focus === data.all || focus.name === r.name ? objects[i] : '#cbd5df')}}}},
        {mark:{type:'text',align:'left',dx:4},encoding:{text:{field:'value',type:'quantitative'}}}
      ]
    };
    const view = new vega.View(vega.parse(vegaLite.compile(spec).spec),{renderer:'svg'});
    views.push(view);
    view.initialize(node).run();
    if (!index) view.addEventListener('click',(_,item) => {
      if (item?.datum?.name) selectObject(item.datum.name);
    });
  }
}
