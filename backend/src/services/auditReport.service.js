const { Chart, ChartAudit, ChartResult, User } = require('../models');
const { AUDIT_REPORT } = require('../config/auditors');
const { diseaseNameOf } = require('./disease.service');
const email = require('../email'); // used as email.x so tests can swap it
const { buildReportDoc } = require('../utils/auditReportDoc');
const ApiError = require('../utils/ApiError');
const httpStatus = require('../utils/httpStatus');

// The audit report of a verified & completed chart, as the email the student gets (email/audit.js
// buildReportEmail, wording config/emails.js). Shared by the auditor (preview / send) and the student
// (view after it was sent). Callers check who may see it first.
const loadReport = async (studentId, chartId, fallbackAuditorName = '') => {
  const [chart, result, audit, student] = await Promise.all([
    Chart.findById(chartId).select('dept deptName disease position title difficulty').lean(),
    ChartResult.findOne({ student: studentId, chart: chartId }).select('at round attempt').lean(),
    ChartAudit.findOne({ student: studentId, chart: chartId })
      .select('auditor resultAt status verdict autoAccuracy finalAccuracy findings feedback appeal appeals completedAt finalizedAt reportSentAt reportSends')
      .lean(),
    User.findById(studentId).select('name email studentId').lean(),
  ]);
  if (!chart || !result || !audit || audit.resultAt !== result.at || !audit.finalizedAt) throw new ApiError(httpStatus.CONFLICT, AUDIT_REPORT.notFinal);
  const by = await User.findById(audit.auditor).select('name').lean();
  const input = { student: student || {}, chart: { ...chart, _id: chartId, diseaseName: await diseaseNameOf(chart) }, result, audit, auditorName: (by && by.name) || fallbackAuditorName };
  const mail = email.buildReportEmail(input);
  if (!mail) throw new ApiError(httpStatus.CONFLICT, AUDIT_REPORT.emailOff);
  // doc = the in-app document view; labels = its wording (both sides render the same component).
  return { audit, student, mail, doc: buildReportDoc(input), labels: AUDIT_REPORT.doc };
};

module.exports = { loadReport };
