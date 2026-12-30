const { APPEAL_DECISIONS, AUDIT_REPORT, FINDING_TYPES } = require('../config/auditors');
const { ALLOCATION_LEVELS } = require('../config/allocations');

// The audit report as document data (in-app view / print; the email is built separately in email/audit.js).
// Pure: the caller loads chart, result, audit, student and the auditor's name. Labels are resolved here so
// the screen only lays the data out. Dates stay ISO; the browser formats them.

const D = AUDIT_REPORT.doc;
const labelOf = (list, field = 'label') => new Map(list.map((x) => [x.key, x[field] || x.label]));
const findingType = labelOf(FINDING_TYPES);
const decision = labelOf(APPEAL_DECISIONS, 'short');
const decisionTone = labelOf(APPEAL_DECISIONS, 'tone');
const level = labelOf(ALLOCATION_LEVELS);

// Every answered appeal item (earlier appeals first, then the latest one).
const answeredItems = (audit) =>
  [...(audit.appeals || []), audit.appeal]
    .filter((a) => a && a.answeredAt)
    .flatMap((a) => a.items || [])
    .filter((i) => i.decision);

const buildReportDoc = ({ student = {}, chart, result = {}, audit, auditorName = '' }) => {
  const findings = (audit.findings || []).map((f, i) => ({
    n: i + 1,
    code: f.code || D.wholeChart,
    type: (findingType.get(f.type) || f.type || '').split(' — ')[0],
    typeFull: findingType.get(f.type) || f.type || '',
    comment: f.comment || '',
  }));
  const appeals = answeredItems(audit).map((i) => ({
    code: i.code || D.wholeChart,
    reason: i.reason || '',
    decision: decision.get(i.decision) || i.decision,
    tone: decisionTone.get(i.decision) || '',
    reply: i.reply || '',
  }));
  const verifiedAt = audit.finalizedAt || null;
  return {
    reference: `AR-${chart._id}-${new Date(verifiedAt || audit.completedAt || Date.now()).getTime().toString(36).toUpperCase()}`,
    issuedAt: verifiedAt,
    details: [
      ['chart', chart.title],
      ['chartId', chart._id],
      ['department', [chart.deptName || chart.dept, chart.position ? '#' + chart.position : ''].filter(Boolean).join(' · ')],
      ['disease', chart.diseaseName],
      ['level', level.get(chart.difficulty) || chart.difficulty],
      ['student', student.name],
      ['studentId', student.studentId],
      ['auditor', auditorName],
      ['round', result.round > 1 ? String(result.round) : ''],
      ['attempt', result.attempt > 1 ? String(result.attempt) : ''],
      ['submitted', result.at ? new Date(result.at).toISOString() : '', 'date'],
      ['audited', audit.completedAt ? new Date(audit.completedAt).toISOString() : '', 'date'],
      ['verified', verifiedAt ? new Date(verifiedAt).toISOString() : '', 'date'],
    ]
      .filter(([, v]) => v)
      .map(([key, value, kind]) => ({ key, label: D.fields[key], value, kind: kind || 'text' })),
    scores: {
      auto: audit.autoAccuracy ?? null,
      final: audit.finalAccuracy ?? null,
      verdict: D.verdicts[audit.verdict && audit.autoAccuracy == null ? 'set' : audit.verdict] || '',
      findings: findings.length,
    },
    findings,
    remarks: audit.feedback || '',
    appeals,
    auditor: auditorName,
  };
};

module.exports = { buildReportDoc };
