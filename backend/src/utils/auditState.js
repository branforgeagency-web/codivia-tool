const { AUDIT_STATUS, APPEAL_STATUS, STUDENT_AUDIT_STATES, STUDENT_AUDIT_ACTIONS } = require('../config/auditors');

// Where one submission stands in the audit, and what the student may do with it. Pure functions:
// `result` = the ChartResult (at, auditRequestedAt, auditPausedAt, audit summary), `audit` = its
// ChartAudit row if any (status, resultAt, finalizedAt). Used by the chart list, the workspace
// (chart.auditFlow) and the server checks on submit / pause / redo / appeal.

const isCurrent = (result, audit) => Boolean(audit && audit.resultAt === result.at); // an audit of an older submission doesn't count

const stateKeyOf = (result, audit) => {
  if (!result) return null;
  const current = isCurrent(result, audit);
  if ((current && audit.finalizedAt) || (result.audit && result.audit.finalizedAt)) return 'completed';
  if (result.auditPausedAt) return 'paused';
  if (result.audit) {
    const appeal = result.audit.appeal && result.audit.appeal.status;
    return appeal === APPEAL_STATUS.OPEN ? 'appealOpen' : appeal === APPEAL_STATUS.ANSWERED ? 'appealAnswered' : 'audited';
  }
  if (result.auditRequestedAt === null) return 'notSent'; // no field = submitted before Submit to Audit existed: already queued
  return current && audit.status === AUDIT_STATUS.DRAFT ? 'inReview' : 'sent';
};

// { key, label, tone, hint } for the badge, or null when the chart was never submitted.
const studentAuditState = (result, audit) => {
  const key = stateKeyOf(result, audit);
  return key ? { key, ...STUDENT_AUDIT_STATES[key] } : null;
};

// What the buttons may do in this state. lockReason: why Submit is off (null = Submit allowed).
// busyReason: why pause / redo are off. continueAudit: Submit sends the corrected chart back to the auditor.
const RULES = {
  notSent: { canSubmit: true, canRedo: true },
  sent: { canPause: true, canRedo: true, lock: 'sent' },
  inReview: { lock: 'inReview', busy: 'inReview' },
  audited: { canAppeal: true, canPause: true, canRedo: true, lock: 'audited' },
  appealAnswered: { canAppeal: true, canPause: true, canRedo: true, lock: 'audited' },
  appealOpen: { lock: 'appealOpen', busy: 'appealOpen' },
  paused: { canSubmit: true, continueAudit: true, canRedo: true, canAppeal: true }, // may still appeal findings while correcting
  completed: { canRedo: true, lock: 'completed', busy: 'completed' },
};

const studentAuditActions = (result, audit) => {
  const key = stateKeyOf(result, audit);
  if (!key) return { state: null, canSubmit: true, continueAudit: false, canPause: false, canRedo: false, canAppeal: false, lockReason: null, busyReason: null };
  let r = RULES[key];
  // Paused with an appeal still waiting: no second appeal, and Continue audit waits for the answer
  // (sending the correction would close this round with the appeal unanswered).
  if (key === 'paused' && result.audit && result.audit.appeal && result.audit.appeal.status === APPEAL_STATUS.OPEN) {
    r = { canRedo: true, lock: 'appealOpen' };
  }
  const T = STUDENT_AUDIT_ACTIONS;
  return {
    state: key,
    canSubmit: Boolean(r.canSubmit),
    continueAudit: Boolean(r.continueAudit),
    canPause: Boolean(r.canPause),
    canRedo: Boolean(r.canRedo),
    canAppeal: Boolean(r.canAppeal),
    lockReason: r.lock ? T.locked[r.lock] : null,
    busyReason: r.busy ? T.busy[r.busy] : null,
  };
};

module.exports = { isCurrent, stateKeyOf, studentAuditState, studentAuditActions };
