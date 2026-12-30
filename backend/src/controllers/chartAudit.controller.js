const { chartAuditService: s, auditService: audit } = require('../services');
const { auditEmail } = require('../email');
const httpStatus = require('../utils/httpStatus');

const getMeta = (req, res) => {
  res.status(httpStatus.OK).json(s.getMeta());
};

const getSummary = async (req, res) => {
  res.status(httpStatus.OK).json(await s.getSummary(req.user));
};

const getStudents = async (req, res) => {
  res.status(httpStatus.OK).json(await s.getStudents(req.user, req.query));
};

const getQueue = async (req, res) => {
  res.status(httpStatus.OK).json(await s.getQueue(req.user, req.query));
};

const getAudit = async (req, res) => {
  res.status(httpStatus.OK).json(await s.getAudit(req.user, req.params.studentId, req.params.chartId, req.query));
};

const saveAudit = async (req, res) => {
  const { studentId, chartId } = req.params;
  const out = await s.saveAudit(req.user, studentId, chartId, req.body);
  if (req.body.complete) {
    const label = await audit.labelOf('student', studentId);
    await audit.record(req.user, 'audit.complete', {
      target: { type: 'student', id: studentId, label: `${chartId} · ${label}` },
      summary: `${out.wasCompleted ? 'Updated' : 'Completed'} audit — ${
        out.autoAccuracy == null
          ? `score set to ${out.finalAccuracy}%`
          : `${req.body.verdict === 'agree' ? 'agreed with' : 'adjusted'} ${out.autoAccuracy}%${req.body.verdict === 'agree' ? '' : ' → ' + out.finalAccuracy + '%'}`
      }`,
      details: { chart: chartId, verdict: req.body.verdict, autoAccuracy: out.autoAccuracy, finalAccuracy: out.finalAccuracy, findings: req.body.findings.length },
    });
    // Not awaited: the email never delays or fails the save.
    auditEmail(out.wasCompleted ? 'updated' : 'audited', {
      studentId,
      chartId,
      auditorName: req.user.name,
      verdict: req.body.verdict,
      autoScore: out.autoAccuracy,
      score: out.finalAccuracy,
      findings: req.body.findings,
      remarks: req.body.feedback,
    });
  }
  res.status(httpStatus.OK).json(out);
};

const answerAppeal = async (req, res) => {
  const { studentId, chartId } = req.params;
  const out = await s.answerAppeal(req.user, studentId, chartId, req.body);
  const label = await audit.labelOf('student', studentId);
  await audit.record(req.user, 'audit.appeal', {
    target: { type: 'student', id: studentId, label: `${chartId} · ${label}` },
    summary: `Answered appeal — ${out.accepted} of ${out.appeal.items.length} accepted${out.after !== out.before ? `, score ${out.before}% → ${out.after}%` : ''}`,
    details: { chart: chartId, accepted: out.accepted, appealed: out.appeal.items.length, before: out.before, after: out.after },
  });
  auditEmail('appealAnswered', {
    studentId,
    chartId,
    auditorName: req.user.name,
    score: out.after,
    scoreBefore: out.before,
    appeal: { accepted: out.accepted, total: out.appeal.items.length, items: out.appeal.items },
  });
  res.status(httpStatus.OK).json(out);
};

const finalizeAudit = async (req, res) => {
  const { studentId, chartId } = req.params;
  const out = await s.finalizeAudit(req.user, studentId, chartId);
  const label = await audit.labelOf('student', studentId);
  await audit.record(req.user, 'audit.finalize', {
    target: { type: 'student', id: studentId, label: `${chartId} · ${label}` },
    summary: 'Verified and completed audit',
    details: { chart: chartId },
  });
  auditEmail('completed', { studentId, chartId, auditorName: req.user.name, score: out.finalAccuracy });
  res.status(httpStatus.OK).json(out);
};

// Audit report: preview (the email as the student will get it) and send it now.
const getReport = async (req, res) => {
  res.status(httpStatus.OK).json(await s.getReport(req.user, req.params.studentId, req.params.chartId));
};

const sendReport = async (req, res) => {
  const { studentId, chartId } = req.params;
  const out = await s.sendReport(req.user, studentId, chartId);
  const label = await audit.labelOf('student', studentId);
  await audit.record(req.user, 'audit.report', {
    target: { type: 'student', id: studentId, label: `${chartId} · ${label}` },
    summary: 'Sent audit report to student',
    details: { chart: chartId, sends: out.sends },
  });
  res.status(httpStatus.OK).json(out);
};

module.exports = { getMeta, getSummary, getStudents, getQueue, getAudit, saveAudit, answerAppeal, finalizeAudit, getReport, sendReport };
