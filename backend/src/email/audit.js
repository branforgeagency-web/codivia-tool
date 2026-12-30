const { Chart, ChartResult } = require('../models');
const { AUDIT_EMAILS, EMAIL_FORMATS: F, EMAIL_LABELS: L, EMAIL_VERDICTS, EMAIL_LIMITS: LIM, EMAIL_OPTIONS } = require('../config/emails');
const { APPEAL_DECISIONS, FINDING_TYPES } = require('../config/auditors');
const { ALLOCATION_LEVELS } = require('../config/allocations');
const { diseaseNameOf } = require('../services/disease.service');
const { renderEmail, fill, cut } = require('./render');
const { sendToUser, appLink } = require('./notify');

// Emails to the student after an auditor's action. kind = a key of AUDIT_EMAILS, whose `rows` /
// `blocks` lists pick what is shown; every value is built here once, empty ones are left out.

const labelMap = (list, field = 'label') => new Map(list.map((x) => [x.key, x[field] || x.label]));
const decisionOf = labelMap(APPEAL_DECISIONS, 'short');
const findingTypeOf = labelMap(FINDING_TYPES);
const levelOf = labelMap(ALLOCATION_LEVELS);

const date = (at) => (at ? new Date(at).toLocaleString(F.date.locale, F.date.options) : '');
const pct = (score) => (score == null ? '' : fill(F.score, { score }));
const withNote = (line, text, max) => (text ? fill(F.note, { line, text: cut(text, max) }) : line);
const chartUrl = (chart) => appLink(fill(F.chartPath, { dept: encodeURIComponent(chart.dept), chartId: encodeURIComponent(chart._id) }));

// Pure. data: { student, chart, result: { at, round }, at, auditorName, verdict, autoScore, score, scoreBefore,
//               findings: [{ code, type, comment }], remarks, appeal: { accepted, total, items } }
const buildAuditEmail = (kind, data) => {
  const t = AUDIT_EMAILS[kind];
  if (!t || !t.enabled) return null;
  const { chart, result = {}, score, scoreBefore, autoScore, appeal } = data;
  const findings = data.findings || [];

  const values = {
    title: chart.title,
    chartId: chart._id,
    department: fill(F.department, { dept: chart.deptName || chart.dept, position: chart.position }),
    disease: chart.diseaseName,
    level: levelOf.get(chart.difficulty) || chart.difficulty,
    submitted: date(result.at),
    actionAt: date(data.at || Date.now()),
    round: result.round > 1 ? String(result.round) : '',
    status: t.status,
    verdict: EMAIL_VERDICTS[data.verdict && autoScore === null ? 'set' : data.verdict], // null = there was no automatic score
    autoScore: autoScore != null && autoScore !== score ? pct(autoScore) : '',
    score: scoreBefore != null && scoreBefore !== score ? fill(F.scoreChange, { before: scoreBefore, after: score }) : pct(score),
    findingCount: String(findings.length),
    appeal: appeal && fill(F.appealCount, appeal),
    auditor: data.auditorName,
  };
  const blocks = {
    findings: findings.slice(0, LIM.findings).map((f) => withNote(fill(F.finding, { code: f.code || L.noCode, type: findingTypeOf.get(f.type) || f.type }), f.comment, LIM.comment)),
    remarks: cut(data.remarks, LIM.remarks),
    replies: ((appeal && appeal.items) || [])
      .slice(0, LIM.replies)
      .map((i) => withNote(fill(F.reply, { code: i.code || L.noCode, decision: decisionOf.get(i.decision) || i.decision }), i.reply, LIM.reply)),
  };

  return {
    subject: fill(t.subject, { chart: chart.title || values.department }),
    ...renderEmail({
      heading: t.heading,
      intro: fill(t.intro, { student: data.student.name || L.studentFallback }),
      rows: t.rows.filter((k) => values[k]).map((k) => [L[k], values[k]]),
      blocks: t.blocks.map((k) => (Array.isArray(blocks[k]) ? { title: L[k], list: blocks[k] } : { title: L[k], text: blocks[k] })),
      next: t.next,
      link: EMAIL_OPTIONS.chartButton && { href: chartUrl(chart), label: L.button },
    }),
  };
};

// Sends the email to the student. Not awaited by callers; never throws.
const auditEmail = async (kind, { studentId, chartId, ...data }) => {
  if (!AUDIT_EMAILS[kind] || !AUDIT_EMAILS[kind].enabled) return { skipped: 'off' };
  return sendToUser(studentId, async (student) => {
    const [chart, result] = await Promise.all([
      Chart.findById(chartId).select('dept deptName disease position title difficulty').lean(),
      ChartResult.findOne({ student: studentId, chart: chartId }).select('at round').lean(),
    ]);
    return chart && buildAuditEmail(kind, { ...data, student, chart: { ...chart, diseaseName: await diseaseNameOf(chart) }, result: result || {} });
  });
};

// Every answered appeal item of the audit (earlier appeals first, then the latest one).
const answeredAppealItems = (audit) =>
  [...(audit.appeals || []), audit.appeal]
    .filter((a) => a && a.answeredAt)
    .flatMap((a) => a.items || [])
    .filter((i) => i.decision);

// Pure. The full audit report (AUDIT_EMAILS.report) from the saved audit: { subject, html, text } or null when off.
const buildReportEmail = ({ student, chart, result, audit, auditorName }) => {
  const items = answeredAppealItems(audit);
  return buildAuditEmail('report', {
    student,
    chart,
    result,
    at: audit.finalizedAt || audit.completedAt,
    auditorName,
    verdict: audit.verdict,
    autoScore: audit.autoAccuracy,
    score: audit.finalAccuracy,
    findings: audit.findings,
    remarks: audit.feedback,
    appeal: items.length ? { accepted: items.filter((i) => i.decision === 'accepted').length, total: items.length, items } : null,
  });
};

module.exports = { buildAuditEmail, buildReportEmail, auditEmail };
