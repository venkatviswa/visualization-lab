// Pure scoring contract shared by the editor and standalone competition.
export const rubricVersion = '0.20';
export const rubric = [
  { id: 'teach', label: 'Teaches the objective', weight: 30, q: 'Can learners predict and explain the outcome?' },
  { id: 'faithful', label: 'Faithful to the model', weight: 20, q: 'Do values, units and assumptions match the shared model?' },
  { id: 'clarity', label: 'Clarity', weight: 15, q: 'Can learners read the labels and find the main idea at both widths?' },
  { id: 'interaction', label: 'Interaction value', weight: 10, q: 'Do controls and playback reveal meaningful changes?' },
  { id: 'accessibility', label: 'Accessibility', weight: 10, q: 'Can learners use the keyboard, text equivalents and reduced motion?' },
  { id: 'visual', label: 'Visual quality', weight: 5, q: 'Do color and hierarchy support the explanation?' },
  { id: 'performance', label: 'Performance', weight: 5, q: 'How quickly does the page render for its size and device requirements?' },
  { id: 'simplicity', label: 'Simplicity', weight: 5, q: 'Does every component earn its place?' }
];

export function total(scores, criteria = rubric) {
  let sum = 0;
  for (const { id, weight } of criteria) {
    const value = scores?.[id];
    if (!Number.isInteger(value) || value < 1 || value > 5) return null;
    sum += value * weight;
  }
  return Math.round(sum / 5);
}

export function compare(a, b) {
  return b.weighted - a.weighted || b.simplicity - a.simplicity ||
    Number(b.dimension === '2D') - Number(a.dimension === '2D');
}
