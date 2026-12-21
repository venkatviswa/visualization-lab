let panel, menu, summary, detail, params, snapshot;
function selectState(id) {
  const row = snapshot.rows.find(r => r.id === id);
  menu.value = row ? id : '';
  detail.textContent = row ? row.state+' · '+row.rejected+' of '+row.submitted+' rejected ('+row.rate+'%)' : snapshot.prompt;
  panel.querySelectorAll('[data-state]').forEach(el => {
    const active = el.dataset.state === id;
    el.setAttribute('aria-pressed',String(active));
    highlight(el,active);
  });
}
function paint(t) {
  snapshot = model(params,t);
  summary.textContent = snapshot.summary;
  draw(snapshot.rows);
  selectState(snapshot.focus?.id || '');
  if (snapshot.focus) detail.textContent = snapshot.prompt;
}
window.lab = {
  duration:9, markers:[0,3,6], markerLabels:['Region','Count','Rate'],
  mount(root,p) {
    root.style.cssText = 'display:flex;flex-direction:column;gap:5px;padding:10px;box-sizing:border-box;background:#f8fafc;color:#152945;font:14px/1.4 system-ui';
    root.innerHTML = '<strong></strong><div><label>Inspect <select></select></label> <button type="button">Reset</button></div><div aria-live="polite"></div><div style="flex:1;min-height:0"></div>';
    menu = root.querySelector('select');
    summary = root.firstElementChild;
    panel = root.lastElementChild;
    detail = panel.previousElementSibling;
    menu.add(new Option('All states',''));
    for (const row of model(p).rows.sort((a,b) => a.state.localeCompare(b.state))) menu.add(new Option(row.state,row.id));
    menu.onchange = () => selectState(menu.value);
    root.querySelector('button').onclick = () => selectState('');
    this.update(p);
  },
  update(p) { params = p; paint(0); },
  seek(t) {
    if (snapshot.phase !== (t < 3 ? 0 : t < 6 ? 1 : 2)) paint(t);
  },
  destroy() { panel.replaceChildren(); }
};

// Simplified state outlines from us-atlas 3.0.1 (2017 Census).
/*
Copyright 2013-2019 Michael Bostock

Permission to use, copy, modify, and/or distribute this software for any purpose
with or without fee is hereby granted, provided that the above copyright notice
and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH
REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND
FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT,
INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS
OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER
TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF
THIS SOFTWARE.
*/
const outlines = {"Arizona":[[-114.72,32.719],[-114.526,32.757],[-114.465,32.913],[-114.519,33.03],[-114.709,33.091],[-114.676,33.27],[-114.727,33.405],[-114.558,33.532],[-114.497,33.697],[-114.536,33.928],[-114.436,34.087],[-114.134,34.261],[-114.339,34.452],[-114.472,34.713],[-114.637,34.875],[-114.633,35.001],[-114.572,35.139],[-114.666,35.45],[-114.658,35.619],[-114.712,35.806],[-114.666,35.875],[-114.755,36.091],[-114.572,36.152],[-114.371,36.143],[-114.239,36.014],[-114.152,36.024],[-114.048,36.194],[-114.052,37],[-109.045,36.999],[-109.048,31.332],[-111.076,31.332],[-112.365,31.741],[-114.813,32.494],[-114.809,32.617],[-114.72,32.719]],"Colorado":[[-109.048,41],[-106.453,41.002],[-106.216,40.998],[-104.052,41.001],[-102.053,41.002],[-102.053,40.003],[-102.046,39.137],[-102.042,36.993],[-103,37],[-104.339,36.994],[-106.87,36.993],[-106.877,37],[-109.045,36.999],[-109.041,38.165],[-109.059,38.275],[-109.052,38.905],[-109.048,41]],"New Mexico":[[-109.045,36.999],[-106.877,37],[-106.87,36.993],[-104.339,36.994],[-103,37],[-103.004,36.501],[-103.044,36.501],[-103.044,33.946],[-103.065,33.042],[-103.065,32.001],[-106.618,32.001],[-106.647,31.899],[-106.529,31.783],[-108.209,31.783],[-108.209,31.333],[-109.048,31.332],[-109.045,36.999]],"California":[[-124.213,41.998],[-123.147,42.01],[-121.037,41.993],[-119.999,41.995],[-119.999,41.994],[-119.996,40.072],[-119.999,39],[-118.858,38.205],[-117.831,37.465],[-116.252,36.277],[-115.412,35.625],[-114.633,35.001],[-114.637,34.875],[-114.472,34.713],[-114.339,34.452],[-114.134,34.261],[-114.436,34.087],[-114.536,33.928],[-114.497,33.697],[-114.558,33.532],[-114.727,33.405],[-114.676,33.27],[-114.709,33.091],[-114.519,33.03],[-114.465,32.913],[-114.526,32.757],[-114.72,32.719],[-116.213,32.611],[-117.124,32.534],[-117.246,32.669],[-117.25,32.874],[-117.329,33.122],[-117.505,33.334],[-117.785,33.542],[-118.176,33.764],[-118.259,33.703],[-118.413,33.742],[-118.391,33.841],[-118.542,34.038],[-118.804,34.002],[-119.217,34.146],[-119.278,34.267],[-119.558,34.413],[-119.874,34.409],[-120.143,34.473],[-120.473,34.448],[-120.645,34.581],[-120.61,34.858],[-120.671,34.904],[-120.635,35.123],[-120.897,35.248],[-120.861,35.361],[-121.166,35.635],[-121.252,35.657],[-121.719,36.196],[-121.877,36.289],[-121.941,36.481],[-121.938,36.637],[-121.873,36.604],[-121.787,36.804],[-121.941,36.978],[-122.106,36.956],[-122.404,37.195],[-122.401,37.36],[-122.515,37.521],[-122.515,37.781],[-122.408,37.811],[-122.361,37.592],[-122.088,37.454],[-122.171,37.676],[-122.332,37.784],[-122.3,37.848],[-122.429,37.963],[-122.264,38.044],[-122.393,38.143],[-122.49,38.112],[-122.447,37.988],[-122.53,37.819],[-122.821,37.997],[-123.011,38.004],[-122.968,38.25],[-123.129,38.451],[-123.33,38.566],[-123.463,38.717],[-123.739,38.954],[-123.693,39.057],[-123.826,39.361],[-123.768,39.56],[-123.851,39.832],[-124.055,40.024],[-124.364,40.261],[-124.411,40.438],[-124.177,40.844],[-124.113,41.028],[-124.159,41.143],[-124.062,41.439],[-124.163,41.74],[-124.256,41.783],[-124.213,41.998]],"Utah":[[-114.041,41.993],[-111.048,42.002],[-111.048,40.998],[-109.048,41],[-109.052,38.905],[-109.059,38.275],[-109.041,38.165],[-109.045,36.999],[-114.052,37],[-114.048,40.104],[-114.041,41.993]],"Nevada":[[-119.999,41.994],[-119.999,41.995],[-118.696,41.992],[-117.027,42],[-114.041,41.993],[-114.048,40.104],[-114.052,37],[-114.048,36.194],[-114.152,36.024],[-114.239,36.014],[-114.371,36.143],[-114.572,36.152],[-114.755,36.091],[-114.666,35.875],[-114.712,35.806],[-114.658,35.619],[-114.666,35.45],[-114.572,35.139],[-114.633,35.001],[-115.412,35.625],[-116.252,36.277],[-117.831,37.465],[-118.858,38.205],[-119.999,39],[-119.996,40.072],[-119.999,41.994]]};
function highlight(el,active) {
  d3.select(el).select('path').attr('stroke',active ? '#a1390a' : '#536680').attr('stroke-width',active ? 5 : 1.2);
}
function draw(rows) {
  panel.replaceChildren();
  const bounds = rows.map(r => ({type:'Feature',properties:r,geometry:{type:'Polygon',coordinates:[outlines[r.state]]}}));
  const projection = d3.geoConicConformal().parallels([33,45]).rotate([114,0])
    .fitExtent([[8,6],[532,322]],{type:'FeatureCollection',features:bounds});
  const path = d3.geoPath(projection);
  const svg = d3.select(panel).append('svg').attr('viewBox','0 0 540 370').attr('width','100%').attr('height','100%');
  const shade = d3.scaleThreshold([3,5,7],['#e0f3f5','#96d2d1','#247a83','#113e64']);
  const areas = svg.selectAll('g').data(bounds).join('g').attr('role','button').attr('tabindex',0)
    .attr('data-state',f => f.properties.id).attr('aria-label',f => f.properties.id+' '+f.properties.rate+'%, '+f.properties.state)
    .style('cursor','pointer').on('click',(_,f) => selectState(f.properties.id))
    .on('keydown',(event,f) => {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); selectState(f.properties.id); }
    });
  areas.append('path').attr('d',path).attr('fill',f => shade(f.properties.rate));
  const labels = areas.append('text').attr('transform',f => 'translate('+path.centroid(f)+')')
    .attr('text-anchor','middle').attr('font-size',20).attr('font-weight',700)
    .attr('fill',f => f.properties.rate >= 5 ? '#fff' : '#102842');
  labels.text(f => f.properties.id+' ').append('tspan').attr('x',0).attr('dy',21).text(f => f.properties.rate+'%');
  ['<3%','3–<5%','5–<7%','≥7%'].forEach((label,i) => {
    svg.append('rect').attr('x',20+i*132).attr('y',340).attr('width',22).attr('height',22)
      .attr('stroke','#536680').attr('fill',shade.range()[i]);
    svg.append('text').attr('x',50+i*132).attr('y',358).attr('font-size',21).attr('fill','#142c48').text(label);
  });
}
