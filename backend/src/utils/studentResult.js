const { STUDENT_HIDDEN_RESULT_FIELDS } = require('../config/auditors');

// A result as the student may see it: the score, never the grading detail (checks, missed / wrong
// codes, the key's MS-DRG). The issues reach the student through the auditor's findings.
const toStudentResult = (r) => {
  if (!r) return r;
  const out = { ...r };
  STUDENT_HIDDEN_RESULT_FIELDS.forEach((f) => delete out[f]);
  return out;
};

module.exports = { toStudentResult };
