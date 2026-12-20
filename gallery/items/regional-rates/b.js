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

function highlight(button,active) {
  button.closest('tr').style.background = active ? '#c8e9f1' : '';
}
function draw(rows) {
  panel.innerHTML = '<table aria-label="Rejection rate, highest first" style="width:100%;height:100%;border-collapse:collapse;text-align:right;font-size:clamp(11px,3.6vw,15px)"><thead><tr><th style="text-align:left">State</th><th>Rejected</th><th>Submitted</th><th>Rate ↓<small style="display:block;font-weight:400">0–10%</small></th></tr></thead><tbody></tbody></table>';
  const body = panel.querySelector('tbody');
  for (const r of rows) {
    const tr = body.insertRow();
    tr.style.borderTop = '1px solid #cad7e5';
    tr.innerHTML = '<th scope="row" style="text-align:left"><button style="color:#104772;text-decoration:underline;cursor:pointer;font:inherit;background:none;padding:3px 0;border:0">'+r.state+'</button></th>'+
      '<td>'+r.rejected+'</td><td>'+r.submitted+'</td><td style="width:24%"><b>'+r.rate+'%</b>'+
      '<svg aria-hidden="true" viewBox="0 0 100 7" style="display:block;width:100%"><rect width="100" height="7" fill="#dbe6ef"/><rect width="'+r.rate*10+'" height="7" fill="#14637e"/></svg></td>';
    const button = tr.querySelector('button');
    button.dataset.state = r.id;
    button.onclick = () => selectState(r.id);
  }
}
