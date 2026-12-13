function check(p) {
  const m = model(p);
  const into = id => m.links.filter(l => l.target === id).reduce((a, l) => a + l.value, 0);
  const out = id => m.links.filter(l => l.source === id).reduce((a, l) => a + l.value, 0);
  const middle = m.nodes.filter(n => into(n.id) > 0 && out(n.id) > 0);
  const conserved = middle.every(n => into(n.id) === out(n.id) && into(n.id) === n.value);
  const sources = m.nodes.filter(n => !into(n.id)).reduce((a, n) => a + n.value, 0);
  const sinks = m.nodes.filter(n => !out(n.id) && n.kind !== 'channel').reduce((a, n) => a + n.value, 0);
  const stagesOk = m.stages.every(s => s.parts.reduce((a, q) => a + q.value, 0) === m.TOTAL);
  const contained = m.agentResolved === Math.round(m.TOTAL * p.containment / 100);
  const pass = conserved && sources === m.TOTAL && sinks === m.TOTAL && stagesOk && contained;
  return { pass, detail: 'Containment ' + p.containment + ' %, escalation ' + p.escalation + ' %: ' + middle.length + ' middle nodes ' + (conserved ? 'conserve' : 'do NOT conserve') + ' flow, sources ' + sources + ', outcomes ' + sinks + ' (of ' + m.TOTAL + '), every stage ' + (stagesOk ? 'sums' : 'does NOT sum') + ' to ' + m.TOTAL + ', agent resolves ' + m.agentResolved + '.' };
}
