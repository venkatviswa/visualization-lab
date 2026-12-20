// Vega-Lite: a cumulative flow diagram. Everything that arrived since Monday is stacked as resolved (below) and still
// waiting (above), so the height of the top band is the backlog. A dashed line shows the resolved total with one more
// agent. The view is compiled once per update; seek(t) only moves a signal, which filters the hours drawn.
const COL = { resolved: '#1f7a4d', waiting: '#c2410c', plus: '#2b59c3', ink: '#1d2433', muted: '#5b6475' };
let M = null, T = 0, head = null, plot = null, view = null, observer = null, timer = null;

const hoursShown = () => Math.min(120, Math.round(T / M.perHour));
function caption() {
  const n = hoursShown(), f = n ? M.flow[n - 1] : { label: 'Mon 00:00', arrived: 0, resolved: 0, waiting: 0, resolvedPlus: 0 };
  const r = v => Math.round(v).toLocaleString('en-US');
  head.firstChild.textContent = 'Cumulative flow: arrived = resolved + waiting (' + M.agents + ' agents, ' + M.handle + ' min per ticket)';
  head.lastChild.textContent = f.label + ' · ' + r(f.arrived) + ' arrived · ' + r(f.resolved) + ' resolved · ' + r(f.waiting) + ' waiting' +
    (n === 120 ? ' · with ' + (M.agents + 1) + ' agents ' + r(f.arrived - f.resolvedPlus) + ' would wait' : '');
}
function build() {
  if (view) { view.finalize(); view = null; }
  plot.replaceChildren();
  const narrow = plot.clientWidth < 520;
  const rows = M.flow.flatMap(f => [{ i: f.i, state: 'Resolved', order: 0, n: f.resolved }, { i: f.i, state: 'Waiting', order: 1, n: f.waiting }]);
  const x = { field: 'i', type: 'quantitative', scale: { domain: [0, 120], nice: false },
    axis: { title: null, values: [12, 36, 60, 84, 108], labelExpr: "['Mon','Tue','Wed','Thu','Fri'][floor(datum.value / 24)]", tickSize: 0, labelPadding: 6, grid: false } };
  const y = { type: 'quantitative', scale: { domain: [0, M.totalArrivals], nice: true }, axis: { title: narrow ? null : 'tickets since Monday 00:00', tickCount: 6, gridColor: '#eef1f5', domain: false } };
  const spec = {
    width: Math.max(1, plot.clientWidth), height: Math.max(1, plot.clientHeight), autosize: { type: 'fit', contains: 'padding' }, background: 'transparent',
    config: { font: 'system-ui, sans-serif', axis: { labelFontSize: 11.5, titleFontSize: 11.5, labelColor: COL.muted, titleColor: COL.muted }, view: { stroke: null } },
    params: [{ name: 'shown', value: hoursShown() }],
    layer: [
      { data: { values: [24, 48, 72, 96].map(i => ({ i })) }, mark: { type: 'rule', color: '#dbe0e8' }, encoding: { x } },
      { data: { values: rows }, transform: [{ filter: 'datum.i <= shown' }], mark: { type: 'area', line: false, opacity: 0.9 },
        encoding: { x, y: { ...y, field: 'n', stack: 'zero' }, order: { field: 'order', type: 'quantitative' },
          color: { field: 'state', type: 'nominal', scale: { domain: ['Resolved', 'Waiting', 'Resolved with one more agent'], range: [COL.resolved, COL.waiting, COL.plus] },
            legend: { title: null, orient: 'top', direction: 'horizontal', labelFontSize: 11.5, symbolType: 'square', labelLimit: 220 } } } },
      { data: { values: M.flow.map(f => ({ i: f.i, n: f.resolvedPlus })) }, transform: [{ filter: 'datum.i <= shown' }],
        mark: { type: 'line', color: COL.plus, strokeDash: [5, 4], strokeWidth: 2 }, encoding: { x, y: { ...y, field: 'n' } } },
      { data: { values: [{}] }, transform: [{ calculate: 'shown', as: 'i' }], mark: { type: 'rule', color: COL.ink, strokeWidth: 1, opacity: 0.55 }, encoding: { x } }
    ]
  };
  view = new vega.View(vega.parse(vegaLite.compile(spec).spec), { renderer: 'svg' });
  view.initialize(plot).run();
}

window.lab = {
  get duration() { return M ? M.duration : 12; },
  get markers() { return M ? M.markers : []; },
  mount(root, p) {
    root.style.cssText = 'display:flex;flex-direction:column;gap:6px;height:100%;padding:10px 12px;box-sizing:border-box;background:#fff;color:' + COL.ink + ';font:14px/1.4 system-ui,sans-serif';
    head = document.createElement('div');
    const title = document.createElement('div'); title.style.cssText = 'font-weight:600';
    const line = document.createElement('div'); line.style.cssText = 'font-size:12.5px;color:' + COL.muted; line.setAttribute('aria-live', 'polite');
    head.append(title, line);
    plot = document.createElement('div'); plot.style.cssText = 'flex:1;min-height:0';
    root.append(head, plot);
    M = model(p); T = 0; caption(); build();
    // Rebuild after the resize has settled, never inside the observer callback
    observer = new ResizeObserver(() => { clearTimeout(timer); timer = setTimeout(() => { if (plot) build(); }, 80); });
    observer.observe(plot);
  },
  update(p) { M = model(p); T = 0; caption(); build(); },
  seek(t) { T = t; caption(); if (view) view.signal('shown', hoursShown()).run(); },
  destroy() {
    clearTimeout(timer); if (observer) observer.disconnect(); if (view) view.finalize();
    const root = head && head.parentNode; if (root) root.replaceChildren();
    M = head = plot = view = observer = timer = null; T = 0;
  }
};
