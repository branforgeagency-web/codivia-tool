const { Allocation, Certificate, Chart, ChartAudit, ChartResult, ChartWork, Department } = require('../models');
const { OPEN_DEPARTMENT } = require('../config/departments');
const { CERT_THRESHOLD, CODING_CERTIFICATE } = require('../config/certificates');
const { AUDIT_REPORT, STUDENT_AUDIT_ACTIONS } = require('../config/auditors');
const { LOCKED_TAB, QUEUE_TABS, WORK_STATUS, WORK_TYPES, WORK_TYPE_LIST } = require('../config/workQueue');
const chartWorkService = require('./chartWork.service');
const studentAuditService = require('./studentAudit.service');
const { studentAuditState, studentAuditActions } = studentAuditService;
const { toStudentResult } = require('../utils/studentResult');
const { countedChoices, diseaseKeyOf, diseaseNames, diseaseTest } = require('./disease.service');
const { ALL_DISEASES, GENERAL, NO_DISEASE } = require('../config/diseases');
const { countLevels } = require('./allocation.service');
const { buildAccess } = require('./studentAccess.service');
const { syncGrants, grantsOf, deptsOf, balanceOf } = require('./purchaseGrant.service');
const { markOpened } = require('./chartPick.service');
const { UNLOCK_TEXT } = require('../config/chartPicks');
const { ALL_LEVELS } = require('../config/allocations');
const ApiError = require('../utils/ApiError');
const httpStatus = require('../utils/httpStatus');
const { escapeRegex } = require('../utils/codeText');
const { chartHeader, HEADER_FIELDS } = require('../utils/chartHeader');
const { encounterProfile, isInpatientElements } = require('../config/encounter');
const { CODING_SETTINGS, CODING_SETTING_LIST, SETTING_INFO, QUEUE_SORTS, settingOf } = require('../config/codingSettings');
const { DEMOGRAPHICS } = require('../config/demographics');
const { CODING_STEP_RULES } = require('../config/codingSteps');
const { DRAFT_SYNC } = require('../config/drafts');
const { withMediaUrls } = require('../utils/chartMedia');
const { groupChart, chartInput } = require('../utils/msdrgGrouper');
const { mceEdits } = require('../utils/mce');
const { QUERY_TEMPLATES, QUERY_STATES } = require('../config/queries');
const { MSDRG_TEXT } = require('../config/msdrg');

// ---------- Student "My Charts" ----------
// Only the signed-in student's own allocated departments and charts. Never returns answer keys.

// null = submitted but not scored yet: left out of the average.
const average = (all) => {
  const list = all.filter((n) => n != null);
  return list.length ? Math.round(list.reduce((a, b) => a + b, 0) / list.length) : 0;
};
const notAllocated = () => new ApiError(httpStatus.NOT_FOUND, 'This department is not allocated to you');

// locked = nothing open here, only charts of ended packs.
const statusOf = (assigned, worked, locked = 0) => (!assigned && locked ? 'locked' : assigned > 0 && worked >= assigned ? 'complete' : worked ? 'active' : 'new');

const MY_CHART_FILTERS = [
  { key: 'all', label: 'All departments' },
  { key: 'active', label: 'In progress' },
  { key: 'new', label: 'Not started' },
  { key: 'complete', label: 'Completed' },
  { key: 'locked', label: 'With locked charts' }, // only shown when there are any
];
const inFilter = (d, key) => key === 'all' || (key === 'locked' ? d.locked > 0 : d.status === key);

// The student's scores in these departments, each with the chart's position (allocations are by position).
const scoresWithPosition = (studentId, depts) =>
  ChartResult.aggregate([
    { $match: { student: studentId, dept: { $in: depts } } },
    {
      $lookup: {
        from: Chart.collection.name,
        let: { chartId: '$chart' },
        pipeline: [{ $match: { $expr: { $eq: ['$_id', '$$chartId'] } } }, { $project: { position: 1 } }],
        as: 'chart',
      },
    },
    { $project: { _id: 0, chart: 1, dept: 1, accuracy: 1, position: { $arrayElemAt: ['$chart.position', 0] } } },
  ]);

// Every allocated or purchased, active department as a card with progress (open charts only) and the
// number of locked charts. Ordered like the admin list. Charts = admin allocation + open packs (studentAccess.service);
// a department whose packs have all ended stays, as "locked".
const buildCards = async (student) => {
  const [allocations, grants] = await Promise.all([
    Allocation.find({ student: student._id }).select('dept start end level disease').lean(),
    grantsOf(student._id),
  ]);
  const keys = [...new Set([...allocations.map((a) => a.dept), ...grants.flatMap(deptsOf)])];
  if (!keys.length) return [];

  const [departments, levels, scores] = await Promise.all([
    Department.find({ _id: { $in: keys }, ...OPEN_DEPARTMENT }).select('name icon group elements order').lean(),
    countLevels(keys),
    scoresWithPosition(student._id, keys),
  ]);
  const now = new Date();
  const built = await Promise.all(
    departments.map(async (d) => ({
      d,
      acc: await buildAccess({ dept: d._id, allocation: allocations.find((a) => a.dept === d._id), grants: grants.filter((g) => deptsOf(g).includes(d._id)), levels, now }),
    }))
  );

  const names = await diseaseNames(allocations.map((a) => a.disease).filter((key) => key && key !== ALL_DISEASES && key !== NO_DISEASE));
  return built
    .filter(({ acc }) => acc.charts.length || acc.locked.length || (acc.anyOpen && acc.packs.length))
    .map(({ d, acc }) => {
      const inRange = scores.filter((s) => s.dept === d._id && acc.has({ _id: s.chart }));
      const assigned = acc.charts.length;
      const worked = inRange.length;
      return {
        key: d._id,
        name: d.name,
        icon: d.icon,
        group: d.group,
        elements: d.elements,
        order: d.order,
        pool: acc.pool,
        range: acc.range, // null when the student has bought charts here (they have no range)
        level: acc.level,
        diseaseName: acc.disease === NO_DISEASE ? GENERAL.name : names.get(acc.disease) || '', // the range counts only this disease
        assigned,
        worked,
        remaining: Math.max(0, assigned - worked),
        avg: average(inRange.map((s) => s.accuracy)),
        percent: assigned ? Math.round((worked / assigned) * 100) : 0,
        locked: acc.locked.length, // charts of ended packs: not in assigned / worked / remaining
        status: statusOf(assigned, worked, acc.locked.length),
        packs: acc.packs, // bought packs: state, expiry, days left, charts available
      };
    })
    .sort((x, y) => x.order - y.order)
    .map(({ order, ...card }) => card);
};

// Overall progress for the stat tiles (Dashboard, My Charts, sidebar): every saved score, whatever
// the department or range, plus the certificates earned.
const overallStats = async (student) => {
  const [[scores], certificates] = await Promise.all([
    ChartResult.aggregate([{ $match: { student: student._id } }, { $group: { _id: null, n: { $sum: 1 }, avg: { $avg: '$accuracy' } } }]),
    Certificate.find({ student: student._id, ...CODING_CERTIFICATE }).select('dept').lean(),
  ]);
  return {
    totalWorked: scores ? scores.n : 0,
    overallAvg: scores ? Math.round(scores.avg) : 0,
    certificates: { threshold: CERT_THRESHOLD, earned: certificates.length, depts: certificates.map((c) => c.dept), anyCertified: certificates.length > 0 },
  };
};

// My Charts page and student Dashboard: department cards (search + status tabs + pages) and the
// stat tiles. Statistics and tab counts cover every allocated department.
//   statistics: { assigned, worked, remaining, departments,          <- inside the allocated ranges
//                 deptAccuracy: [{ key, name, worked, assigned, avg }],
//                 totalWorked, overallAvg, certificates: { threshold, earned, depts, anyCertified } }
const getMyDepartments = async (student, { search, status = 'all', page = 1, limit = 10 } = {}) => {
  await syncGrants(student); // new home-site purchases become packs here
  const [cards, overall, grants] = await Promise.all([buildCards(student), overallStats(student), grantsOf(student._id)]);
  const certified = new Set(overall.certificates.depts);
  const all = cards.map((d) => ({ ...d, certified: certified.has(d.key) }));
  const term = (search || '').toLowerCase();
  const searched = term ? all.filter((d) => `${d.name} ${d.key}`.toLowerCase().includes(term)) : all;
  const matched = status === 'all' ? searched : searched.filter((d) => inFilter(d, status));
  const sum = (field) => all.reduce((n, d) => n + d[field], 0);
  return {
    results: matched.slice((page - 1) * limit, page * limit),
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(matched.length / limit)),
    totalResults: matched.length,
    balance: balanceOf(grants), // bought + free charts still to choose (Choose Charts page)
    filters: MY_CHART_FILTERS.map((f) => ({ ...f, count: all.filter((d) => inFilter(d, f.key)).length })).filter((f) => f.key !== 'locked' || f.count),
    statistics: {
      assigned: sum('assigned'),
      worked: sum('worked'),
      remaining: sum('remaining'),
      locked: sum('locked'),
      departments: all.length,
      // Dashboard "Accuracy by department": every allocated department, not just this page.
      deptAccuracy: all.filter((d) => d.status !== 'locked').map(({ key, name, worked, assigned, avg }) => ({ key, name, worked, assigned, avg })),
      ...overall,
    },
  };
};

// The student's charts in one department (admin allocation + bought packs), or 404.
// scope = { match (Chart filter of the open charts), locked, has(chart), access(id) → null | lock, packs, assigned, range, level }.
const findMyRange = async (student, deptKey) => {
  const [allocation, grants, department, levels] = await Promise.all([
    Allocation.findOne({ student: student._id, dept: deptKey }).select('dept start end level disease').lean(),
    grantsOf(student._id, deptKey),
    Department.findOne({ _id: deptKey, ...OPEN_DEPARTMENT }).select('name icon group elements').lean(),
    countLevels([deptKey]),
  ]);
  if ((!allocation && !grants.length) || !department) throw notAllocated();
  const scope = await buildAccess({ dept: deptKey, allocation, grants, levels });
  if (!scope.charts.length && !grants.length) throw notAllocated();
  return { department, pool: scope.pool, scope, range: scope.range };
};

// A chart only ended packs gave: 403 with the reason (e.g. an old bookmark), not a bare 404.
const assertOpen = (scope, chartId) => {
  const lock = scope.access(chartId);
  if (lock) throw new ApiError(httpStatus.FORBIDDEN, lock.hint, [{ field: 'access', message: lock.label }]);
};

// When the auditor emailed the audit report of the current submission (verified & completed), else null.
const reportSentOf = (score, audit) =>
  score && audit && audit.resultAt === score.at && audit.finalizedAt && audit.reportSentAt ? audit.reportSentAt : null;

const tabOf = (work, scored) => {
  if (work && work.status === WORK_STATUS.DEFERRED) return 'deferred';
  if (scored || (work && work.status === WORK_STATUS.TRANSFERRED)) return 'done';
  return 'todo';
};

// Queue columns: the structured encounter wins over what the record header says.
const queueColumns = (c) => {
  const h = chartHeader(c.record);
  const e = c.encounter || {};
  const ptype = e.ptype ? (e.ptype === 'new' ? 'New patient' : 'Established patient') : h.ptype;
  return {
    mrn: e.mrn || h.mrn,
    acct: e.acct || '',
    priority: e.priority || '',
    dos: e.dos || e.discharge || h.dos,
    dosLabel: e.discharge && !e.dos ? 'Discharge' : h.dosLabel,
    payer: e.payer || h.payer,
    facility: e.facility || h.facility,
    provider: e.provider || h.provider,
    ptype,
    admit: e.admit || '',
    discharge: e.discharge || '',
    los: lengthOfStay(e),
    disposition: e.disposition || '',
  };
};

// Days from admit to discharge (midnights), else the LOS written on the chart.
const DAY = 24 * 60 * 60 * 1000;
const lengthOfStay = (e) => {
  const a = Date.parse(e.admit);
  const d = Date.parse(e.discharge);
  if (!Number.isNaN(a) && !Number.isNaN(d) && d >= a) return String(Math.round((d - a) / DAY));
  return e.los ? String(e.los) : '';
};

// The department's coding setting (columns + tiles only): inpatient when every chart is inpatient
// facility, else outpatient. The queue lists every chart; each opens in its own setting.
const pickSetting = (counts) => {
  const total = CODING_SETTING_LIST.reduce((n, k) => n + counts[k], 0);
  return total && counts[CODING_SETTINGS.IP] === total ? CODING_SETTINGS.IP : CODING_SETTINGS.OP;
};

// Chart queue for one department: all of the student's allocated charts, 10 per page (no OP / IP
// picker since 2026-12-18). Tabs follow the student's own work
// (to do / deferred / completed) + locked (ended packs), chips filter by work type, search covers the chart ID, patient
// name and record header.
const getMyQueue = async (student, deptKey, { search, status = 'todo', type = 'all', disease = ALL_DISEASES, sort = 'position', page = 1, limit = 10 } = {}) => {
  const sortBy = (QUEUE_SORTS.find((x) => x.key === sort) || QUEUE_SORTS[0]).by;
  await syncGrants(student);
  const { department, pool, scope, range } = await findMyRange(student, deptKey);
  const lockedIds = new Set(scope.locked.map((c) => c._id));

  const [everyChart, balance, results, works, audits] = await Promise.all([
    Chart.find({ dept: deptKey, _id: { $in: [...scope.charts, ...scope.locked].map((c) => c._id) } }).select('_id workType encounterType billingType disease').lean(),
    lockedIds.size ? grantsOf(student._id).then((g) => balanceOf(g)) : null, // what unlocking can use
    ChartResult.find({ student: student._id, dept: deptKey }).select('chart accuracy at audit.verdict audit.appeal.status audit.finalizedAt auditRequestedAt auditPausedAt ip.drg').lean(),
    ChartWork.find({ student: student._id, dept: deptKey }).select('chart status defer transfer updatedAt queries.answer queries.answeredAt').lean(),
    ChartAudit.find({ student: student._id, dept: deptKey }).select('chart status resultAt finalizedAt reportSentAt').lean(), // "Audit in progress"
  ]);
  const allCharts = everyChart.filter((c) => !lockedIds.has(c._id)); // open: every count and tile uses these
  const lockedCharts = everyChart.filter((c) => lockedIds.has(c._id));
  const scoreOf = new Map(results.map((r) => [r.chart, r]));
  const auditOf = new Map(audits.map((a) => [a.chart, a]));
  const workOf = new Map(works.map((w) => [w.chart, w]));
  const settingCounts = Object.fromEntries(CODING_SETTING_LIST.map((k) => [k, 0]));
  const settingById = new Map((allCharts.length ? allCharts : lockedCharts).map((c) => [c._id, settingOf(c, department.elements)]));
  settingById.forEach((k) => settingCounts[k]++);
  const setting = pickSetting(settingCounts);
  const rangeCharts = allCharts;
  // The student's own charts per system and disease, for the filters.
  const diseaseCounts = new Map();
  everyChart.forEach((c) => diseaseCounts.set(diseaseKeyOf(c), (diseaseCounts.get(diseaseKeyOf(c)) || 0) + 1));
  const [diseases, diseaseName, inDisease] = await Promise.all([
    countedChoices([...diseaseCounts]),
    diseaseNames(everyChart.map((c) => c.disease)),
    diseaseTest(disease),
  ]);
  const byTab = { todo: [], deferred: [], done: [] };
  const shownCharts = rangeCharts.filter(inDisease);
  shownCharts.forEach((c) => byTab[tabOf(workOf.get(c._id), scoreOf.has(c._id))].push(c));
  byTab[LOCKED_TAB.key] = lockedCharts.filter(inDisease);
  const inTab = status === 'all' ? shownCharts : byTab[status];
  const typeCounts = WORK_TYPE_LIST.map((t) => ({ key: t, count: inTab.filter((c) => (c.workType || WORK_TYPES.CODE) === t).length }));
  const ids = inTab.filter((c) => type === 'all' || (c.workType || WORK_TYPES.CODE) === type).map((c) => c._id);

  const match = { dept: deptKey, _id: { $in: ids } }; // ids are already inside the allocation
  if (search) {
    const term = escapeRegex(search);
    match.$or = [
      { _id: new RegExp(term, 'i') },
      { 'patient.name': new RegExp(term, 'i') },
      { record: new RegExp(`^(${HEADER_FIELDS.join('|')}):.*${term}`, 'im') },
      { 'encounter.mrn': new RegExp(term, 'i') },
      { 'encounter.payer': new RegExp(term, 'i') },
    ];
  }

  const [rows, totalResults] = await Promise.all([
    Chart.find(match)
      .sort(sortBy)
      .skip((page - 1) * limit)
      .limit(limit)
      .select('position handwritten difficulty disease record patient workType encounterType billingType encounter original.rules original.lines denial.invoice')
      .lean(),
    Chart.countDocuments(match),
  ]);
  const scored = rangeCharts.filter((c) => scoreOf.has(c._id));
  const assigned = rangeCharts.length;
  const stats = {
    assigned,
    worked: scored.length,
    avg: average(scored.map((c) => scoreOf.get(c._id).accuracy)),
    percent: assigned ? Math.round((scored.length / assigned) * 100) : 0,
    ...drgStats(scored.map((c) => scoreOf.get(c._id).ip).filter((ip) => ip && ip.drg && ip.drg.key)),
  };

  return {
    department: { key: department._id, name: department.name, icon: department.icon, group: department.group, elements: department.elements, pool },
    setting,
    settings: CODING_SETTING_LIST.map((k) => ({ key: k, ...SETTING_INFO[k], columns: undefined, count: settingCounts[k] })),
    columns: SETTING_INFO[setting].columns,
    sort,
    sorts: QUEUE_SORTS.map(({ key, label }) => ({ key, label })),
    summary: {
      range,
      allAssigned: scope.assigned,
      level: scope.level || ALL_LEVELS,
      packs: scope.packs, // bought packs for this department (state, expiry, days left)
      assigned,
      locked: lockedCharts.length,
      worked: stats.worked,
      avg: stats.avg,
      percent: stats.percent,
      tiles: SETTING_INFO[setting].tiles.map((t) => tileOf(t, stats)),
    },
    unlock: lockedCharts.length ? { count: lockedCharts.length, left: balance.left, text: UNLOCK_TEXT } : null, // Locked tab
    filters: [...QUEUE_TABS, ...(lockedCharts.length ? [LOCKED_TAB] : [])].map((f) => ({ ...f, count: byTab[f.key].length })),
    diseases, // [{ key, name, count }] for the disease filter
    auditButtons: STUDENT_AUDIT_ACTIONS, // labels / confirm wording for Open, Pause, Redo
    reportText: AUDIT_REPORT.student, // "Report" button + popup wording
    types: typeCounts.filter((t) => t.count > 0 || t.key === WORK_TYPES.CODE),
    results: rows.map((c) => {
      const work = workOf.get(c._id);
      const score = scoreOf.get(c._id);
      const remits = ((c.original && c.original.lines) || []).map((l) => l.remit).filter(Boolean);
      return {
        id: c._id,
        position: c.position,
        workType: c.workType || WORK_TYPES.CODE,
        encounterType: encounterProfile(c, department.elements).encounterType,
        handwritten: !!c.handwritten,
        difficulty: c.difficulty,
        disease: diseaseName.get(diseaseKeyOf(c)) || '',
        patient: c.patient ? c.patient.name : '',
        ...queueColumns(c),
        tab: tabOf(work, !!score),
        access: scope.access(c._id), // null = open; else { key: expired | refunded, label, hint, at }
        submitted: Boolean(score), // true with accuracy null = not scored yet (chart without an answer key)
        accuracy: score ? score.accuracy : null,
        audited: Boolean(score && score.audit), // an auditor reviewed this submission
        auditState: studentAuditState(score, auditOf.get(c._id)), // { key, label, tone, hint } or null (not submitted)
        auditActions: score ? studentAuditActions(score, auditOf.get(c._id)) : null, // { state, canSubmit, continueAudit, canPause, canRedo, canAppeal, lockReason, busyReason }
        reportSentAt: reportSentOf(score, auditOf.get(c._id)), // the auditor sent the audit report of this submission ("Report")
        inProgress: !!work && work.status === WORK_STATUS.IN_PROGRESS && !score,
        queryPending: !score && chartWorkService.hasPendingQuery(work),
        deferReason: work && work.status === WORK_STATUS.DEFERRED ? (work.defer || {}).reason || '' : '',
        transferredTo: work && work.status === WORK_STATUS.TRANSFERRED ? (work.transfer || {}).queue || '' : '',
        rules: (c.original && c.original.rules) || [],
        remit: remits.find((r) => r !== 'CO-97') || remits[0] || '',
        daysToAppeal: c.denial && c.denial.invoice ? c.denial.invoice.daysToAppeal : null,
      };
    }),
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(totalResults / limit)),
    totalResults,
  };
};

// Inpatient tiles: share of graded charts whose MS-DRG matched the audit, and the case mix index
// (average relative weight) of the student's DRGs vs the audited ones.
const drgStats = (list) => {
  const cmiOf = (k) => {
    const w = list.map((d) => d.drg[k]).filter((x) => typeof x === 'number');
    return w.length ? (w.reduce((a, b) => a + b, 0) / w.length).toFixed(4) : '—';
  };
  return {
    drgMatch: list.length ? Math.round((list.filter((d) => d.drg.mine === d.drg.key).length / list.length) * 100) + '%' : '—',
    cmi: cmiOf('mineWeight'),
    cmiKey: cmiOf('keyWeight'),
  };
};
const tileOf = (t, stats) => ({
  key: t.key,
  label: t.label,
  value: t.key === 'avg' || t.key === 'percent' ? stats[t.key] + '%' : String(stats[t.key] ?? '—'),
  sub: String(t.sub || '').replace(/\{(\w+)\}/g, (m, k) => (stats[k] != null ? stats[k] : m)),
});

const isInpatientDept = isInpatientElements;

// One chart to work: documents, encounter, what arrived with it (review / denial), the student's
// saved work and the option lists. Never the answer key. Only charts in the student's range.
const getMyChart = async (student, deptKey, chartId) => {
  const { department, scope } = await findMyRange(student, deptKey);
  assertOpen(scope, chartId);
  const chart = await Chart.findOne({ $and: [scope.match, { _id: chartId }] })
    .select('-answerKey -keyMeta -cdiResponse -createdAt -updatedAt -__v')
    .lean();
  if (!chart) throw new ApiError(httpStatus.NOT_FOUND, 'Chart not found in your allocation');
  await markOpened(student._id, chartId); // from now on it can't be swapped for another chart
  const [work, result, queue, modeOf, auditFlow] = await Promise.all([
    ChartWork.findOne({ student: student._id, chart: chartId }).lean(),
    ChartResult.findOne({ student: student._id, chart: chartId }).select('-_id -student').lean(),
    // Charts seeded before work types existed have no workType: they are "code".
    Chart.find({
      ...scope.match,
      workType: !chart.workType || chart.workType === WORK_TYPES.CODE ? { $in: [null, WORK_TYPES.CODE] } : chart.workType,
    })
      .select('_id')
      .sort({ position: 1 })
      .lean(),
    Chart.findById(chartId).select('keyMeta.ip.mode').lean(), // only the mode, never the key
    studentAuditService.auditFlowOf(student, chart.dept, chart._id), // score screen buttons, appeal wording, audit state + history
  ]);
  const { _id, source, ...rest } = chart;
  const usedRemits = new Set(((chart.original && chart.original.lines) || []).map((l) => l.remit).filter(Boolean));
  // Encounter type and billing type come from the chart record (older charts: from the department).
  // Read-only for the student; submitting checks against the same values on the server.
  const profile = encounterProfile(chart, department.elements);
  return {
    id: _id,
    ...rest,
    workType: chart.workType || WORK_TYPES.CODE,
    uploaded: source === 'upload',
    elements: department.elements,
    deptName: chart.deptName || department.name,
    encounterType: profile.encounterType,
    billingType: profile.billingType,
    encounterTypeSet: profile.explicit,
    // Media items carry their scan / photo URL; code suggestions are practice only (not on assessment charts).
    clinical: withMediaUrls(isAssessment(modeOf) && chart.clinical ? { ...chart.clinical, suggestions: undefined } : chart.clinical),
    // Inpatient hospital (facility) claim: POA, ICD-10-PCS, abstract, MS-DRG.
    isInpatient: profile.facilityIP,
    position: { index: queue.findIndex((c) => c._id === _id) + 1, of: queue.length },
    work: chartWorkService.toClientWork(work),
    result: toStudentResult(result) || null, // the score only: issues come from the audit
    auditFlow,
    // Option lists (defer reasons, remit descriptions …) come from GET /reference/work-queue.
    remits: [...usedRemits],
    // Offline-safe saving: timing and wording for the workspace (config/drafts.js).
    draftSync: DRAFT_SYNC,
    // Demographics activity: tabs, sections and labels (config/demographics.js).
    demographics: DEMOGRAPHICS,
    // Which coding step opens when (config/codingSteps.js).
    codingSteps: CODING_STEP_RULES,
    // Physician query form: templates and status labels (config/queries.js).
    queryTemplates: QUERY_TEMPLATES,
    queryStates: QUERY_STATES,
    // Inpatient: live MS-DRG grouping (POST …/group); hidden until submit on assessment charts.
    grouper: profile.facilityIP ? { ...MSDRG_TEXT, hidden: isAssessment(modeOf) && !result } : null,
  };
};

const isAssessment = (chart) => !!(chart && chart.keyMeta && chart.keyMeta.ip && chart.keyMeta.ip.mode === 'assessment');

// CODIVIA Grouper for the student's current codes (inpatient facility charts only). Assessment charts
// return { hidden } until the chart is submitted, so the DRG can't be found by trial and error.
const groupMyChart = async (student, deptKey, chartId, body) => {
  const { department, scope } = await findMyRange(student, deptKey);
  assertOpen(scope, chartId);
  const chart = await Chart.findOne({ $and: [scope.match, { _id: chartId }] })
    .select('patient.age encounter encounterType billingType keyMeta.ip.mode')
    .lean();
  if (!chart) throw new ApiError(httpStatus.NOT_FOUND, 'Chart not found in your allocation');
  if (!encounterProfile(chart, department.elements).facilityIP)
    throw new ApiError(httpStatus.BAD_REQUEST, 'MS-DRG grouping is for inpatient hospital charts');
  // Medicare Code Editor edits come back even when the DRG is hidden: they don't give the DRG away.
  const input = chartInput(chart, body);
  const mce = mceEdits({ ...input, sdx: input.sdx.map((x) => x.code) });
  if (isAssessment(chart) && !(await ChartResult.exists({ student: student._id, chart: chartId })))
    return { available: true, hidden: true, message: MSDRG_TEXT.hiddenNote, mce };
  return { ...groupChart(chart, body), mce };
};

module.exports = { getMyDepartments, getMyQueue, getMyChart, groupMyChart, findMyRange, isInpatientDept };
