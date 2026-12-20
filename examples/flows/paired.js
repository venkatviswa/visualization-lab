// Both surfaces receive a single model snapshot and the host's time in seconds.
window.lab = labViews(model, {
  summary: {
    mount(slot) {
      slot.style.cssText = 'height:35%;display:grid;place-items:center;background:#f1f5fc';
      slot.innerHTML = '<svg viewBox="0 0 340 86" style="width:100%;height:100%" role="img"><text x="170" y="22" text-anchor="middle" font-size="13" fill="#38516d"></text><text x="170" y="57" text-anchor="middle" font-size="28" font-weight="bold" fill="#143b69"></text><text x="170" y="77" text-anchor="middle" font-size="12" fill="#38516d"></text></svg>';
      this.svg = slot.firstElementChild;
    },
    draw(m, seconds, selected) {
      const [label, value, detail] = this.svg.children;
      const stage = Math.min(m.stages.length - 1, Math.floor(seconds / m.STEP));
      label.textContent = m.TOTAL + ' CONVERSATIONS · ' + m.stages[stage].label;
      const part = m.stages[stage].parts.find(p => p.id === selected);
      value.textContent = part ? part.value : m.TOTAL + ' total';
      detail.textContent = part ? m.nodes.find(n => n.id === selected).label : 'Select a bar or use arrow keys on the chart';
      this.svg.setAttribute('aria-label', this.svg.textContent);
    }
  },
  breakdown: {
    mount(slot, select) {
      slot.style.cssText = 'height:65%;position:relative;background:white';
      const canvas = document.createElement('canvas');
      slot.append(canvas);
      canvas.tabIndex = 0;
      canvas.onkeydown = e => {
        if (e.key === 'Escape') return select(null);
        if (!['ArrowUp','ArrowDown'].includes(e.key)) return;
        e.preventDefault();
        const step = e.key === 'ArrowDown' ? 1 : -1;
        const i = this.ids.indexOf(this.selected);
        select(this.ids[i < 0 ? 0 : (i + step + this.ids.length) % this.ids.length]);
      };
      this.chart = new Chart(canvas, {
        type: 'bar', data: { labels: [], datasets: [{ data: [] }] },
        options: { indexAxis: 'y', maintainAspectRatio: false, animation: false,
          plugins: { legend: { display: false } }, scales: { x: { beginAtZero: true } },
          onClick: (_, bars) => select(this.ids[bars[0]?.index] ?? null) }
      });
    },
    draw(m, seconds, selected) {
      const stage = m.stages[Math.min(m.stages.length - 1, Math.floor(seconds / m.STEP))];
      const labels = stage.parts.map(p => m.nodes.find(n => n.id === p.id).label);
      this.ids = stage.parts.map(p => p.id);
      this.selected = selected;
      this.chart.data.labels = labels;
      this.chart.options.scales.x.max = m.TOTAL;
      this.chart.data.datasets[0].data = stage.parts.map(p => p.value);
      this.chart.data.datasets[0].backgroundColor = labels.map((_, i) => this.ids[i] === selected ? '#af5700' : '#157669');
      this.chart.canvas.setAttribute('aria-label', stage.parts.map((p,i) => labels[i] + ' ' + p.value).join(', '));
      this.chart.update('none');
    },
    destroy() { this.chart.destroy(); }
  }
});
