// Chart.js: the same 1,000 conversations as one stacked bar per stage. Every bar is 1,000 tall, so totals are exact,
// but the bars do not show which conversations moved where. seek(t) reveals one stage per step, matching the Sankey.
const SERIES = [
  { id: 'web', label: 'Web chat', color: '#5b6475' }, { id: 'msg', label: 'Messaging', color: '#9aa3b2' }, { id: 'email', label: 'Email', color: '#c3c9d4' },
  { id: 'agent', label: 'AI agent', color: '#2b59c3' }, { id: 'resolved', label: 'Resolved by agent', color: '#1f7a4d' },
  { id: 'human', label: 'Handed to a human', color: '#b4530f' }, { id: 'humanResolved', label: 'Resolved by a human', color: '#0f766e' },
  { id: 'tier2', label: 'Escalated to tier 2', color: '#b42318' }
];
const DRAW = 1.1;
let chart = null, wrap = null, M = null, T = 0;

// Writes each segment's count inside it when the segment is tall enough to hold the text.
const valueLabels = {
  id: 'valueLabels',
  afterDatasetsDraw(c) {
    const ctx = c.ctx; ctx.save(); ctx.font = '600 12px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    c.data.datasets.forEach((ds, i) => c.getDatasetMeta(i).data.forEach((bar, j) => {
      const v = ds.data[j]; if (!v || Math.abs(bar.base - bar.y) < 18) return;
      ctx.fillStyle = i === 1 || i === 2 ? '#1d2433' : '#ffffff';
      ctx.fillText(v, bar.x, (bar.y + bar.base) / 2);
    }));
    ctx.restore();
  }
};

// Chart.js titles and tick labels do not wrap; an array of strings draws one line each.
function lines(s, max) {
  const out = [];
  for (const w of s.split(' ')) { if (out.length && (out[out.length - 1] + ' ' + w).length <= max) out[out.length - 1] += ' ' + w; else out.push(w); }
  return out;
}

function draw() {
  const last = M.steps.length - 1, cur = Math.min(last, Math.floor(T / M.STEP + 1e-6)), s = M.steps[cur];
  const done = T >= last * M.STEP + DRAW + 0.3; // same moment the Sankey shows its summary
  // Stage k appears at the start of step k with its full counts: a half-grown bar would show a count that never happens.
  chart.data.datasets.forEach(ds => {
    ds.data = M.stages.map((st, k) => { const q = st.parts.find(x => x.id === ds.id); return q && T >= k * M.STEP - 1e-6 ? q.value : null; });
  });
  const narrow = wrap.clientWidth < 560;
  chart.data.labels = M.stages.map(st => narrow ? lines(st.label, 10) : st.label);
  const P = chart.options.plugins;
  P.title.text = lines('Step ' + (cur + 1) + ' of ' + M.steps.length + ' · ' + s.title, narrow ? 40 : 110);
  P.title.font.size = narrow ? 14 : 15;
  P.subtitle.text = lines(done ? M.summary : s.note, narrow ? 50 : 130);
  P.subtitle.color = done ? '#1d2433' : '#5b6475';
  P.subtitle.font.size = narrow ? 12 : 13;
  P.legend.labels.font.size = narrow ? 11 : 12;
  chart.update('none');
}

window.lab = {
  get duration() { return M ? M.duration : 10; },
  get markers() { return M ? M.markers : []; },
  get markerLabels() { return M ? M.markerLabels : []; },
  seek(t) { T = Math.min(t, M ? M.duration : t); draw(); },
  mount(root, params) {
    M = model(params); T = 0;
    wrap = document.createElement('div');
    wrap.style.cssText = 'position:absolute;inset:0;padding:6px 12px 6px;background:#ffffff';
    const canvas = document.createElement('canvas');
    canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', 'Stacked bar chart: 1,000 customer conversations at each stage, from channel to outcome');
    wrap.appendChild(canvas); root.appendChild(wrap);
    Chart.defaults.font.family = 'system-ui, sans-serif';
    Chart.defaults.color = '#5b6475';
    chart = new Chart(canvas, {
      type: 'bar',
      data: { labels: [], datasets: SERIES.map(q => ({ id: q.id, label: q.label, data: [], backgroundColor: q.color, borderColor: '#ffffff', borderWidth: 1, barPercentage: 0.7, categoryPercentage: 0.9 })) },
      options: {
        responsive: true, maintainAspectRatio: false, animation: false,
        // Line breaks and font sizes depend on the width, so redraw after Chart.js has resized the canvas.
        onResize: () => requestAnimationFrame(() => { if (chart) draw(); }),
        scales: {
          x: { stacked: true, ticks: { color: '#1d2433', font: { weight: '600' }, maxRotation: 0, autoSkip: false }, grid: { display: false } },
          y: { stacked: true, min: 0, max: 1000, ticks: { stepSize: 250 }, title: { display: true, text: 'Conversations (of 1,000, illustrative)' }, grid: { color: '#eef1f5' } }
        },
        plugins: {
          legend: { position: 'bottom', labels: { boxWidth: 12, boxHeight: 12, color: '#1d2433', font: { size: 12 } } },
          title: { display: true, align: 'start', color: '#1d2433', font: { size: 15, weight: '700' }, padding: { bottom: 4 }, text: '' },
          subtitle: { display: true, align: 'start', color: '#5b6475', font: { size: 13 }, padding: { bottom: 12 }, text: '' },
          tooltip: { callbacks: { label: c => `${c.dataset.label}: ${c.raw} (${Math.round(c.raw / M.TOTAL * 100)} %)` } }
        }
      },
      plugins: [valueLabels]
    });
    draw();
  },
  update(params) { M = model(params); T = 0; draw(); },
  destroy() { if (chart) chart.destroy(); if (wrap) wrap.remove(); chart = null; wrap = null; M = null; }
};
