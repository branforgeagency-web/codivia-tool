const { Chart, ChartResult, ChartUpload, Department } = require('../models');
const { applyChartFields, applyUploadEdits, chartFields, checkPublishable, deleteUpload, removeFromPool } = require('./chartUpload.service');
const { assertInDepartment, choiceOf, diseaseChoices, diseaseMatch, diseaseNameOf, diseaseNames, diseasesByDept } = require('./disease.service');
const { DIFFICULTIES } = require('../models/chart.model');
const { DEPARTMENT_GROUPS, LISTED_DEPARTMENT } = require('../config/departments');
const { ALL_LEVELS, CHART_LEVELS } = require('../config/allocations');
const { DEPARTMENT_FILTERS, DEPARTMENT_GROUP_TAGS } = require('../config/adminDepartments');
const { CHART_STATUS_FILTERS } = require('../config/adminCharts');
const ApiError = require('../utils/ApiError');
const httpStatus = require('../utils/httpStatus');
const { escapeRegex } = require('../utils/codeText');
const { mrnOf, MRN_EXPR, mrnSearch, withMrn } = require('../utils/chartMrn');

const SORT = {
  position: { dept: 1, position: 1 },
  title: { title: 1 },
  patient: { 'patient.name': 1 },
  difficulty: { levelRank: 1 },
};

// A chart as the frontend holds it (window.CHART_DATA entries): id, dept, ..., answerKey, handwritten,
// plus uploaded / source. `record` (the long clinical note) only comes with GET /:chartId.
const toChart = ({ _id, levelRank, source, createdAt, updatedAt, __v, ...c }) => ({ id: _id, ...c, mrn: c.mrn ?? mrnOf(c), uploaded: source === 'upload', source });

// { all, beginner, moderate, advanced, handwritten } for the charts matching `match`.
const countStatuses = async (match) => {
  const [row] = await Chart.aggregate([
    { $match: match },
    {
      $group: {
        _id: null,
        all: { $sum: 1 },
        handwritten: { $sum: { $cond: ['$handwritten', 1, 0] } },
        ...Object.fromEntries(DIFFICULTIES.map((d) => [d, { $sum: { $cond: [{ $eq: ['$difficulty', d] }, 1, 0] } }])),
      },
    },
  ]);
  return Object.fromEntries(CHART_STATUS_FILTERS.map((f) => [f.key, row?.[f.key] || 0]));
};

// ---------- screen 1: departments ----------

// Department cards with their chart counts, the stat tiles and the group tabs. Statistics and tab
// counts cover every department; group, search and page only change `results`.
const queryDepartments = async ({ group = 'all', search, page = 1, limit = 10 }) => {
  const [departments, counts] = await Promise.all([
    Department.find(LISTED_DEPARTMENT).select('name icon group elements order isActive').lean(),
    Chart.aggregate([
      {
        $group: {
          _id: '$dept',
          charts: { $sum: 1 },
          handwritten: { $sum: { $cond: ['$handwritten', 1, 0] } },
          uploaded: { $sum: { $cond: [{ $eq: ['$source', 'upload'] }, 1, 0] } },
          ...Object.fromEntries(DIFFICULTIES.map((d) => [d, { $sum: { $cond: [{ $eq: ['$difficulty', d] }, 1, 0] } }])),
        },
      },
    ]),
  ]);
  const byDept = Object.fromEntries(counts.map((c) => [c._id, c]));

  const all = departments
    .filter((d) => byDept[d._id]?.charts > 0)
    .sort((a, b) => a.order - b.order)
    .map((d) => ({
      key: d._id,
      name: d.name,
      icon: d.icon,
      group: d.group,
      groupLabel: DEPARTMENT_GROUP_TAGS[d.group] || d.group,
      elements: d.elements,
      isActive: d.isActive,
      charts: byDept[d._id].charts,
      handwritten: byDept[d._id].handwritten,
      uploaded: byDept[d._id].uploaded,
      levels: Object.fromEntries(DIFFICULTIES.map((l) => [l, byDept[d._id][l]])), // { beginner, moderate, advanced }
    }));

  const inGroup = (g) => (g === 'all' ? all : all.filter((d) => d.group === g));
  const term = (search || '').toLowerCase();
  const matched = inGroup(group).filter((d) => !term || d.key.toLowerCase().includes(term) || d.name.toLowerCase().includes(term));
  const sum = (field) => all.reduce((n, d) => n + d[field], 0);

  return {
    results: matched.slice((page - 1) * limit, page * limit),
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(matched.length / limit)),
    totalResults: matched.length,
    filters: DEPARTMENT_FILTERS.map((f) => ({ ...f, count: inGroup(f.key).length })),
    levels: CHART_LEVELS, // [{ key, label }] for the level bars
    statistics: {
      departments: all.length,
      specialty: inGroup(DEPARTMENT_GROUPS.SPECIALTY).length,
      setting: inGroup(DEPARTMENT_GROUPS.SETTING).length,
      charts: sum('charts'),
      handwritten: sum('handwritten'),
      uploaded: sum('uploaded'),
    },
  };
};

// ---------- screen 2: charts ----------

const deptDiseaseChoices = (groups = []) => {
  const list = groups.map((d) => choiceOf(d, true));
  return diseaseChoices(list, { count: list.filter((d) => !d.isSystem).reduce((n, d) => n + d.count, 0) });
};

// One department's charts (or all charts when no dept), with the status tabs and their counts.
// disease narrows everything to one disease of the department. Tab counts cover that whole scope; status, search, sort and page only change `results`.
const queryCharts = async ({ dept, disease, status = 'all', search, sortBy = 'position', order = 'asc', page = 1, limit = 10 }) => {
  let department = null;
  if (dept) {
    const d = await Department.findOne({ _id: dept, ...LISTED_DEPARTMENT }).select('name group elements').lean();
    if (!d) throw new ApiError(httpStatus.NOT_FOUND, 'Department not found');
    department = { key: d._id, name: d.name, group: d.group, groupLabel: DEPARTMENT_GROUP_TAGS[d.group] || d.group, elements: d.elements };
  }

  const scope = { dept: dept || { $nin: await Department.archivedIds() }, ...(await diseaseMatch(disease)) };
  const match = { ...scope };
  if (status === 'handwritten') match.handwritten = true;
  else if (status !== 'all') match.difficulty = status;
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i');
    match.$or = [{ _id: pattern }, { title: pattern }, { 'patient.name': pattern }, { 'answerKey.code': pattern }, ...mrnSearch(search)];
  }

  const dir = order === 'asc' ? 1 : -1;
  const sort = Object.fromEntries([...Object.entries(SORT[sortBy]).map(([k, v]) => [k, v * dir]), ['_id', 1]]);
  const [[facet], counts, deptDiseases] = await Promise.all([
    Chart.aggregate([
      { $match: match },
      { $addFields: { levelRank: { $indexOfArray: [DIFFICULTIES, '$difficulty'] } } },
      { $sort: sort },
      { $facet: { rows: [{ $skip: (page - 1) * limit }, { $limit: limit }, { $addFields: { mrn: MRN_EXPR } }, { $project: { record: 0 } }], total: [{ $count: 'n' }] } },
    ]),
    countStatuses(scope),
    dept ? diseasesByDept([dept]) : {},
  ]);
  const totalResults = facet.total[0]?.n || 0;
  const names = await diseaseNames(facet.rows.map((c) => c.disease));

  return {
    department,
    results: facet.rows.map((c) => ({ ...toChart(c), diseaseName: names.get(String(c.disease)) || null })),
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(totalResults / limit)),
    totalResults,
    filters: CHART_STATUS_FILTERS.map((f) => ({ ...f, count: counts[f.key] })),
    diseases: dept ? deptDiseaseChoices(deptDiseases[dept]) : [], // disease filter with chart counts
  };
};

// One chart with its full record and answer key (the View popup).
const getChart = async (chartId) => {
  const chart = await Chart.findById(chartId).lean();
  if (!chart) throw new ApiError(httpStatus.NOT_FOUND, 'Chart not found');
  return { ...toChart(chart), diseaseName: (await diseaseNameOf(chart)) || null };
};

// Edit a chart in the pool (Browse Charts -> Edit), whether it was uploaded or built in. It keeps its
// ID, department and position, so allocations and earlier scores are untouched; submissions after
// the edit are graded against the new answer key. An uploaded chart's upload record is kept in step.
// Changing the encounter / billing type of a chart students have worked needs confirmEncounterChange
// (see chartUpload.service applyChartFields); the change is returned for the audit log.
const updateChart = async (chartId, { confirmEncounterChange, ...edits }, actor) => {
  const chart = await Chart.findById(chartId);
  if (!chart) throw new ApiError(httpStatus.NOT_FOUND, 'Chart not found');
  const cur = chart.toObject();
  const body = withMrn(edits, mrnOf(cur)); // the MRN never changes
  const next = {
    encounterType: body.encounterType ?? cur.encounterType,
    billingType: body.billingType !== undefined ? body.billingType : cur.billingType,
    title: body.title ?? cur.title,
    record: body.record ?? cur.record,
    answerKey: body.answerKey ?? cur.answerKey,
    difficulty: body.difficulty ?? cur.difficulty,
    disease: body.disease !== undefined ? body.disease : cur.disease,
    diseaseRequired: Boolean(cur.disease), // a chart that has one keeps one; older charts may stay without
    workType: body.workType ?? cur.workType,
    patient: { ...cur.patient, ...(body.patient || {}) },
    documents: body.documents,
    encounter: body.encounter,
    original: body.original,
    denial: body.denial,
    previousRecords: body.previousRecords !== undefined ? body.previousRecords : cur.previousRecords, // kept when the form leaves it out
    keyMeta: body.keyMeta,
    cdiResponse: body.cdiResponse,
  };
  checkPublishable(next);
  await assertInDepartment(body.disease, cur.dept);
  const encounterChange = await applyChartFields(chart, chartFields(next), { confirmed: confirmEncounterChange, actor });

  const upload = await ChartUpload.findOne({ chart: chartId });
  if (upload) {
    applyUploadEdits(upload, body);
    await upload.save();
  }
  return { ...toChart(chart.toObject()), encounterChange };
};

// Delete an uploaded chart from the pool (Browse Charts -> Delete), with its upload record and file.
// Built-in charts are not deleted here. Refused once a student has submitted it, so no score is lost.
// A chart whose upload record is missing (left by a failed publish) is removed from the pool alone.
const deleteChart = async (chartId) => {
  const chart = await Chart.findById(chartId).select('dept deptName title source').lean();
  if (!chart) throw new ApiError(httpStatus.NOT_FOUND, 'Chart not found');
  if (chart.source !== 'upload') throw new ApiError(httpStatus.BAD_REQUEST, 'Only uploaded charts can be deleted');
  const upload = await ChartUpload.findOne({ chart: chartId }).select('_id').lean();
  if (upload) await deleteUpload(upload._id);
  else {
    if (await ChartResult.exists({ chart: chartId })) {
      throw new ApiError(httpStatus.CONFLICT, 'Students have already submitted this chart, so it must stay published');
    }
    await removeFromPool(chartId);
  }
  return { id: chartId, title: chart.title, deptName: chart.deptName || chart.dept };
};

module.exports = { queryDepartments, queryCharts, getChart, updateChart, deleteChart };
