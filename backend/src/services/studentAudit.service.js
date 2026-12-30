const { AuditAssignment, ChartAttempt, ChartAudit, ChartResult, ChartWork } = require('../models');
const {
  AUDIT_STATUS,
  APPEAL_STATUS,
  APPEAL_STATUS_LIST,
  APPEAL_DECISIONS,
  APPEAL_RULES,
  APPEAL_TEXT,
  AUDIT_REPORT,
  RESULT_ACTIONS,
  STUDENT_AUDIT_ACTIONS,
  STUDENT_AUDIT_STATES,
} = require('../config/auditors');
const auditReport = require('./auditReport.service');
const chartWorkService = require('./chartWork.service');
const { WORK_LIMITS, WORK_STATUS } = require('../config/workQueue');
const { findChart } = require('./chartWork.service');
const { isCurrent, studentAuditState, studentAuditActions } = require('../utils/auditState');
const { attemptView } = require('../utils/auditHistory');
const ApiError = require('../utils/ApiError');
const httpStatus = require('../utils/httpStatus');

// ---------- Student side of the audit: Submit to Audit, appeals, Correct my coding (pause), Redo ----------
// What is allowed in each state lives in utils/auditState.js; the history never loses anything:
// a finished round goes to ChartAudit.rounds (chartWork.service submitWork), an attempt to ChartAttempt (Redo).

const DAY = 24 * 60 * 60 * 1000;
const DUPLICATE_KEY = 11000;
const conflict = (message) => new ApiError(httpStatus.CONFLICT, message);
const fieldError = (field, message) => new ApiError(httpStatus.BAD_REQUEST, message, [{ field, message }]);
const pushLog = (text) => ({ $push: { activity: { $each: [{ at: new Date(), kind: 'audit', text: String(text).slice(0, 300) }], $slice: -WORK_LIMITS.activity } } });
const logWork = (student, chartId, text) => ChartWork.updateOne({ student: student._id, chart: chartId }, pushLog(text));

const RESULT_STATE_FIELDS = 'at auditRequestedAt auditPausedAt audit round attempt';
const AUDIT_STATE_FIELDS = 'status resultAt finalizedAt';

// The student's result + audit for one chart, with what they may do now.
const loadState = async (student, chartId, resultFields = RESULT_STATE_FIELDS, auditFields = AUDIT_STATE_FIELDS) => {
  const filter = { student: student._id, chart: chartId };
  const [result, audit] = await Promise.all([ChartResult.findOne(filter).select(resultFields).lean(), ChartAudit.findOne(filter).select(auditFields).lean()]);
  return { result, audit, actions: studentAuditActions(result, audit) };
};

const myState = async (student, deptKey, chartId, resultFields, auditFields) => {
  const chart = await findChart(student, deptKey, chartId);
  const s = await loadState(student, chartId, resultFields, auditFields);
  if (!s.result) throw conflict('This chart has no submission. Reload the page.');
  return { chart, ...s };
};

// Earlier attempts and audit rounds of this chart (student-safe: no answer key).
const historyOf = async (studentId, chartId) => {
  const [attempts, audit] = await Promise.all([
    ChartAttempt.find({ student: studentId, chart: chartId }).sort({ attempt: -1 }).lean(),
    ChartAudit.findOne({ student: studentId, chart: chartId }).select('rounds').lean(),
  ]);
  return { rounds: [...((audit && audit.rounds) || [])].reverse(), attempts: attempts.map(attemptView) };
};

// Wording, rules, state and allowed actions for the workspace (sent with the chart as `auditFlow`).
const auditFlowOf = async (student, dept, chartId) => {
  const [hasAuditor, state, history] = await Promise.all([
    AuditAssignment.exists({ student: student._id, dept }),
    loadState(student, chartId),
    historyOf(student._id, chartId),
  ]);
  return {
    actions: RESULT_ACTIONS,
    buttons: STUDENT_AUDIT_ACTIONS,
    appeal: { rules: APPEAL_RULES, text: APPEAL_TEXT, decisions: APPEAL_DECISIONS, statuses: APPEAL_STATUS_LIST },
    hasAuditor: Boolean(hasAuditor),
    state: studentAuditState(state.result, state.audit),
    can: state.actions,
    history,
  };
};

// Puts the latest submission in the auditor's queue. Idempotent: a repeat request (double click, two
// tabs) answers with the time it was first sent. Results from before this step existed have no
// auditRequestedAt field and are already in the queue.
const requestAudit = async (student, deptKey, chartId) => {
  const { chart, result } = await myState(student, deptKey, chartId);
  if (result.auditRequestedAt !== null) return { auditRequestedAt: result.auditRequestedAt || new Date(result.at), already: true };
  if (!(await AuditAssignment.exists({ student: student._id, dept: chart.dept }))) throw conflict(RESULT_ACTIONS.audit.noAuditor);
  const auditRequestedAt = new Date();
  // Only an unsent row of this submission (`at`) is marked: of two requests at once, one writes.
  const { modifiedCount } = await ChartResult.updateOne({ student: student._id, chart: chartId, at: result.at, auditRequestedAt: null }, { $set: { auditRequestedAt } });
  if (!modifiedCount) {
    const now = await ChartResult.findOne({ student: student._id, chart: chartId }).select('at auditRequestedAt').lean();
    if (!now || now.at !== result.at) throw conflict('You submitted this chart again. Reload to send the new submission.');
    return { auditRequestedAt: now.auditRequestedAt, already: true };
  }
  await logWork(student, chartId, 'Submitted to audit');
  return { auditRequestedAt };
};

// Appeal findings of the completed audit: the findings the student disputes (by index) with a reason
// each. As often as needed: a new appeal is possible once the last one is answered, until the auditor
// completes the chart. Earlier answered appeals move to `appeals` (history).
const sendAppeal = async (student, deptKey, chartId, { items }) => {
  const { result, actions } = await myState(student, deptKey, chartId);
  if (!actions.canAppeal) throw conflict(actions.state === 'appealOpen' ? APPEAL_TEXT.used : actions.state === 'completed' ? APPEAL_TEXT.finalized : 'This chart has no completed audit to appeal');
  const audit = await ChartAudit.findOne({ student: student._id, chart: chartId }).select('resultAt status completedAt findings appeal appeals finalizedAt').lean();
  if (!isCurrent(result, audit) || audit.status !== AUDIT_STATUS.COMPLETED) throw conflict('This chart has no completed audit to appeal');
  if (APPEAL_RULES.windowDays && Date.now() - new Date(audit.completedAt).getTime() > APPEAL_RULES.windowDays * DAY)
    throw conflict(APPEAL_TEXT.closed.replace('{days}', APPEAL_RULES.windowDays));
  const findings = audit.findings || [];
  if (items.some((i) => !findings[i.finding])) throw fieldError('items', 'Appeal only the findings listed on this audit');

  const appeal = {
    status: APPEAL_STATUS.OPEN,
    at: new Date(),
    items: items.map((i) => ({ finding: i.finding, code: findings[i.finding].code || '', type: findings[i.finding].type, reason: i.reason })),
    answeredAt: null,
  };
  const appeals = audit.appeal ? [...(audit.appeals || []), audit.appeal] : audit.appeals || [];
  // Only while no appeal is open and the chart is not completed: of two sends at once, one writes.
  const { modifiedCount } = await ChartAudit.updateOne(
    { _id: audit._id, resultAt: result.at, finalizedAt: null, 'appeal.status': { $ne: APPEAL_STATUS.OPEN } },
    { $set: { appeal, appeals } }
  );
  if (!modifiedCount) throw conflict(APPEAL_TEXT.used);
  await ChartResult.updateOne({ student: student._id, chart: chartId, at: result.at }, { $set: { 'audit.appeal': appeal, 'audit.appeals': appeals } });
  await logWork(student, chartId, `Appealed ${items.length} audit finding${items.length === 1 ? '' : 's'}`);
  return { appeal, appeals };
};

// "Correct my coding": take the chart back from the audit to fix it. Submit then becomes
// "Continue audit" (chartWork.service submitWork). Idempotent.
const pauseAudit = async (student, deptKey, chartId) => {
  const { result, actions } = await myState(student, deptKey, chartId);
  if (actions.state === 'paused') return { auditPausedAt: result.auditPausedAt, already: true };
  if (!actions.canPause) throw conflict(actions.busyReason || STUDENT_AUDIT_ACTIONS.busy.notAudited);
  const auditPausedAt = new Date();
  const { modifiedCount } = await ChartResult.updateOne({ student: student._id, chart: chartId, at: result.at, auditPausedAt: null }, { $set: { auditPausedAt } });
  if (!modifiedCount) throw conflict('This chart changed meanwhile. Reload the page.');
  await logWork(student, chartId, 'Took the chart back from the audit to correct it');
  return { auditPausedAt };
};

// Redo: start the chart again. The whole attempt (score, coding sheet, audit, rounds, appeals) is
// copied to ChartAttempt first; then the result and audit are removed and the work sheet starts blank.
const redoChart = async (student, deptKey, chartId) => {
  const { chart, actions } = await myState(student, deptKey, chartId, '-_id', '-_id');
  if (!actions.canRedo) throw conflict(actions.busyReason || 'This chart cannot be started again now.');
  const filter = { student: student._id, chart: chartId };
  const [result, audit, last] = await Promise.all([
    ChartResult.findOne(filter).select('-_id').lean(),
    ChartAudit.findOne(filter).select('-_id').lean(),
    ChartAttempt.findOne(filter).sort({ attempt: -1 }).select('attempt').lean(),
  ]);
  // This attempt's number: its own (set on submit), or one past the last one kept.
  const attempt = Math.max(result.attempt || 0, ((last && last.attempt) || 0) + 1);
  try {
    await ChartAttempt.create({ ...filter, dept: chart.dept, attempt, result, audit: audit || undefined, endedAt: new Date() });
  } catch (err) {
    if (err.code === DUPLICATE_KEY) throw conflict('This chart was just started again. Reload the page.');
    throw err;
  }
  // Removed only after the copy is saved, and only the row that was copied.
  await Promise.all([ChartResult.deleteOne({ ...filter, at: result.at }), audit ? ChartAudit.deleteOne(filter) : null]);
  await ChartWork.updateOne(filter, { $set: { status: WORK_STATUS.IN_PROGRESS, draft: null, submittedAt: null }, ...pushLog(`Redo — attempt ${attempt} kept in the history`) });
  return { attempt, done: STUDENT_AUDIT_ACTIONS.redo.done };
};

// The audit report of this chart, once the auditor has sent it (chart list "Report"): { subject, html, sentAt }.
const getMyReport = async (student, deptKey, chartId) => {
  await chartWorkService.findChart(student, deptKey, chartId, undefined, { allowLocked: true }); // also when the pack has ended; via the module, so tests can stub access
  const { audit, doc, labels } = await auditReport.loadReport(student._id, chartId);
  if (!audit.reportSentAt) throw new ApiError(httpStatus.NOT_FOUND, AUDIT_REPORT.student.notSent);
  return { doc, labels, text: AUDIT_REPORT.student, sentAt: audit.reportSentAt };
};

module.exports = { auditFlowOf, requestAudit, sendAppeal, pauseAudit, redoChart, historyOf, loadState, studentAuditState, studentAuditActions, getMyReport, STUDENT_AUDIT_STATES };
