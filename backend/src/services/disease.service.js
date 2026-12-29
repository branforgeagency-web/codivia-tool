const mongoose = require('mongoose');
const { Allocation, Chart, ChartUpload, Department, Disease } = require('../models');
const { ALL_LEVELS, ALLOCATION_LEVELS } = require('../config/allocations');
const { ALL_DISEASES, ALL_DISEASES_CHOICE, DISEASE_ERRORS, DISEASE_LIMITS, GENERAL, NO_DISEASE } = require('../config/diseases');
const ApiError = require('../utils/ApiError');
const httpStatus = require('../utils/httpStatus');
const { fill } = require('../utils/text');

// ---------- Diseases: department → disease → difficulty → charts ----------

const DUPLICATE_KEY = 11000;
const cleanName = (name) => String(name).replace(/\s+/g, ' ').trim();
const nameKeyOf = (name) => cleanName(name).toLowerCase();
const fieldError = (status, field, message) => new ApiError(status, message, [{ field, message }]);
const notFound = () => new ApiError(httpStatus.NOT_FOUND, DISEASE_ERRORS.notFound);

// Chart filter for a disease key: 'all' | 'none' (charts without one) | a disease id. The id is cast
// here because aggregations don't cast.
const diseaseMatch = (key) => {
  if (!key || key === ALL_DISEASES) return {};
  return { disease: key === NO_DISEASE ? null : new mongoose.Types.ObjectId(String(key)) };
};
const diseaseKeyOf = (chart) => (chart.disease ? String(chart.disease) : NO_DISEASE);

// Pure. Chart counts → { DEPT: [{ key, name, pools: { all, beginner, … } }] }, by name, "General" last and
// only when it has charts. rows: [{ _id: { dept, disease, level }, n }].
const groupDiseases = (diseases, rows) => {
  const empty = () => Object.fromEntries(ALLOCATION_LEVELS.map((l) => [l.key, 0]));
  const out = {};
  const byKey = new Map();
  const add = (dept, key, name) => {
    const group = { key, name, pools: empty() };
    byKey.set(`${dept}|${key}`, group);
    (out[dept] ||= []).push(group);
    return group;
  };
  [...diseases].sort((a, b) => a.name.localeCompare(b.name)).forEach((d) => add(d.dept, String(d._id), d.name));
  rows.forEach(({ _id, n }) => {
    const known = _id.disease && byKey.get(`${_id.dept}|${_id.disease}`);
    const group = known || byKey.get(`${_id.dept}|${NO_DISEASE}`) || add(_id.dept, NO_DISEASE, GENERAL.name);
    group.pools[_id.level] = (group.pools[_id.level] || 0) + n;
    group.pools[ALL_LEVELS] += n;
  });
  return out;
};

// Choices of a disease filter: "All diseases" first, then the given ones. all = extra fields of the first (count, pools).
const diseaseChoices = (list, all) => [{ ...ALL_DISEASES_CHOICE, ...all }, ...list];

const diseasesByDept = async (depts) => {
  const match = depts ? { dept: { $in: depts } } : {};
  const [diseases, rows] = await Promise.all([
    Disease.find(match).select('dept name').lean(),
    Chart.aggregate([{ $match: match }, { $group: { _id: { dept: '$dept', disease: { $ifNull: ['$disease', null] }, level: '$difficulty' }, n: { $sum: 1 } } }]),
  ]);
  return groupDiseases(diseases, rows);
};

// Map: disease id → name.
const diseaseNames = async (ids) => {
  const wanted = [...new Set(ids.filter(Boolean).map(String))];
  const rows = wanted.length ? await Disease.find({ _id: { $in: wanted } }).select('name').lean() : [];
  return new Map(rows.map((d) => [String(d._id), d.name]));
};

// One chart's disease name, '' when it has none.
const diseaseNameOf = async (chart) => (chart && chart.disease && (await diseaseNames([chart.disease])).get(String(chart.disease))) || '';

// Map: chart id → its disease name, only charts that have one.
const chartDiseases = async (chartIds) => {
  const charts = await Chart.find({ _id: { $in: chartIds }, disease: { $ne: null } }).select('disease').lean();
  const names = await diseaseNames(charts.map((c) => c.disease));
  return new Map(charts.map((c) => [c._id, names.get(String(c.disease)) || '']));
};

// The disease a chart is saved with must belong to the chart's department.
const assertInDepartment = async (id, dept) => {
  if (id && !(await Disease.exists({ _id: id, dept }))) throw fieldError(httpStatus.BAD_REQUEST, 'disease', DISEASE_ERRORS.wrongDept);
};

// ---- admin: list, create, rename, delete ----

const findDepartment = async (dept) => {
  const found = await Department.findById(dept).select('name').lean();
  if (!found) throw new ApiError(httpStatus.NOT_FOUND, 'Department not found');
  return found;
};

// One department's diseases with chart counts per level, plus the uploads not published yet.
const listDiseases = async (dept) => {
  const [department, groups, drafts] = await Promise.all([
    findDepartment(dept),
    diseasesByDept([dept]),
    ChartUpload.aggregate([{ $match: { dept, chart: null, disease: { $ne: null } } }, { $group: { _id: '$disease', n: { $sum: 1 } } }]),
  ]);
  const draftsOf = new Map(drafts.map((d) => [String(d._id), d.n]));
  const all = groups[dept] || [];
  return {
    department: { key: department._id, name: department.name },
    results: all.filter((d) => d.key !== NO_DISEASE).map((d) => ({ id: d.key, name: d.name, pools: d.pools, drafts: draftsOf.get(d.key) || 0 })),
    general: all.find((d) => d.key === NO_DISEASE) || null, // charts without a disease
    limits: DISEASE_LIMITS,
  };
};

const checkName = (name) => ({ name: cleanName(name), nameKey: nameKeyOf(name) });

// The unique index decides, so two admins can't create the same name at the same moment.
const saveUnique = async (disease, deptName) => {
  try {
    await disease.save();
  } catch (err) {
    if (err.code !== DUPLICATE_KEY) throw err;
    throw fieldError(httpStatus.CONFLICT, 'name', fill(DISEASE_ERRORS.exists, { dept: deptName, name: disease.name }));
  }
  return { id: String(disease._id), dept: disease.dept, deptName, name: disease.name };
};

const createDisease = async ({ dept, name }, actor) => {
  const department = await findDepartment(dept);
  return saveUnique(new Disease({ dept, ...checkName(name), createdBy: actor._id, updatedBy: actor._id }), department.name);
};

const renameDisease = async (id, name, actor) => {
  const disease = await Disease.findById(id);
  if (!disease) throw notFound();
  const before = disease.name;
  disease.set({ ...checkName(name), updatedBy: actor._id });
  const { name: deptName } = await findDepartment(disease.dept);
  return { ...(await saveUnique(disease, deptName)), before };
};

// Only an empty disease can go, so no chart loses its place. Allocations for it cover no charts: they go too.
const deleteDisease = async (id) => {
  const disease = await Disease.findById(id).lean();
  if (!disease) throw notFound();
  const [charts, drafts] = await Promise.all([Chart.countDocuments({ disease: id }), ChartUpload.countDocuments({ disease: id, chart: null })]);
  if (charts + drafts) throw new ApiError(httpStatus.CONFLICT, fill(DISEASE_ERRORS.inUse, { name: disease.name, n: charts + drafts }));
  await Disease.deleteOne({ _id: id });
  await Allocation.deleteMany({ dept: disease.dept, disease: String(id) });
  return { id: String(id), dept: disease.dept, name: disease.name };
};

// A chart moved to another department keeps its disease name there (created when missing).
const sameDiseaseIn = async (id, dept) => {
  const disease = id && (await Disease.findById(id).select('name nameKey').lean());
  if (!disease) return undefined;
  const { name, nameKey } = disease;
  const moved = await Disease.findOneAndUpdate({ dept, nameKey }, { $setOnInsert: { dept, name, nameKey } }, { upsert: true, returnDocument: 'after' }).select('_id').lean();
  return moved._id;
};

module.exports = { diseaseMatch, diseaseKeyOf, groupDiseases, diseaseChoices, diseasesByDept, diseaseNames, diseaseNameOf, chartDiseases, assertInDepartment, listDiseases, createDisease, renameDisease, deleteDisease, sameDiseaseIn };
