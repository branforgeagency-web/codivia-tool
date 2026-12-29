const mongoose = require('mongoose');
const { Allocation, Chart, ChartUpload, Department, Disease, System } = require('../models');
const { ALL_LEVELS, ALLOCATION_LEVELS } = require('../config/allocations');
const { ALL_DISEASES, ALL_DISEASES_CHOICE, DISEASE_ERRORS, DISEASE_LIMITS, GENERAL, GENERAL_SYSTEM, NAME_SEPARATOR, NO_DISEASE, NO_SYSTEM, SYSTEM_LIMITS, SYSTEM_PREFIX } = require('../config/diseases');
const ApiError = require('../utils/ApiError');
const httpStatus = require('../utils/httpStatus');
const { fill } = require('../utils/text');

// ---------- Diseases: department → system → disease → difficulty → charts ----------

const DUPLICATE_KEY = 11000;
const cleanName = (name) => String(name).replace(/\s+/g, ' ').trim();
const nameKeyOf = (name) => cleanName(name).toLowerCase();
const fieldError = (status, field, message) => new ApiError(status, message, [{ field, message }]);
const notFound = () => new ApiError(httpStatus.NOT_FOUND, DISEASE_ERRORS.notFound);

const systemKeyOf = (id) => SYSTEM_PREFIX + (id ? String(id) : NO_SYSTEM);
const isSystemKey = (key) => String(key).startsWith(SYSTEM_PREFIX);
const systemIdOf = (key) => String(key).slice(SYSTEM_PREFIX.length); // an id or 'none'

// Chart filter for a disease key: 'all' | 'none' (charts without one) | a disease id | 'sys:…' (every
// disease of a system; General = everything outside the systems). The id is cast here because
// aggregations don't cast.
const diseaseMatch = async (key) => {
  if (!key || key === ALL_DISEASES) return {};
  if (isSystemKey(key)) {
    const general = key === GENERAL_SYSTEM.key;
    const rows = await Disease.find({ system: general ? { $ne: null } : systemIdOf(key) }).select('_id').lean();
    return { disease: { [general ? '$nin' : '$in']: rows.map((d) => d._id) } };
  }
  return { disease: key === NO_DISEASE ? null : new mongoose.Types.ObjectId(String(key)) };
};
const diseaseKeyOf = (chart) => (chart.disease ? String(chart.disease) : NO_DISEASE);

// The same filter for charts already loaded: (chart) => boolean.
const diseaseTest = async (key) => {
  if (!key || key === ALL_DISEASES) return () => true;
  if (!isSystemKey(key)) return (chart) => diseaseKeyOf(chart) === key;
  const { $in, $nin } = (await diseaseMatch(key)).disease;
  const ids = new Set(($in || $nin).map(String));
  return (chart) => ids.has(diseaseKeyOf(chart)) === Boolean($in);
};

const emptyPools = () => Object.fromEntries(ALLOCATION_LEVELS.map((l) => [l.key, 0]));

// Pure. Chart counts → { DEPT: [systems…, diseases…] }, each by name, "General" last and only when needed.
// System: { key: 'sys:…', name, isSystem, pools }; disease: { key, name, system: 'sys:…', pools: { all, beginner, … } }.
// rows: [{ _id: { dept, disease, level }, n }].
const groupDiseases = (diseases, rows, systems = []) => {
  const out = {};
  const byKey = new Map();
  const add = (dept, key, name, extra) => {
    const group = { key, name, ...extra, pools: emptyPools() };
    byKey.set(`${dept}|${key}`, group);
    (out[dept] ||= []).push(group);
    return group;
  };
  const byName = (a, b) => a.name.localeCompare(b.name);
  [...systems].sort(byName).forEach((s) => add(s.dept, systemKeyOf(s._id), s.name, { isSystem: true }));
  const inSystem = (dept, id) => {
    const known = byKey.get(`${dept}|${systemKeyOf(id)}`);
    return { system: (known || byKey.get(`${dept}|${GENERAL_SYSTEM.key}`) || add(dept, GENERAL_SYSTEM.key, GENERAL_SYSTEM.name, { isSystem: true })).key };
  };
  [...diseases].sort(byName).forEach((d) => add(d.dept, String(d._id), d.name, inSystem(d.dept, d.system)));
  rows.forEach(({ _id, n }) => {
    const known = _id.disease && byKey.get(`${_id.dept}|${_id.disease}`);
    const group = known || byKey.get(`${_id.dept}|${NO_DISEASE}`) || add(_id.dept, NO_DISEASE, GENERAL.name, inSystem(_id.dept, null));
    [group, byKey.get(`${_id.dept}|${group.system}`)].forEach(({ pools }) => {
      pools[_id.level] = (pools[_id.level] || 0) + n;
      pools[ALL_LEVELS] += n;
    });
  });
  Object.values(out).forEach((list) => list.sort((a, b) => Boolean(b.isSystem) - Boolean(a.isSystem))); // systems first
  return out;
};

// What a filter needs of a system / disease of groupDiseases; counted = with its number of charts.
const choiceOf = ({ pools, ...choice }, counted) => ({ ...choice, ...(counted && { count: pools[ALL_LEVELS] }) });

// Choices of the system + disease filters: "All" first, then the given systems and diseases. all = extra fields of the first (count, pools).
const diseaseChoices = (list, all) => [{ ...ALL_DISEASES_CHOICE, ...all }, ...list];

const diseasesByDept = async (depts) => {
  const match = depts ? { dept: { $in: depts } } : {};
  const [systems, diseases, rows] = await Promise.all([
    System.find(match).select('dept name').lean(),
    Disease.find(match).select('dept name system').lean(),
    Chart.aggregate([{ $match: match }, { $group: { _id: { dept: '$dept', disease: { $ifNull: ['$disease', null] }, level: '$difficulty' }, n: { $sum: 1 } } }]),
  ]);
  return groupDiseases(diseases, rows, systems);
};

// Filter choices for a list of charts already chosen (a queue, the activity list): only what those charts
// have, with counts. counts: [[disease id or 'none', n]].
const countedChoices = async (counts) => {
  const ids = counts.map(([key]) => key).filter((key) => key !== NO_DISEASE);
  const diseases = ids.length ? await Disease.find({ _id: { $in: ids } }).select('name system').lean() : [];
  const systemIds = diseases.map((d) => d.system).filter(Boolean);
  const systems = systemIds.length ? await System.find({ _id: { $in: systemIds } }).select('name').lean() : [];
  const here = (rows) => rows.map((r) => ({ ...r, dept: 'here' }));
  const rows = counts.map(([key, n]) => ({ _id: { dept: 'here', disease: key === NO_DISEASE ? null : key, level: 'any' }, n }));
  const list = groupDiseases(here(diseases), rows, here(systems)).here || [];
  return diseaseChoices(list.map((d) => choiceOf(d, true)), { count: counts.reduce((sum, [, n]) => sum + n, 0) });
};

// Map: disease id → its name with its system ("Coronary › Heart failure"); a 'sys:…' key → the system's name.
const diseaseNames = async (ids) => {
  const wanted = [...new Set(ids.filter(Boolean).map(String))];
  const diseaseIds = wanted.filter((id) => !isSystemKey(id));
  const rows = diseaseIds.length ? await Disease.find({ _id: { $in: diseaseIds } }).select('name system').lean() : [];
  const systemIds = [...wanted.filter((id) => isSystemKey(id) && id !== GENERAL_SYSTEM.key).map(systemIdOf), ...rows.map((d) => d.system).filter(Boolean)];
  const systems = systemIds.length ? await System.find({ _id: { $in: systemIds } }).select('name').lean() : [];
  const systemName = new Map([[GENERAL_SYSTEM.key, GENERAL_SYSTEM.name], ...systems.map((s) => [systemKeyOf(s._id), s.name])]);
  return new Map([...systemName, ...rows.map((d) => [String(d._id), [d.system && systemName.get(systemKeyOf(d.system)), d.name].filter(Boolean).join(NAME_SEPARATOR)])]);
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

// One department's systems and diseases with chart counts per level, plus the uploads not published yet.
// A system's id is 'none' for General; each disease names its system the same way.
const listDiseases = async (dept) => {
  const [department, groups, drafts] = await Promise.all([
    findDepartment(dept),
    diseasesByDept([dept]),
    ChartUpload.aggregate([{ $match: { dept, chart: null, disease: { $ne: null } } }, { $group: { _id: '$disease', n: { $sum: 1 } } }]),
  ]);
  const draftsOf = new Map(drafts.map((d) => [String(d._id), d.n]));
  const all = (groups[dept] || []).filter((d) => !d.isSystem);
  const systems = (groups[dept] || []).filter((d) => d.isSystem);
  // every department has General, also before its first disease or chart
  if (!systems.some((s) => s.key === GENERAL_SYSTEM.key)) systems.push({ ...GENERAL_SYSTEM, pools: emptyPools() });
  return {
    department: { key: department._id, name: department.name },
    systems: systems.map((s) => ({ id: systemIdOf(s.key), name: s.name, pools: s.pools, isGeneral: s.key === GENERAL_SYSTEM.key })),
    results: all.filter((d) => d.key !== NO_DISEASE).map((d) => ({ id: d.key, name: d.name, system: systemIdOf(d.system), pools: d.pools, drafts: draftsOf.get(d.key) || 0 })),
    general: all.find((d) => d.key === NO_DISEASE) || null, // charts without a disease
    // offered on Upload until the department has a disease "General"; created when an admin picks it
    starter: all.some((d) => d.key !== NO_DISEASE && nameKeyOf(d.name) === nameKeyOf(GENERAL.name)) ? null : { name: GENERAL.name, system: NO_SYSTEM },
    limits: DISEASE_LIMITS,
    systemLimits: SYSTEM_LIMITS,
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
  const label = (await diseaseNames([disease._id])).get(String(disease._id)) || disease.name;
  return { id: String(disease._id), dept: disease.dept, deptName, name: disease.name, system: disease.system ? String(disease.system) : NO_SYSTEM, label };
};

// 'none' → null (General); an id must be a system of this department.
const checkSystem = async (system, dept) => {
  if (!system || system === NO_SYSTEM) return null;
  if (!(await System.exists({ _id: system, dept }))) throw fieldError(httpStatus.BAD_REQUEST, 'system', DISEASE_ERRORS.wrongSystem);
  return system;
};

const createDisease = async ({ dept, name, system }, actor) => {
  const department = await findDepartment(dept);
  return saveUnique(new Disease({ dept, ...checkName(name), system: await checkSystem(system, dept), createdBy: actor._id, updatedBy: actor._id }), department.name);
};

// New name and / or another system. Its charts move along: they only point to the disease.
const updateDisease = async (id, { name, system }, actor) => {
  const disease = await Disease.findById(id);
  if (!disease) throw notFound();
  const before = (await diseaseNames([id])).get(String(id));
  disease.set({ ...(name && checkName(name)), ...(system && { system: await checkSystem(system, disease.dept) }), updatedBy: actor._id });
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

// A chart moved to another department keeps its disease (and system) name there, created when missing.
const sameDiseaseIn = async (id, dept) => {
  const disease = id && (await Disease.findById(id).select('name nameKey system').lean());
  if (!disease) return undefined;
  const { name, nameKey } = disease;
  const there = await Disease.findOne({ dept, nameKey }).select('_id').lean();
  if (there) return there._id;
  const from = disease.system && (await System.findById(disease.system).select('name nameKey').lean());
  const system = from
    ? (await System.findOneAndUpdate({ dept, nameKey: from.nameKey }, { $setOnInsert: { dept, name: from.name, nameKey: from.nameKey } }, { upsert: true, returnDocument: 'after' }).select('_id').lean())._id
    : null;
  const moved = await Disease.findOneAndUpdate({ dept, nameKey }, { $setOnInsert: { dept, name, nameKey, system } }, { upsert: true, returnDocument: 'after' }).select('_id').lean();
  return moved._id;
};

module.exports = { cleanName, nameKeyOf, systemKeyOf, choiceOf, countedChoices, diseaseTest, diseaseMatch, diseaseKeyOf, groupDiseases, diseaseChoices, diseasesByDept, diseaseNames, diseaseNameOf, chartDiseases, assertInDepartment, listDiseases, createDisease, updateDisease, deleteDisease, sameDiseaseIn };
