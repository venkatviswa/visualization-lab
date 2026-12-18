function model(p) {
  // Where 1,000 customer conversations go when an AI agent answers first. Every number is illustrative.
  const TOTAL = 1000, STEP = 2.5;
  const containment = Math.max(0, Math.min(1, p.containment / 100));
  const escalation = Math.max(0, Math.min(1, p.escalation / 100));
  const CHANNELS = [['web', 'Web chat', 0.45], ['msg', 'Messaging', 0.35], ['email', 'Email', 0.20]];
  const ch = CHANNELS.map(([id, label, share]) => ({ id, label, value: Math.round(TOTAL * share) }));
  ch[ch.length - 1].value = TOTAL - ch.slice(0, -1).reduce((a, c) => a + c.value, 0);
  const agentResolved = Math.round(TOTAL * containment);
  const handed = TOTAL - agentResolved;
  const escalated = Math.round(handed * escalation);
  const humanResolved = handed - escalated;
  const nodes = [
    ...ch.map(c => ({ id: c.id, label: c.label, kind: 'channel', stage: 0, value: c.value })),
    { id: 'agent', label: 'AI agent', kind: 'agent', stage: 1, value: TOTAL },
    { id: 'resolved', label: 'Resolved by agent', kind: 'resolved', stage: 2, value: agentResolved },
    { id: 'human', label: 'Handed to a human', kind: 'human', stage: 2, value: handed },
    { id: 'humanResolved', label: 'Resolved by a human', kind: 'humanResolved', stage: 3, value: humanResolved },
    { id: 'tier2', label: 'Escalated to tier 2', kind: 'tier2', stage: 3, value: escalated }
  ];
  const links = [
    ...ch.map(c => ({ source: c.id, target: 'agent', value: c.value, stage: 1 })),
    { source: 'agent', target: 'resolved', value: agentResolved, stage: 2 },
    { source: 'agent', target: 'human', value: handed, stage: 2 },
    { source: 'human', target: 'humanResolved', value: humanResolved, stage: 3 },
    { source: 'human', target: 'tier2', value: escalated, stage: 3 }
  ];
  const pct = v => Math.round(v / TOTAL * 100) + ' %';
  const steps = [
    { i: 0, title: TOTAL.toLocaleString('en') + ' conversations arrive', note: ch.map(c => c.label + ' ' + c.value).join(', ') + '. The channel mix is illustrative.' },
    { i: 1, title: 'The AI agent answers every one first', note: 'All ' + TOTAL.toLocaleString('en') + ' conversations, from every channel, reach the AI agent before any person.' },
    { i: 2, title: 'The agent resolves ' + agentResolved + ', hands ' + handed + ' to a human', note: 'Containment ' + pct(agentResolved) + ': the share the agent finishes without a person.' },
    { i: 3, title: escalated ? 'Humans resolve ' + humanResolved + ', escalate ' + escalated + ' to tier 2' : 'Humans resolve all ' + humanResolved + '; none reach tier 2', note: Math.round(escalation * 100) + ' % of the handed-over conversations go on to tier 2 specialists.' }
  ];
  // Stage totals for bar charts: every stage adds up to TOTAL, because no conversation is created or lost.
  const stages = [
    { label: 'Channel', parts: ch.map(c => ({ id: c.id, value: c.value })) },
    { label: 'AI agent', parts: [{ id: 'agent', value: TOTAL }] },
    { label: 'After the agent', parts: [{ id: 'resolved', value: agentResolved }, { id: 'human', value: handed }] },
    { label: 'Final outcome', parts: [{ id: 'resolved', value: agentResolved }, { id: 'humanResolved', value: humanResolved }, { id: 'tier2', value: escalated }] }
  ];
  const duration = steps.length * STEP;
  const markers = steps.map(s => s.i * STEP);
  const markerLabels = steps.map(s => 'Step ' + (s.i + 1));
  const summary = 'The agent resolves ' + pct(agentResolved) + ' on its own; people handle ' + handed + ' and tier 2 sees ' + escalated + ' (' + (escalated / TOTAL * 100).toFixed(1).replace(/\.0$/, '') + ' % of all).';
  return { TOTAL, STEP, duration, markers, markerLabels, steps, nodes, links, stages, containment, escalation, agentResolved, handed, humanResolved, escalated, summary };
}
