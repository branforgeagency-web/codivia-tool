const { test } = require('node:test');
const assert = require('node:assert/strict');
const { AuditAssignment, Chart, ChartAudit, ChartResult, ChartWork, User } = require('../src/models');
const service = require('../src/services/chartAudit.service');
const email = require('../src/email');
const { buildReportEmail } = email;
const { AUDIT_REPORT } = require('../src/config/auditors');

// Audit report (auditor queue "Report"): models stubbed, emails are off in tests.
const q = (value) => ({
  select() {
    return this;
  },
  lean: async () => value,
});

const auditor = { _id: 'aaaaaaaaaaaaaaaaaaaaaaaa', name: 'Asha Auditor', role: 'auditor' };
const STUDENT = '0123456789abcdef01234567';
const CHART = 'EM-0001';
const chart = { _id: CHART, dept: 'EM', deptName: 'Emergency', position: 3, title: 'Chest pain visit', difficulty: 'beginner' };
const finalAudit = {
  _id: 'au1',
  auditor: auditor._id,
  resultAt: 1000,
  status: 'completed',
  verdict: 'adjusted',
  autoAccuracy: 80,
  finalAccuracy: 70,
  findings: [
    { code: 'I10', type: 'unsupported', comment: 'Not documented in the A/P' },
    { code: '', type: 'missing', comment: 'Missed the ECG' },
  ],
  feedback: 'Read the assessment carefully.',
  appeals: [{ answeredAt: new Date(), items: [{ code: 'I10', decision: 'upheld', reply: 'Still not documented' }] }],
  appeal: { status: 'answered', answeredAt: new Date(), items: [{ code: 'E119', decision: 'accepted', reply: 'You are right' }] },
  completedAt: new Date(),
  finalizedAt: new Date(),
  reportSentAt: null,
  reportSends: 0,
};

const stub = (t, { audit = finalAudit, assigned = true, emailOn = false, sendResult = { sent: true } } = {}) => {
  const sent = [];
  const savedEmail = { emailEnabled: email.emailEnabled, sendEmail: email.sendEmail };
  t.after(() => Object.assign(email, savedEmail));
  // Never a real email from the tests, whatever .env says.
  email.emailEnabled = () => emailOn;
  email.sendEmail = async (m) => {
    sent.push(m);
    return sendResult;
  };
  const saved = {
    Chart: { findById: Chart.findById },
    AuditAssignment: { exists: AuditAssignment.exists },
    ChartResult: { findOne: ChartResult.findOne },
    ChartAudit: { findOne: ChartAudit.findOne, updateOne: ChartAudit.updateOne },
    ChartWork: { updateOne: ChartWork.updateOne },
    User: { findById: User.findById },
  };
  t.after(() => {
    Object.assign(Chart, saved.Chart);
    Object.assign(AuditAssignment, saved.AuditAssignment);
    Object.assign(ChartResult, saved.ChartResult);
    Object.assign(ChartAudit, saved.ChartAudit);
    Object.assign(ChartWork, saved.ChartWork);
    Object.assign(User, saved.User);
  });
  Chart.findById = () => q(chart);
  AuditAssignment.exists = async () => (assigned ? { _id: 'x' } : null);
  ChartResult.findOne = () => q({ at: 1000, round: 1 });
  ChartAudit.findOne = () => q(audit);
  ChartAudit.updateOne = async () => ({ modifiedCount: 1 });
  ChartWork.updateOne = async () => ({});
  User.findById = (id) => q(String(id) === STUDENT ? { name: 'Ravi Student', email: 'ravi@example.com' } : { name: 'Asha Auditor' });
  return { sent };
};

test('report email has scores, every finding, remarks and all answered appeal replies', () => {
  const mail = buildReportEmail({ student: { name: 'Ravi' }, chart, result: { at: 1000, round: 1 }, audit: finalAudit, auditorName: 'Asha' });
  assert.match(mail.subject, /Audit report: Chest pain visit/);
  for (const s of ['Ravi', '70%', '80%', 'I10', 'Not documented in the A/P', 'Missed the ECG', 'Read the assessment carefully.', 'Still not documented', 'You are right', '1 of 2 accepted', 'Asha']) {
    assert.ok(mail.html.includes(s) || mail.text.includes(s), s + ' missing');
  }
});

test('report document: details, scores, findings with labels, remarks and every answered appeal', () => {
  const { buildReportDoc } = require('../src/utils/auditReportDoc');
  const doc = buildReportDoc({ student: { name: 'Ravi', studentId: 'STU-00001' }, chart, result: { at: 1000, round: 2, attempt: 1 }, audit: finalAudit, auditorName: 'Asha' });
  const field = (k) => (doc.details.find((d) => d.key === k) || {}).value;
  assert.equal(field('chartId'), CHART);
  assert.equal(field('studentId'), 'STU-00001');
  assert.equal(field('round'), '2');
  assert.equal(field('attempt'), undefined); // attempt 1 is not shown
  assert.deepEqual(doc.scores, { auto: 80, final: 70, verdict: AUDIT_REPORT.doc.verdicts.adjusted, findings: 2 });
  assert.equal(doc.findings[0].code, 'I10');
  assert.ok(!doc.findings[0].type.includes('—')); // short label, full one in typeFull
  assert.equal(doc.findings[1].code, AUDIT_REPORT.doc.wholeChart);
  assert.equal(doc.remarks, 'Read the assessment carefully.');
  assert.deepEqual(doc.appeals.map((a) => [a.code, a.tone]), [['I10', 'danger'], ['E119', 'ok']]);
  assert.match(doc.reference, /^AR-EM-0001-/);
});

test('preview: the exact email, recipient, last sent; send is off while emails are off', async (t) => {
  stub(t);
  const r = await service.getReport(auditor, STUDENT, CHART);
  assert.equal(r.to, 'ravi@example.com');
  assert.match(r.html, /Missed the ECG/);
  assert.equal(r.sentAt, null);
  assert.equal(r.canSend, false); // emails switched off in this stub
  assert.equal(r.reason, AUDIT_REPORT.emailOff);
  await assert.rejects(() => service.sendReport(auditor, STUDENT, CHART), (e) => e.message === AUDIT_REPORT.emailOff);
});

test('send: emails the report to the student and records when', async (t) => {
  const { sent } = stub(t, { emailOn: true });
  const updates = [];
  ChartAudit.updateOne = async (f, u) => updates.push(u);
  const out = await service.sendReport(auditor, STUDENT, CHART);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].to, 'ravi@example.com');
  assert.match(sent[0].subject, /Audit report/);
  assert.equal(out.sends, 1);
  assert.ok(updates[0].$set.reportSentAt instanceof Date);
  assert.deepEqual(updates[0].$inc, { reportSends: 1 });
});

test('send again is allowed, but not twice within the cooldown', async (t) => {
  stub(t, { emailOn: true, audit: { ...finalAudit, reportSentAt: new Date(), reportSends: 1 } });
  await assert.rejects(() => service.sendReport(auditor, STUDENT, CHART), (e) => e.message === AUDIT_REPORT.cooldown);
});

test('a failed send is reported and not recorded as sent', async (t) => {
  stub(t, { emailOn: true, sendResult: { failed: 'SES down' } });
  let recorded = false;
  ChartAudit.updateOne = async () => (recorded = true);
  await assert.rejects(() => service.sendReport(auditor, STUDENT, CHART), (e) => e.message === AUDIT_REPORT.failed);
  assert.equal(recorded, false);
});

test('only verified & completed audits of the current submission have a report', async (t) => {
  stub(t, { audit: { ...finalAudit, finalizedAt: null } });
  await assert.rejects(() => service.getReport(auditor, STUDENT, CHART), (e) => e.message === AUDIT_REPORT.notFinal);
});

test('an audit of an older submission has no report', async (t) => {
  stub(t, { audit: { ...finalAudit, resultAt: 999 } });
  await assert.rejects(() => service.getReport(auditor, STUDENT, CHART), (e) => e.message === AUDIT_REPORT.notFinal);
});

test('student sees the report only after the auditor sent it', async (t) => {
  const studentAudit = require('../src/services/studentAudit.service');
  const chartWork = require('../src/services/chartWork.service');
  const findChart = chartWork.findChart;
  t.after(() => (chartWork.findChart = findChart));
  chartWork.findChart = async () => chart; // the student has access to this chart
  const me = { _id: STUDENT };
  stub(t);
  await assert.rejects(() => studentAudit.getMyReport(me, 'EM', CHART), (e) => e.message === AUDIT_REPORT.student.notSent);
  stub(t, { audit: { ...finalAudit, reportSentAt: new Date('2026-12-11T10:00:00Z') } });
  const out = await studentAudit.getMyReport(me, 'EM', CHART);
  assert.equal(out.html, undefined); // the student gets the document, not the email markup
  assert.equal(out.doc.findings[1].comment, 'Missed the ECG');
  assert.equal(out.labels.title, AUDIT_REPORT.doc.title);
  assert.deepEqual(out.sentAt, new Date('2026-12-11T10:00:00Z'));
  stub(t, { audit: { ...finalAudit, finalizedAt: null, reportSentAt: new Date() } });
  await assert.rejects(() => studentAudit.getMyReport(me, 'EM', CHART), (e) => e.message === AUDIT_REPORT.notFinal);
});

test('other auditors cannot open the report', async (t) => {
  stub(t, { assigned: false });
  await assert.rejects(() => service.getReport(auditor, STUDENT, CHART), /audit assignments/);
});
