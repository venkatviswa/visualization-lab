// Apache ECharts: the same cumulative flow as stacked areas, with the readings ECharts adds for exploration: a crosshair
// tooltip that gives arrived, resolved and waiting for any hour, and a marker at the hour the backlog peaks.
// seek(t) slices the model's hourly rows up to the clock; nothing is computed here.
const COL = { resolved: '#1f7a4d', waiting: '#c2410c', plus: '#2b59c3', ink: '#1d2433', muted: '#5b6475' };
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
let M = null, T = 0, head = null, plot = null, chart = null, observer = null, timer = null;

const hoursShown = () => Math.min(120, Math.round(T / M.perHour));
const r = v => Math.round(v).toLocaleString('en-US');
function caption() {
  const n = hoursShown(), f = n ? M.flow[n - 1] : { label: 'Mon 00:00', arrived: 0, resolved: 0, waiting: 0, resolvedPlus: 0 };
  head.firstChild.textContent = 'Cumulative flow: arrived = resolved + waiting (' + M.agents + ' agents, ' + M.handle + ' min per ticket)';
  head.lastChild.textContent = f.label + ' · ' + r(f.arrived) + ' arrived · ' + r(f.resolved) + ' resolved · ' + r(f.waiting) + ' waiting' +
    (n === 120 ? ' · with ' + (M.agents + 1) + ' agents ' + r(f.arrived - f.resolvedPlus) + ' would wait' : '');
}
function draw() {
  const n = hoursShown(), rows = M.flow.slice(0, n), narrow = plot.clientWidth < 520;
  const start = [0, 0], peak = M.base.peak > 0 && n > M.base.peakAt ? M.flow[M.base.peakAt] : null;
  const area = (name, key, color) => ({ name, type: 'line', stack: 'flow', symbol: 'none', lineStyle: { width: 0 }, areaStyle: { color, opacity: 0.9 }, itemStyle: { color },
    emphasis: { disabled: true }, data: [start].concat(rows.map(f => [f.i, f[key]])) });
  const waiting = area('Waiting', 'waiting', COL.waiting);
  if (peak) waiting.markPoint = { symbol: 'pin', symbolSize: 34, itemStyle: { color: COL.waiting }, label: { formatter: r(peak.waiting), color: '#fff', fontSize: 10 },
    data: [{ name: 'Peak backlog', coord: [peak.i, peak.arrived] }] };
  chart.setOption({
    animation: false, textStyle: { fontFamily: 'system-ui, sans-serif' },
    grid: { top: 34, right: 14, bottom: 26, left: narrow ? 44 : 62 },
    legend: { top: 0, left: 0, itemWidth: 12, itemHeight: 12, icon: 'rect', textStyle: { fontSize: 11.5, color: COL.muted } },
    tooltip: { trigger: 'axis', axisPointer: { type: 'line' }, confine: true,
      formatter: items => { const f = M.flow[Math.max(1, Math.min(120, Math.round(items[0].value[0]))) - 1];
        return '<b>' + f.label + '</b><br>' + r(f.arrived) + ' arrived<br>' + r(f.resolved) + ' resolved<br>' + r(f.waiting) + ' waiting'; } },
    xAxis: { type: 'value', min: 0, max: 120, interval: 24, axisTick: { show: false }, axisLine: { lineStyle: { color: '#dbe0e8' } }, splitLine: { lineStyle: { color: '#dbe0e8' } },
      axisLabel: { color: COL.muted, fontSize: 11.5, align: 'left', padding: [0, 0, 0, 6], formatter: v => DAYS[v / 24] || '' } },
    yAxis: { type: 'value', min: 0, max: Math.ceil(M.totalArrivals / 500) * 500, interval: Math.ceil(M.totalArrivals / 500) > 8 ? 1000 : 500, name: narrow ? '' : 'tickets since Monday 00:00', nameLocation: 'middle', nameGap: 46, nameTextStyle: { color: COL.muted, fontSize: 11.5 },
      splitLine: { lineStyle: { color: '#eef1f5' } }, axisLabel: { color: COL.muted, fontSize: 11, formatter: v => r(v) } },
    series: [
      area('Resolved', 'resolved', COL.resolved), waiting,
      { name: 'Resolved with one more agent', type: 'line', symbol: 'none', itemStyle: { color: COL.plus }, lineStyle: { color: COL.plus, type: 'dashed', width: 2 }, emphasis: { disabled: true },
        data: [start].concat(rows.map(f => [f.i, f.resolvedPlus])) }
    ]
  }, true);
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
    chart = echarts.init(plot, null, { renderer: 'svg' });
    M = model(p); T = 0; caption(); draw();
    observer = new ResizeObserver(() => { clearTimeout(timer); timer = setTimeout(() => { if (chart) { chart.resize(); draw(); } }, 80); });
    observer.observe(plot);
  },
  update(p) { M = model(p); T = 0; caption(); draw(); },
  seek(t) { T = t; caption(); draw(); },
  destroy() {
    clearTimeout(timer); if (observer) observer.disconnect(); if (chart) chart.dispose();
    const root = head && head.parentNode; if (root) root.replaceChildren();
    M = head = plot = chart = observer = timer = null; T = 0;
  }
};
