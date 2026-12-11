// What the AI is given besides the prompt: the chart documentation and the student's submitted coding.
// Never the answer key, keyMeta or CDI response (the AI reviews independently, like a second coder),
// and no patient name. Pure function: tested in test/aiReview.test.js.

const clean = (v) => (v == null ? '' : String(v).trim());
const section = (title, body) => (clean(body) ? `## ${title}\n${clean(body)}\n` : '');
const json = (v) => JSON.stringify(v, null, 1);
const has = (v) => v != null && !(Array.isArray(v) && !v.length) && !(typeof v === 'object' && !Array.isArray(v) && !Object.keys(v).length) && v !== '';

const documentsText = (docs = []) =>
  docs
    .map((d) => {
      const head = [d.title, d.type, d.specialty, d.author, d.date].map(clean).filter(Boolean).join(' · ');
      return `### ${head || 'Document'}\n${clean(d.body)}`;
    })
    .join('\n\n');

// The coding the student submitted (ChartResult.submission), without workspace-only noise.
const codingOf = (submission = {}) => {
  const draft = submission.draft || {};
  const out = {
    diagnoses: submission.dx,
    chargeLines: submission.lines,
    procedures: submission.pcs,
    drg: submission.drg,
    dischargeDisposition: submission.disp,
    denialDecision: submission.decision,
    studentComment: submission.comment,
    abstract: draft.abs,
    noneAtThisVisit: draft.noneSteps,
  };
  return Object.fromEntries(Object.entries(out).filter(([, v]) => has(v)));
};

/** buildChartInput(chart, submission, { maxChars }) → the text sent to the AI with the prompt. */
const buildChartInput = (chart, submission, { maxChars = 120000 } = {}) => {
  const p = chart.patient || {};
  const facts = [
    ['Department', chart.deptName || chart.dept],
    ['Encounter type', chart.encounterType],
    ['Billing type', chart.billingType],
    ['Work type', chart.workType],
    ['Patient', [p.age != null ? p.age + ' years' : '', p.sex].filter(Boolean).join(', ')],
  ]
    .filter(([, v]) => clean(v))
    .map(([k, v]) => `- ${k}: ${v}`)
    .join('\n');
  let docs = section('Chart record', chart.record) + section('Chart documents', documentsText(chart.documents));
  if (docs.length > maxChars) docs = docs.slice(0, maxChars) + '\n[… chart text cut for length]\n';
  return [
    '# Chart',
    facts,
    '',
    docs,
    has(chart.original) ? section('Original claim / charges on the chart', json(chart.original)) : '',
    has(chart.denial) ? section('Denial', json(chart.denial)) : '',
    "# Student's submitted coding",
    json(codingOf(submission)),
  ]
    .filter((x) => x !== '')
    .join('\n');
};

module.exports = { buildChartInput, codingOf };
