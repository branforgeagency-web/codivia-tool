const { AuditAssignment, Chart, ChartAttempt, ChartAudit, ChartResult, ChartWork, Department, User } = require('../models');
const {
  ANSWER_KEY_GROUPS,
  AUDIT_LIMITS,
  AUDIT_ITEM_STATES,
  AUDIT_PRIORITY_BELOW,
  AUDIT_QUEUE_TABS,
  AUDIT_RULES,
  AUDIT_STATUS,
  AUDIT_STATUS_LIST,
  AUDIT_VERDICT_OPTIONS,
  AUDIT_VERDICTS,
  FINDING_TYPES,
  APPEAL_DECISIONS,
  APPEAL_RULES,
  APPEAL_STATUS,
  APPEAL_STATUS_LIST,
  APPEAL_TEXT,
  AUDIT_FINALIZE,
  AUDIT_REDONE,
  AUDIT_REPORT,
  STUDENT_AUDIT_ACTIONS,
} = require('../config/auditors');
const { ALL_DEPARTMENTS_CHOICE } = require('../config/departments');
const { ALL_DISEASES, NO_DISEASE } = require('../config/diseases');
const { countedChoices, diseaseKeyOf, diseaseNameOf, diseaseNames, diseaseTest } = require('./disease.service');
const email = require('../email'); // used as email.x so tests can swap the sender
const auditReport = require('./auditReport.service');
const { historyOf } = require('./studentAudit.service');
const { ROLES } = require('../config/roles');
const { USER_STATUS } = require('../config/userStatus');
const { WORK_LIMITS, WORK_TYPES } = require('../config/workQueue');
const { encounterProfile } = require('../config/encounter');
const { DEMOGRAPHICS } = require('../config/demographics');
const { withMediaUrls } = require('../utils/chartMedia');
const { buildAuditItems, unreviewedItems } = require('../utils/auditItems');
const { toClientWork } = require('./chartWork.service');
const certificateService = require('./certificate.service');
const { idsByMrn, mrnsOf } = require('./chartMrn.service');
const ApiError = require('../utils/ApiError');
const httpStatus = require('../utils/httpStatus');

// ---------- Coding audit (auditor role) ----------
// An auditor sees only the students an admin assigned to them, and only in the assigned departments.
// A submitted chart (ChartResult) is "pending" until the auditor completes an audit of that exact
// submission; completing it sets the student's official score (ChartResult.accuracy) to the audited one.

const notFound = (what = 'Chart') => new ApiError(httpStatus.NOT_FOUND, `${what} not found in your audit assignments`);
const fieldError = (field, message) => new ApiError(httpStatus.BAD_REQUEST, message, [{ field, message }]);
// null = not scored (yet): left out of the average.
const average = (all) => {
  const list = all.filter((n) => n != null);
  return list.length ? Math.round(list.reduce((a, b) => a + b, 0) / list.length) : null;
};
const pairKey = (student, chart) => `${student}|${chart}`;

// The automatic score of a result (after an audit, `accuracy` holds the audited score). null = none: the
// chart has no answer key and no AI analysis scored it. A stored null must not fall back to the audited score.
const autoOf = (r) => (r.autoAccuracy !== undefined ? r.autoAccuracy : r.accuracy) ?? null;
const isPriority = (auto) => auto != null && auto < AUDIT_PRIORITY_BELOW;

// This auditor's assignments with live students only: [{ student, dept }].
const myAssignments = async (auditor) => {
  const rows = await AuditAssignment.find({ auditor: auditor._id }).select('student dept').lean();
  if (!rows.length) return [];
  const live = new Set((await User.find({ _id: { $in: rows.map((r) => r.student) }, role: ROLES.STUDENT, deletedAt: null }).distinct('_id')).map(String));
  return rows.filter((r) => live.has(String(r.student)));
};

const assertAssigned = async (auditor, studentId, dept) => {
  const ok = await AuditAssignment.exists({ auditor: auditor._id, student: studentId, dept });
  if (!ok) throw notFound();
};

// Every submitted chart in this auditor's assignments, with its audit status.
const buildRows = async (auditor) => {
  const assignments = await myAssignments(auditor);
  if (!assignments.length) return { assignments, rows: [] };
  const byDept = new Map();
  assignments.forEach((a) => byDept.set(a.dept, [...(byDept.get(a.dept) || []), a.student]));
  const results = await ChartResult.find({ $or: [...byDept].map(([dept, students]) => ({ dept, student: { $in: students } })) })
    .select('student chart dept accuracy autoAccuracy at audit auditRequestedAt auditPausedAt round attempt')
    .lean()
    // Only submissions the student sent with "Submit to Audit" (null = not sent; no field = from before that step).
    .then((rows) => rows.filter((r) => r.auditRequestedAt !== null));
  const audits = await ChartAudit.find({ student: { $in: [...new Set(results.map((r) => String(r.student)))] } })
    .select('student chart status resultAt verdict finalAccuracy completedAt updatedAt appeal.status finalizedAt reportSentAt rounds.round')
    .lean();
  const auditOf = new Map(audits.map((a) => [pairKey(a.student, a.chart), a]));

  const rows = results.map((r) => {
    const a = auditOf.get(pairKey(r.student, r.chart));
    const current = a && a.resultAt === r.at ? a : null; // an audit of an older submission doesn't count
    const auto = autoOf(r);
    return {
      student: String(r.student),
      chart: r.chart,
      dept: r.dept,
      at: r.at,
      autoAccuracy: auto,
      accuracy: r.accuracy,
      priority: isPriority(auto),
      status: current ? current.status : AUDIT_STATUS.PENDING,
      verdict: current && current.status === AUDIT_STATUS.COMPLETED ? current.verdict : null,
      finalAccuracy: current && current.status === AUDIT_STATUS.COMPLETED ? current.finalAccuracy : null,
      completedAt: current ? current.completedAt : null,
      reaudit: Boolean(a && !current), // submitted again after an earlier audit
      appeal: current && current.appeal ? current.appeal.status : null,
      paused: Boolean(r.auditPausedAt), // the student took it back to correct it ("Correct my coding")
      finalized: Boolean(current && current.finalizedAt), // "Verify & complete"
      reportSentAt: (current && current.reportSentAt) || null, // queue "Report": last emailed
      round: r.round || 1,
      attempt: r.attempt || 1, // 2, 3 … = the student pressed Redo before (Redo tag)
    };
  });
  return { assignments, rows };
};

// Earlier attempts with an audit that the student redid (ChartAttempt, kept by Redo). Listed in the queue
// where they were (Audited / Completed), in All and in Redone, tagged and opened read only; never counted
// in the dashboard or student totals.
const redoneRows = async (assignments) => {
  if (!assignments.length) return [];
  const byDept = new Map();
  assignments.forEach((a) => byDept.set(a.dept, [...(byDept.get(a.dept) || []), a.student]));
  const attempts = await ChartAttempt.find({ $or: [...byDept].map(([dept, students]) => ({ dept, student: { $in: students } })), audit: { $ne: null } })
    .select('student chart dept attempt endedAt result.at result.accuracy result.autoAccuracy result.round audit.status audit.verdict audit.finalAccuracy audit.completedAt audit.finalizedAt')
    .lean();
  return attempts.map((t) => {
    const r = t.result || {};
    const a = t.audit || {};
    const done = a.status === AUDIT_STATUS.COMPLETED;
    return {
      student: String(t.student),
      chart: t.chart,
      dept: t.dept,
      at: r.at,
      autoAccuracy: autoOf(r),
      accuracy: r.accuracy,
      priority: false,
      status: a.status || AUDIT_STATUS.PENDING,
      verdict: done ? a.verdict : null,
      finalAccuracy: done ? a.finalAccuracy : null,
      completedAt: a.completedAt || null,
      reaudit: false,
      appeal: null,
      paused: false,
      finalized: Boolean(a.finalizedAt),
      round: r.round || 1,
      redone: true,
      attempt: t.attempt,
      endedAt: t.endedAt,
    };
  });
};

const studentsById = async (ids) => {
  const users = await User.find({ _id: { $in: ids } }).select('name email studentId status').lean();
  return new Map(
    users.map((s) => [
      String(s._id),
      { uid: String(s._id), id: s.studentId || String(s._id), name: s.name || s.email, email: s.email, accountStatus: s.status === USER_STATUS.DISABLED ? 'disabled' : 'active' },
    ])
  );
};
const deptNames = async () => new Map((await Department.find().select('name order').lean()).map((d) => [d._id, d]));

// Queue tab membership. A chart the student is correcting is not "To audit" (it waits for the
// student); "completed" = audited, waiting on the student; "finalized" = verified & completed.
const inQueueTab = (tab) => (r) => {
  if (tab === 'all') return true;
  if (tab === 'redone') return Boolean(r.redone) || r.attempt > 1; // old attempts + the new one; both also stay in their own tab
  if (tab === 'appeals') return r.appeal === APPEAL_STATUS.OPEN;
  if (tab === 'finalized') return r.finalized;
  if (tab === AUDIT_STATUS.PENDING) return r.status === tab && !r.paused;
  if (tab === AUDIT_STATUS.COMPLETED) return r.status === tab && !r.finalized;
  return r.status === tab;
};

const countBy = (rows) => ({
  submitted: rows.length,
  pending: rows.filter(inQueueTab(AUDIT_STATUS.PENDING)).length,
  draft: rows.filter((r) => r.status === AUDIT_STATUS.DRAFT).length,
  completed: rows.filter((r) => r.status === AUDIT_STATUS.COMPLETED).length,
  priority: rows.filter((r) => r.priority && r.status !== AUDIT_STATUS.COMPLETED && !r.paused).length,
  appeals: rows.filter((r) => r.appeal === APPEAL_STATUS.OPEN).length,
  finalized: rows.filter((r) => r.finalized).length,
  paused: rows.filter((r) => r.paused).length,
});

// Dashboard tiles.
const getSummary = async (auditor) => {
  const { assignments, rows } = await buildRows(auditor);
  const done = rows.filter((r) => r.status === AUDIT_STATUS.COMPLETED);
  const compared = done.filter((r) => r.autoAccuracy != null); // had an automatic score to agree with
  return {
    students: new Set(assignments.map((a) => String(a.student))).size,
    departments: new Set(assignments.map((a) => a.dept)).size,
    ...countBy(rows),
    agreementRate: compared.length ? Math.round((compared.filter((r) => r.verdict === AUDIT_VERDICTS.AGREE).length / compared.length) * 100) : null,
    avgAuto: average(done.map((r) => r.autoAccuracy)),
    avgFinal: average(done.map((r) => r.finalAccuracy)),
    priorityBelow: AUDIT_PRIORITY_BELOW,
  };
};

// My Students: every assigned student with their departments and audit counts.
const getStudents = async (auditor, { search, dept, page = 1, limit = 10 } = {}) => {
  const { assignments, rows } = await buildRows(auditor);
  const [students, depts] = await Promise.all([studentsById(assignments.map((a) => a.student)), deptNames()]);
  const byStudent = new Map();
  assignments.forEach((a) => {
    const k = String(a.student);
    if (!byStudent.has(k)) byStudent.set(k, []);
    byStudent.get(k).push(a.dept);
  });
  let all = [...byStudent].map(([uid, keys]) => {
    const mine = rows.filter((r) => r.student === uid);
    return {
      ...students.get(uid),
      departments: keys
        .map((k) => ({ key: k, name: (depts.get(k) || {}).name || k, order: (depts.get(k) || {}).order ?? 999, ...countBy(mine.filter((r) => r.dept === k)) }))
        .sort((x, y) => x.order - y.order)
        .map(({ order, ...d }) => d),
      totals: { ...countBy(mine), avg: average(mine.map((r) => r.accuracy)) },
    };
  });
  all = all.filter((s) => s.uid).sort((x, y) => y.totals.pending - x.totals.pending || x.name.localeCompare(y.name));
  if (dept) all = all.filter((s) => s.departments.some((d) => d.key === dept));
  const term = (search || '').toLowerCase();
  const matched = term ? all.filter((s) => `${s.name} ${s.id} ${s.email}`.toLowerCase().includes(term)) : all;
  return {
    results: matched.slice((page - 1) * limit, page * limit),
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(matched.length / limit)),
    totalResults: matched.length,
    departments: [ALL_DEPARTMENTS_CHOICE, ...[...new Set(assignments.map((a) => a.dept))].map((k) => ({ key: k, name: (depts.get(k) || {}).name || k }))],
  };
};

// Diseases of these rows' charts: nameOf(chartId), test(key) → (row) => boolean, choices() for the filters.
const rowDiseases = async (rows) => {
  const charts = await Chart.find({ _id: { $in: [...new Set(rows.map((r) => r.chart))] } }).select('disease').lean();
  const names = await diseaseNames(charts.map((c) => c.disease));
  const keyOf = new Map(charts.map((c) => [c._id, diseaseKeyOf(c)]));
  const of = (id) => keyOf.get(id) || NO_DISEASE;
  const counts = new Map();
  rows.forEach((r) => counts.set(of(r.chart), (counts.get(of(r.chart)) || 0) + 1));
  return {
    nameOf: (id) => names.get(of(id)) || '',
    test: async (key) => {
      const inside = await diseaseTest(key);
      return (r) => inside({ disease: of(r.chart) === NO_DISEASE ? null : of(r.chart) });
    },
    choices: () => countedChoices([...counts]),
  };
};

// Audit queue: submitted charts, filtered by tab / student / department / disease / priority / search.
// "To audit" lists priority (low score) charts first, then oldest first; "Audited" newest first.
const getQueue = async (auditor, { status = 'pending', student, dept, disease = ALL_DISEASES, priority, search, page = 1, limit = 10 } = {}) => {
  const { assignments, rows } = await buildRows(auditor);
  const [students, depts, redone] = await Promise.all([studentsById(assignments.map((a) => a.student)), deptNames(), redoneRows(assignments)]);
  let scoped = [...rows, ...redone];
  if (student) scoped = scoped.filter((r) => r.student === String(student));
  if (dept) scoped = scoped.filter((r) => r.dept === dept);
  const diseases = await rowDiseases(scoped);
  if (disease !== ALL_DISEASES) scoped = scoped.filter(await diseases.test(disease));
  if (priority) scoped = scoped.filter((r) => r.priority);
  const term = (search || '').toLowerCase();
  if (term) {
    const byMrn = await idsByMrn(term, { _id: { $in: [...new Set(scoped.map((r) => r.chart))] } });
    scoped = scoped.filter((r) => byMrn.has(r.chart) || `${r.chart} ${(students.get(r.student) || {}).name || ''} ${(students.get(r.student) || {}).id || ''}`.toLowerCase().includes(term));
  }

  const inTab = scoped.filter(inQueueTab(status));
  const sorted = [...inTab].sort((x, y) =>
    status === 'redone'
      ? new Date(y.endedAt || 0) - new Date(x.endedAt || 0)
      : status === AUDIT_STATUS.COMPLETED
      ? new Date(y.completedAt || 0) - new Date(x.completedAt || 0)
      : Number(y.priority) - Number(x.priority) || x.at - y.at
  );
  const pageRows = sorted.slice((page - 1) * limit, page * limit);
  const pageIds = pageRows.map((r) => r.chart);
  const [charts, mrns] = await Promise.all([Chart.find({ _id: { $in: pageIds } }).select('title workType difficulty patient.name').lean(), mrnsOf(pageIds)]);
  const chartOf = new Map(charts.map((c) => [c._id, c]));

  return {
    results: pageRows.map((r) => {
      const c = chartOf.get(r.chart) || {};
      return {
        ...r,
        student: students.get(r.student) || { uid: r.student, name: 'Student' },
        deptName: (depts.get(r.dept) || {}).name || r.dept,
        diseaseName: diseases.nameOf(r.chart),
        title: c.title || '',
        mrn: mrns.get(r.chart) || '',
        workType: c.workType || WORK_TYPES.CODE,
        difficulty: c.difficulty || '',
        patient: (c.patient && c.patient.name) || '',
      };
    }),
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(sorted.length / limit)),
    totalResults: sorted.length,
    filters: AUDIT_QUEUE_TABS.map((t) => ({ ...t, count: scoped.filter(inQueueTab(t.key)).length })),
    departments: [ALL_DEPARTMENTS_CHOICE, ...[...new Set(assignments.map((a) => a.dept))].map((k) => ({ key: k, name: (depts.get(k) || {}).name || k }))],
    // Diseases belong to one department, so they are offered once one is chosen (or the auditor has only one).
    diseases: dept || new Set(assignments.map((a) => a.dept)).size === 1 ? await diseases.choices() : [],
    priorityBelow: AUDIT_PRIORITY_BELOW,
  };
};

// The chart, its submission and the student's work, with the worksheet built from them. Submissions
// made before the workspace sheet was kept with them fall back to the student's last saved draft.
// `attempt` (a ChartAttempt): an earlier attempt the student redid; its own sheet only (the work is the new attempt's).
const loadSubmission = async (studentId, chart, attempt) => {
  const [result, work, department] = await Promise.all([
    attempt ? attempt.result : ChartResult.findOne({ student: studentId, chart: chart._id }).select('-_id -student').lean(),
    attempt ? null : ChartWork.findOne({ student: studentId, chart: chart._id }).lean(),
    Department.findById(chart.dept).select('name elements').lean(),
  ]);
  if (!result) throw new ApiError(httpStatus.NOT_FOUND, 'This chart has not been submitted yet');
  const profile = encounterProfile(chart, (department && department.elements) || []);
  const sub = result.submission || (work && work.draft) || {};
  const sheet = (result.submission && result.submission.draft) || (work && work.draft) || {};
  const sections = buildAuditItems({ chart: { ...chart, workType: chart.workType || WORK_TYPES.CODE }, profile, sub, sheet });
  return { result, work, department, profile, sections };
};

// One submitted chart to audit: the full chart (with the answer key) shaped like the student's
// workspace chart, the worksheet of everything the student did, the grading checklist, their saved
// work (queries, comments, time, activity) and this auditor's audit so far.
// `attempt`: an earlier attempt the student redid, read only (its saved result and audit).
const getAudit = async (auditor, studentId, chartId, { attempt: attemptNo } = {}) => {
  const chart = await Chart.findById(chartId).select('-createdAt -updatedAt -__v').lean();
  if (!chart) throw notFound();
  await assertAssigned(auditor, studentId, chart.dept);
  const attempt = attemptNo ? await ChartAttempt.findOne({ student: studentId, chart: chartId, attempt: attemptNo }).lean() : null;
  if (attemptNo && (!attempt || !attempt.result)) throw notFound('Attempt');
  const [{ result, work, department, profile, sections }, audit, student] = await Promise.all([
    loadSubmission(studentId, chart, attempt),
    attempt ? attempt.audit || null : ChartAudit.findOne({ student: studentId, chart: chartId }).lean(),
    studentsById([studentId]),
  ]);
  const elements = (department && department.elements) || [];
  const { _id, ...rest } = chart;
  const current = audit && audit.resultAt === result.at ? audit : null;
  const client = toClientWork(work);

  return {
    student: student.get(String(studentId)),
    chart: {
      id: _id,
      ...rest,
      workType: chart.workType || WORK_TYPES.CODE,
      deptName: chart.deptName || (department && department.name) || chart.dept,
      diseaseName: await diseaseNameOf(chart),
      elements,
      encounterType: profile.encounterType,
      billingType: profile.billingType,
      encounterTypeSet: profile.explicit,
      isInpatient: profile.facilityIP,
      clinical: withMediaUrls(chart.clinical), // Media items carry their scan / photo URL
      demographics: DEMOGRAPHICS,
    },
    result: { ...result, autoAccuracy: autoOf(result), priority: isPriority(autoOf(result)) },
    sections,
    work: work
      ? {
          draft: client.draft,
          timeSpent: client.timeSpent,
          submittedAt: client.submittedAt,
          queries: client.queries,
          defer: client.defer,
          transfer: client.transfer,
          comments: (work.activity || []).filter((a) => a.kind === 'comment').map((a) => ({ at: a.at, text: a.text })),
          activity: (work.activity || []).map((a) => ({ at: a.at, kind: a.kind, text: a.text })),
        }
      : null,
    audit: current
      ? { status: current.status, verdict: current.verdict || null, finalAccuracy: current.finalAccuracy ?? null, findings: current.findings || [], reviewed: current.reviewed || [], feedback: current.feedback || '', completedAt: current.completedAt, updatedAt: current.updatedAt, appeal: current.appeal || null, appeals: current.appeals || [], finalizedAt: current.finalizedAt || null, reportSentAt: current.reportSentAt || null }
      : { status: AUDIT_STATUS.PENDING, verdict: null, finalAccuracy: null, findings: [], reviewed: [], feedback: '', completedAt: null, reaudit: Boolean(audit) },
    findingTypes: FINDING_TYPES,
    paused: !attempt && Boolean(result.auditPausedAt), // the student took it back to correct it
    round: result.round || 1,
    redone: attempt ? { attempt: attempt.attempt, endedAt: attempt.endedAt } : null, // read only: no save / appeal / finalize
    history: await historyOf(studentId, chartId), // earlier rounds and attempts (never deleted)
  };
};

const pushActivity = (text) => ({ $push: { activity: { $each: [{ at: new Date(), kind: 'audit', text: String(text).slice(0, 300) }], $slice: -WORK_LIMITS.activity } } });

// Save the audit (draft) or complete it. `resultAt` is the submission the auditor reviewed: if the
// student submitted again meanwhile, the save is refused so the auditor reloads the new submission.
// Completing sets the official score: agree = the automatic score, adjusted = finalAccuracy.
// Completing also needs every worksheet row marked Agree (`reviewed`) or carrying a finding (`item`).
const saveAudit = async (auditor, studentId, chartId, { resultAt, verdict, finalAccuracy, findings = [], reviewed = [], feedback = '', complete = false }) => {
  const chart = await Chart.findById(chartId).select('dept deptName answerKey keyMeta workType encounterType billingType').lean();
  if (!chart) throw notFound();
  await assertAssigned(auditor, studentId, chart.dept);
  const result = await ChartResult.findOne({ student: studentId, chart: chartId }).select('accuracy autoAccuracy at auditPausedAt').lean();
  if (!result) throw new ApiError(httpStatus.NOT_FOUND, 'This chart has not been submitted yet');
  if (result.at !== resultAt) throw new ApiError(httpStatus.CONFLICT, 'The student submitted this chart again. Reload to audit the new submission.');
  if (result.auditPausedAt) throw new ApiError(httpStatus.CONFLICT, AUDIT_FINALIZE.paused);

  const auto = autoOf(result);
  const existing = await ChartAudit.findOne({ student: studentId, chart: chartId }).select('status resultAt appeal appeals finalizedAt').lean();
  const sameSubmission = existing && existing.resultAt === result.at;
  if (sameSubmission && existing.finalizedAt) throw new ApiError(httpStatus.CONFLICT, AUDIT_FINALIZE.already);
  const wasCompleted = sameSubmission && existing.status === AUDIT_STATUS.COMPLETED;
  if (wasCompleted && !complete) throw new ApiError(httpStatus.CONFLICT, 'This audit is already completed. Use "Update audit" to change it.');
  // Appeal items point at findings by index: answer the appeal before the findings can change.
  const appeal = sameSubmission ? existing.appeal || null : null;
  const appeals = sameSubmission ? existing.appeals || [] : [];
  if (appeal && appeal.status === APPEAL_STATUS.OPEN) throw new ApiError(httpStatus.CONFLICT, APPEAL_TEXT.answerFirst);

  if (complete) {
    if (!verdict) throw fieldError('verdict', 'Choose whether you agree with the automatic score or adjust it');
    if (verdict === AUDIT_VERDICTS.AGREE && auto == null) throw fieldError('verdict', 'This chart has no automatic score to agree with: enter the audited score');
    if (verdict === AUDIT_VERDICTS.ADJUSTED) {
      if (finalAccuracy == null) throw fieldError('finalAccuracy', 'Enter the audited score');
      if (auto != null && !feedback.trim()) throw fieldError('feedback', 'Explain the score adjustment in the feedback to the student');
    }
    if (AUDIT_RULES.reviewAll) {
      const { sections } = await loadSubmission(studentId, chart);
      const left = unreviewedItems(sections, reviewed, findings);
      if (left.length) throw fieldError('reviewed', AUDIT_RULES.reviewAllMessage.replace('{n}', left.length));
    }
  }
  const final = verdict === AUDIT_VERDICTS.AGREE ? auto : finalAccuracy;
  const set = {
    dept: chart.dept,
    auditor: auditor._id,
    resultAt: result.at,
    autoAccuracy: auto,
    verdict: verdict || undefined,
    finalAccuracy: final ?? undefined,
    findings,
    reviewed,
    feedback,
    status: complete ? AUDIT_STATUS.COMPLETED : AUDIT_STATUS.DRAFT,
    completedAt: complete ? new Date() : null,
    appeals,
    finalizedAt: null,
  };
  // An appeal belongs to its submission: auditing a new submission starts without one.
  const update = appeal ? { $set: set } : { $set: set, $unset: { appeal: 1 } };
  const audit = await ChartAudit.findOneAndUpdate({ student: studentId, chart: chartId }, update, { upsert: true, returnDocument: 'after', lean: true });

  if (complete) {
    // What the student sees (with readable finding labels).
    const labelOf = new Map(FINDING_TYPES.map((t) => [t.key, t.label]));
    const summary = {
      verdict,
      finalAccuracy: final,
      autoAccuracy: auto,
      findings: findings.map((f) => ({ ...f, label: labelOf.get(f.type) || f.type })),
      feedback,
      auditorName: auditor.name || auditor.email,
      at: Date.now(),
      ...(appeal ? { appeal } : {}),
      appeals,
    };
    // Matched on `at`, so a submission that arrived after the check above is never overwritten.
    await ChartResult.updateOne({ student: studentId, chart: chartId, at: result.at }, { $set: { accuracy: final, autoAccuracy: auto, audit: summary } });
    await ChartWork.updateOne(
      { student: studentId, chart: chartId },
      pushActivity(auto == null ? `Audited — score set to ${final}%` : verdict === AUDIT_VERDICTS.AGREE ? `Audited — agreed with ${auto}%` : `Audited — score adjusted ${auto}% → ${final}%`)
    );
    // The submission was not scored before (no answer key): it counts towards the certificate from now on.
    if (auto == null) {
      const student = await User.findById(studentId).select('name studentId').lean();
      if (student) await certificateService.issueIfEarned(student, chart.dept, chart.deptName);
    }
  }
  return { audit, wasCompleted, autoAccuracy: auto, finalAccuracy: final ?? null };
};

// The auditor answers the student's appeal: accept (finding withdrawn) or uphold each appealed
// finding, a reply where the decision needs one, and optionally a new score (default: unchanged).
const answerAppeal = async (auditor, studentId, chartId, { decisions, finalAccuracy }) => {
  const chart = await Chart.findById(chartId).select('dept').lean();
  if (!chart) throw notFound();
  await assertAssigned(auditor, studentId, chart.dept);
  const [result, audit] = await Promise.all([
    ChartResult.findOne({ student: studentId, chart: chartId }).select('at').lean(),
    ChartAudit.findOne({ student: studentId, chart: chartId }).select('resultAt verdict autoAccuracy finalAccuracy appeal').lean(),
  ]);
  if (!result || !audit || audit.resultAt !== result.at || !audit.appeal || audit.appeal.status !== APPEAL_STATUS.OPEN)
    throw new ApiError(httpStatus.CONFLICT, 'There is no open appeal on this chart. Reload the page.');

  const byFinding = new Map(decisions.map((d) => [d.finding, d]));
  const ruleOf = new Map(APPEAL_DECISIONS.map((d) => [d.key, d]));
  const items = audit.appeal.items.map((it) => {
    const d = byFinding.get(it.finding);
    if (!d) throw fieldError('decisions', 'Accept or uphold every appealed finding');
    if (ruleOf.get(d.decision).replyRequired && !d.reply) throw fieldError('decisions', APPEAL_TEXT.replyRequired);
    return { ...it, decision: d.decision, reply: d.reply || '' };
  });
  const before = audit.finalAccuracy;
  const after = finalAccuracy ?? before;
  const verdict = after === before ? audit.verdict : after === audit.autoAccuracy ? AUDIT_VERDICTS.AGREE : AUDIT_VERDICTS.ADJUSTED;
  const appeal = { ...audit.appeal, items, status: APPEAL_STATUS.ANSWERED, answeredAt: new Date(), accuracyBefore: before, accuracyAfter: after };

  // Only while still open: of two answers at once (double click, two tabs), one writes.
  const { modifiedCount } = await ChartAudit.updateOne({ _id: audit._id, resultAt: result.at, 'appeal.status': APPEAL_STATUS.OPEN }, { $set: { appeal, finalAccuracy: after, verdict } });
  if (!modifiedCount) throw new ApiError(httpStatus.CONFLICT, 'This appeal was just answered. Reload the page.');
  await ChartResult.updateOne(
    { student: studentId, chart: chartId, at: result.at },
    { $set: { accuracy: after, 'audit.appeal': appeal, 'audit.finalAccuracy': after, 'audit.verdict': verdict } }
  );
  const accepted = items.filter((i) => i.decision === 'accepted').length;
  await ChartWork.updateOne(
    { student: studentId, chart: chartId },
    pushActivity(`Appeal answered — ${accepted} of ${items.length} accepted${after !== before ? `, score ${before}% → ${after}%` : ''}`)
  );
  return { appeal, accepted, before, after };
};

// "Verify & complete": closes the chart once the audit is complete and no appeal waits. The student
// then sees "Completed" and can only Redo (a new attempt). Idempotent refusal: 409 when already done.
const finalizeAudit = async (auditor, studentId, chartId) => {
  const chart = await Chart.findById(chartId).select('dept').lean();
  if (!chart) throw notFound();
  await assertAssigned(auditor, studentId, chart.dept);
  const [result, audit] = await Promise.all([
    ChartResult.findOne({ student: studentId, chart: chartId }).select('at auditPausedAt').lean(),
    ChartAudit.findOne({ student: studentId, chart: chartId }).select('resultAt status appeal finalizedAt finalAccuracy').lean(),
  ]);
  if (!result || !audit || audit.resultAt !== result.at || audit.status !== AUDIT_STATUS.COMPLETED) throw new ApiError(httpStatus.CONFLICT, AUDIT_FINALIZE.notReady);
  if (audit.finalizedAt) throw new ApiError(httpStatus.CONFLICT, AUDIT_FINALIZE.already);
  // Allowed while the student is correcting (else a student who stops would block the chart forever): completing ends the correction.
  if (audit.appeal && audit.appeal.status === APPEAL_STATUS.OPEN) throw new ApiError(httpStatus.CONFLICT, AUDIT_FINALIZE.appealOpen);

  const finalizedAt = new Date();
  const { modifiedCount } = await ChartAudit.updateOne(
    { _id: audit._id, resultAt: result.at, finalizedAt: null, 'appeal.status': { $ne: APPEAL_STATUS.OPEN } },
    { $set: { finalizedAt } }
  );
  if (!modifiedCount) throw new ApiError(httpStatus.CONFLICT, 'This chart changed meanwhile. Reload the page.');
  await ChartResult.updateOne({ student: studentId, chart: chartId, at: result.at }, { $set: { 'audit.finalizedAt': finalizedAt, auditPausedAt: null } });
  await ChartWork.updateOne({ student: studentId, chart: chartId }, pushActivity(`Verified & completed by the auditor — ${audit.finalAccuracy}%`));
  return { finalizedAt, finalAccuracy: audit.finalAccuracy };
};

// ---------- Audit report (queue "Report", verified & completed charts only) ----------
// Preview = the exact email the student gets (email/audit.js buildReportEmail, wording config/emails.js).
const loadReport = async (auditor, studentId, chartId) => {
  const chart = await Chart.findById(chartId).select('dept').lean();
  if (!chart) throw notFound();
  await assertAssigned(auditor, studentId, chart.dept);
  return auditReport.loadReport(studentId, chartId, auditor.name);
};

/** GET /audits/:s/:c/report — preview: { to, subject, html, sentAt, sends, canSend, reason } */
const getReport = async (auditor, studentId, chartId) => {
  const { audit, student, mail, doc, labels } = await loadReport(auditor, studentId, chartId);
  const reason = !email.emailEnabled() ? AUDIT_REPORT.emailOff : !(student && student.email) ? AUDIT_REPORT.noEmail : '';
  return { to: (student && student.email) || '', subject: mail.subject, html: mail.html, doc, labels, sentAt: audit.reportSentAt || null, sends: audit.reportSends || 0, canSend: !reason, reason };
};

/** POST /audits/:s/:c/report — emails the report to the student now (resend allowed after a short cooldown). */
const sendReport = async (auditor, studentId, chartId) => {
  const { audit, student, mail } = await loadReport(auditor, studentId, chartId);
  if (!email.emailEnabled()) throw new ApiError(httpStatus.SERVICE_UNAVAILABLE, AUDIT_REPORT.emailOff);
  if (!student || !student.email) throw new ApiError(httpStatus.BAD_REQUEST, AUDIT_REPORT.noEmail);
  if (audit.reportSentAt && Date.now() - new Date(audit.reportSentAt).getTime() < AUDIT_REPORT.cooldownSeconds * 1000) {
    throw new ApiError(httpStatus.CONFLICT, AUDIT_REPORT.cooldown);
  }
  const out = await email.sendEmail({ to: student.email, ...mail });
  if (!out || !out.sent) throw new ApiError(httpStatus.BAD_GATEWAY || 502, AUDIT_REPORT.failed);
  const sentAt = new Date();
  await ChartAudit.updateOne({ _id: audit._id }, { $set: { reportSentAt: sentAt }, $inc: { reportSends: 1 } });
  await ChartWork.updateOne({ student: studentId, chart: chartId }, pushActivity('Audit report emailed by the auditor'));
  return { sentAt, sends: (audit.reportSends || 0) + 1, to: student.email };
};

// Everything the auditor pages show that is not data: labels, options, thresholds and limits.
const getMeta = () => ({
  appeal: { decisions: APPEAL_DECISIONS, statuses: APPEAL_STATUS_LIST, rules: APPEAL_RULES, text: APPEAL_TEXT },
  finalize: AUDIT_FINALIZE,
  report: AUDIT_REPORT,
  redone: AUDIT_REDONE,
  history: STUDENT_AUDIT_ACTIONS.history,
  statuses: AUDIT_STATUS_LIST,
  queueTabs: AUDIT_QUEUE_TABS,
  verdicts: AUDIT_VERDICT_OPTIONS,
  findingTypes: FINDING_TYPES,
  keyGroups: ANSWER_KEY_GROUPS,
  itemStates: AUDIT_ITEM_STATES,
  rules: AUDIT_RULES,
  priorityBelow: AUDIT_PRIORITY_BELOW,
  limits: { pageSize: AUDIT_LIMITS.defaultLimit, dashboardPageSize: AUDIT_LIMITS.dashboardLimit, findings: AUDIT_LIMITS.findings, findingComment: AUDIT_LIMITS.findingComment, feedback: AUDIT_LIMITS.feedback, code: AUDIT_LIMITS.code },
});

module.exports = { getMeta, getSummary, getStudents, getQueue, getAudit, saveAudit, answerAppeal, finalizeAudit, getReport, sendReport };
