// Physician (CDI) query: number, templates and statuses, as in hospital CDI / query software.
// Templates follow the AHIMA / ACDIS query practice brief: non-leading, with clinical indicators and
// options that include "other" and "clinically undetermined". Never mention payment or the DRG.
const QUERY_NUMBER = Object.freeze({ counter: 'physicianQueries', prefix: 'Q-', digits: 6 });

// Status shown to the student: sent and waiting → responded → closed (the student closes it once the
// answer is used in the coding).
const QUERY_STATES = Object.freeze({
  pending: { label: 'Pending', tone: 'warn' },
  responded: { label: 'Responded', tone: 'info' },
  closed: { label: 'Closed', tone: 'ok' },
});

const QUERY_TEMPLATES = Object.freeze([
  {
    key: 'specificity',
    label: 'Diagnosis specificity',
    question: 'Based on the clinical indicators above, please document the type, acuity or cause of the condition being treated.',
    options: ['Other (please specify)', 'Clinically undetermined'],
  },
  {
    key: 'validation',
    label: 'Clinical validation',
    question: 'The diagnosis documented in the record does not appear to be supported by the clinical indicators above. Please clarify whether the diagnosis is:',
    options: ['Confirmed (please document the supporting indicators)', 'Ruled out', 'Other (please specify)', 'Clinically undetermined'],
  },
  {
    key: 'conflict',
    label: 'Conflicting documentation',
    question: 'The record contains conflicting documentation about this condition (see indicators). Please clarify which is correct:',
    options: ['Other (please specify)', 'Clinically undetermined'],
  },
  {
    key: 'poa',
    label: 'Present on admission',
    question: 'Please clarify whether the condition below was present at the time the order for inpatient admission was written:',
    options: ['Present on admission', 'Not present on admission (developed after admission)', 'Clinically undetermined'],
  },
  {
    key: 'relationship',
    label: 'Cause and effect',
    question: 'Based on the clinical indicators above, please clarify whether a relationship exists between these conditions:',
    options: ['Related (please document the relationship)', 'Not related', 'Other (please specify)', 'Clinically undetermined'],
  },
  {
    key: 'procedure',
    label: 'Procedure documentation',
    question: 'Please clarify the procedure performed (approach, body part, device or extent) as documented in the operative note:',
    options: ['Other (please specify)', 'Unable to determine'],
  },
]);

module.exports = { QUERY_NUMBER, QUERY_STATES, QUERY_TEMPLATES };
