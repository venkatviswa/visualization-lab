// Also inlined into the Lab. Only validated scalar values enter the fixed model.
// Never pass the user's object directly to the Vega-Lite compiler.
export function record(value, keys, path) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error(path + ' must be an object');
  for (const key of Object.keys(value)) if (!keys.includes(key)) throw Error('Unsupported ' + path + '.' + key);
}
export function label(value, max, path) {
  if (typeof value !== 'string' || !value.trim() || value.length > max || /[<>{}\x00-\x1f]|(?:https?|file|data|javascript):|\/\//i.test(value))
    throw Error(path + ' must be short, plain text without URLs');
  return value.trim();
}
export function validateChart(chart) {
  record(chart, ['title','mark','data','encoding'], 'chart');
  const title = label(chart.title, 100, 'title');
  if (!['bar','line','point'].includes(chart.mark)) throw Error('Use a bar, line or point mark');
  record(chart.data, ['values'], 'data');
  const rows = chart.data.values;
  if (!Array.isArray(rows) || rows.length < 2 || rows.length > 32) throw Error('Supply 2 to 32 inline rows');
  record(chart.encoding, ['x','y'], 'encoding');
  function field(axis, type) {
    const item = chart.encoding[axis];
    record(item, ['field','type'], axis);
    if (item.type !== type || typeof item.field !== 'string' || !/^[A-Za-z][A-Za-z0-9_]{0,31}$/.test(item.field) ||
        Object.hasOwn(Object.prototype, item.field)) throw Error('Expected ' + type + ' ' + axis + ' field with a simple name');
    return item.field;
  }
  const x = field('x','nominal'), y = field('y','quantitative');
  if (x === y) throw Error('Use distinct x and y fields');
  const seen = new Set();
  const values = rows.map((row, i) => {
    record(row, [x,y], 'row ' + i);
    const category = label(row[x], 32, 'Category ' + i);
    if (seen.has(category)) throw Error('Duplicate category ' + category);
    seen.add(category);
    if (!Number.isFinite(row[y]) || Math.abs(row[y]) > 1e9) throw Error('Expected a finite measure within ±1 billion at row ' + i);
    return { category, value: row[y] };
  });
  return { title, mark: chart.mark, x, y, values };
}

// Serialized into each trusted lesson as renderer code. The model is the only data source.
function renderer(lib) {
  let host, plot, summary, observer, dispose, params, pending;
  function draw() {
    if (!plot || !plot.clientWidth || !plot.clientHeight) return;
    dispose?.();
    dispose = undefined;
    plot.replaceChildren();
    const { rows, mark, measure, category, summary: text } = model(params);
    summary.textContent = text;
    const width = plot.clientWidth, height = plot.clientHeight;
    const color = '#126d80', line = mark === 'line';
    const spacing = Math.min(100, Math.max(...rows.map(r => r.category.length)) * 7 + 16);
    const stride = Math.max(1, Math.ceil(rows.length * spacing / Math.max(80, width - 84)));
    // as many characters as fit under one shown category, never fewer than 12
    const slotWidth = Math.max(80, width - 84) / rows.length * stride, room = Math.max(12, Math.floor(slotWidth / 7.5));
    const tick = s => s.length > room ? s.slice(0, room - 1) + '…' : s;
    if (lib === 'vegalite') {
      const chart = {
        width, height, autosize: { type: 'fit', contains: 'padding' },
        data: { values: rows }, mark: { type: mark, color, ...(line ? { point: true } : { filled: true }) },
        encoding: {
          x: { field: 'category', type: 'nominal', sort: null, title: category,
            axis: { labelAngle: 0, labelLimit: Math.max(62, slotWidth - 8), values: rows.filter((_, i) => i % stride === 0).map(r => r.category) } },
          y: { field: 'value', type: 'quantitative', title: measure, scale: { zero: true }, axis: { tickCount: 5, gridColor: '#e3eaee' } }
        }
      };
      const view = new vega.View(vega.parse(vegaLite.compile(chart).spec), { renderer: 'svg' });
      dispose = () => view.finalize();
      view.initialize(plot).run();
    } else if (lib === 'chartjs') {
      const canvas = document.createElement('canvas');
      plot.append(canvas);
      const chart = new Chart(canvas, {
        type: mark === 'bar' ? 'bar' : 'line',
        data: { labels: rows.map(r => r.category), datasets: [{ label: measure, data: rows.map(r => r.value),
          backgroundColor: color, borderColor: color, showLine: line, pointRadius: 4 }] },
        options: { animation: false, maintainAspectRatio: false, plugins: { legend: { display: false } },
          scales: { x: { title: { display: true, text: category }, ticks: { maxRotation: 0,
            callback(i) { return i % stride ? null : tick(this.getLabelForValue(i)); } } },
            y: { beginAtZero: true, ticks: { maxTicksLimit: 6 }, title: { display: true, text: measure } } } }
      });
      dispose = () => chart.destroy();
    } else {
      const svg = d3.select(plot).append('svg').attr('width', width).attr('height', height);
      const x = d3.scaleBand().domain(rows.map(r => r.category)).range([76,width - 12]).padding(0.24);
      const lo = Math.min(0,...rows.map(r => r.value)), hi = Math.max(0,...rows.map(r => r.value));
      const y = d3.scaleLinear().domain([lo, hi || (lo ? 0 : 1)]).nice().range([height - 50,20]);
      const mid = r => x(r.category) + x.bandwidth()/2;
      svg.append('g').attr('transform','translate(0,' + (height-50) + ')')
        .call(d3.axisBottom(x).tickValues(x.domain().filter((_,i) => i % stride === 0)).tickFormat(tick));
      svg.append('g').attr('transform','translate(76,0)').call(d3.axisLeft(y).ticks(5,'~s'));
      svg.append('text').attr('x',width/2).attr('y',height-9).attr('text-anchor','middle').text(category);
      svg.append('text').attr('x',8).attr('y',14).text(measure);
      if (mark === 'bar') svg.selectAll('rect').data(rows).join('rect').attr('fill',color)
        .attr('x',r => x(r.category)).attr('width',x.bandwidth()).attr('y',r => Math.min(y(0),y(r.value)))
        .attr('height',r => Math.abs(y(r.value)-y(0)));
      else {
        if (line) svg.append('path').attr('d',d3.line().x(mid).y(r => y(r.value))(rows))
          .attr('stroke',color).attr('fill','none').attr('stroke-width',2);
        svg.selectAll('circle').data(rows).join('circle').attr('cx',mid).attr('cy',r => y(r.value)).attr('r',4).attr('fill',color);
      }
    }
  }
  window.lab = {
    mount(root,p) {
      host = root;
      params = p;
      const heading = document.createElement('div');
      heading.style.cssText = 'box-sizing:border-box;height:54px;overflow:auto;padding:8px 14px;color:#14374b;font:600 15px/1.3 system-ui';
      heading.textContent = chartData.title;
      plot = document.createElement('div');
      plot.style.cssText = 'position:relative;height:calc(100% - 114px);width:100%;min-width:0';
      summary = document.createElement('div');
      summary.style.cssText = 'box-sizing:border-box;height:60px;overflow:auto;padding:7px 14px;color:#14374b;font:14px/1.5 system-ui';
      summary.tabIndex = 0;
      host.replaceChildren(heading,plot,summary);
      draw();
      // Chart.js owns its responsive canvas. Defer SVG redraws until after layout.
      if (lib !== 'chartjs') {
        observer = new ResizeObserver(() => {
          cancelAnimationFrame(pending);
          pending = requestAnimationFrame(draw);
        });
        observer.observe(plot);
      }
    },
    update(p) { params = p; draw(); },
    destroy() { cancelAnimationFrame(pending); observer?.disconnect(); dispose?.(); host?.replaceChildren(); plot = host = dispose = null; }
  };
}

function model(p) {
  const { values, mark, x, y } = chartData;
  const rows = values.slice(0,p.count);
  return { rows, mark, category: x, measure: y,
    summary: y + ' by ' + x + ' · ' + rows.map(r => r.category + ' ' + r.value.toLocaleString('en-US')).join(' · ') };
}
function check(p) {
  const { rows } = model(p);
  const pass = rows.length === p.count && rows.every((r,i) =>
    r.category === chartData.values[i].category && r.value === chartData.values[i].value);
  return { pass, detail: rows.length + ' of ' + chartData.values.length + ' categories in input order' };
}

export function chartLesson(chart) {
  const data = validateChart(chart);
  const n = data.values.length;
  const objective = 'Compare ' + data.y + ' by ' + data.x + ' in the supplied order.';
  const spec = { title: data.title, objective, view: '2D',
    recommended: { library: 'vegalite', why: 'Map fields to channels with a declarative grammar.' },
    alternative: { library: 'chartjs', why: 'Compare the same values with a configured chart.' },
    params: [{ id: 'count', label: 'Categories shown', min: 1, max: n, step: 1, value: n, unit: '' }],
    assumptions: ['Rows are shown in input order.'], units: [data.y],
    learnerPrompts: { predict: 'What happens when you reveal the next category?', explain: 'Which visible category has the largest value?' },
    modelCode: 'const chartData = ' + JSON.stringify(data) + ';\n' + model.toString(),
    checkCode: check.toString(), expectAtDefaults: 'm.rows.length === ' + n };
  const versions = ['chartjs','vegalite','d3'].map((lib,i) => ({
    id: 'ABC'[i], lib, composition: { primary: lib, id: lib }, form: data.mark + ' chart',
    explanation: ['Chart.js uses a configured canvas.', 'Vega-Lite compiles field encodings to a Vega view.',
      'D3 draws individual SVG marks with explicit scales.'][i],
    code: '(' + renderer.toString() + ')(' + JSON.stringify(lib) + ');'
  }));
  return { visualizationLab: 1, lesson: { goal: objective, theme: 'studio', view: '2D', libChoice: 'recommend', chat: [], spec, versions } };
}
