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

let chart;
function initPlot() {
  chart = echarts.init(plot,null,{renderer:'svg'});
  chart.on('click', e => {
    if (e.seriesType === 'treemap' && focus === data.all) selectObject(e.name);
  });
}
function render(parts) {
  chart.resize();
  const tiles = focus === data.all ? data.rows : parts;
  chart.setOption({
    animation:false,
    grid:{top:'56%',bottom:8,left:83,right:36},
    xAxis:{type:'value',show:false,max:Math.max(...data.all.counts)},
    yAxis:{type:'category',inverse:true,data:data.reasons,axisLine:{show:false},axisTick:{show:false}},
    series:[
      {type:'treemap',top:0,left:0,right:0,height:'49%',roam:false,nodeClick:false,
       breadcrumb:{show:false},label:{show:true,color:'#fff',formatter: r => r.name+'\n'+r.value,overflow:'break',fontWeight:'bold'},
       itemStyle:{gapWidth:3,borderColor:'#fff'},
       data:tiles.map((r,i) => ({name:r.name,value:r.value,itemStyle:{color:focus === data.all ? objects[i] : colors[i]}}))},
      {type:'bar',barMaxWidth:26,label:{show:true,position:'right'},
       data:parts.map((r,i) => ({value:r.value,itemStyle:{color:colors[i]}}))}
    ]
  },true);
}
function disposePlot() { chart.dispose(); }
