const { Allocation, Chart, ChartGrant } = require('../models');
const { allocationScope, countLevels, inAllocation, poolOf } = require('./allocation.service');
const { ALL_LEVELS } = require('../config/allocations');

// ---------- Which charts a student has ----------
// A student has a chart when it is inside their allocation range for its department (admin
// allocation) OR they own it (ChartGrant: bought in the store). Every access check, queue, count
// and progress figure goes through here, so the two sources can never drift apart.

// The chart ids a student owns, per department: Map(dept -> [chartId]).
const grantsByDept = async (studentId, depts) => {
  const filter = { student: studentId, ...(depts ? { dept: { $in: depts } } : {}) };
  const rows = await ChartGrant.find(filter).select('dept chart').lean();
  const out = new Map();
  rows.forEach((g) => (out.get(g.dept) || out.set(g.dept, []).get(g.dept)).push(g.chart));
  return out;
};

// One department's charts for a student, or null when they have none there.
//   { allocation, range (null without allocation), level, assigned, pool, grantIds, match, has(chart) }
// match = a Chart filter; has({ _id, position }) = is this chart theirs (no query).
// Pass `allocation`, `levels` and `grantIds` when already loaded (batch callers).
const deptScope = async (student, deptKey, preload = {}) => {
  const [allocation, levels, grantIds] = await Promise.all([
    'allocation' in preload ? preload.allocation : Allocation.findOne({ student: student._id, dept: deptKey }).select('dept start end level').lean(),
    preload.levels || countLevels([deptKey]),
    preload.grantIds || grantsByDept(student._id, [deptKey]).then((m) => m.get(deptKey) || []),
  ]);
  const pool = allocation ? poolOf(levels, allocation) : (levels[deptKey] || {})[ALL_LEVELS] || 0;
  const scope = allocation ? await allocationScope(allocation, pool) : null;
  if (!scope && !grantIds.length) return null;

  const owned = new Set(grantIds);
  const grantMatch = { dept: deptKey, _id: { $in: grantIds } };
  const match = !scope ? grantMatch : grantIds.length ? { $or: [scope.match, grantMatch] } : scope.match;
  // With bought charts the union is counted (a range may also cover a bought chart).
  const assigned = grantIds.length ? await Chart.countDocuments(match) : scope.assigned;
  return {
    allocation: allocation || null,
    range: scope ? scope.range : null,
    level: scope ? scope.level : ALL_LEVELS,
    assigned,
    pool,
    grantIds,
    match,
    has: (c) => owned.has(c._id) || Boolean(scope && scope.has(c)),
  };
};

// Every department a student has charts in, each with its scope (batched: one query per source).
const studentScopes = async (student) => {
  const [allocations, grants] = await Promise.all([
    Allocation.find({ student: student._id }).select('dept start end level').lean(),
    grantsByDept(student._id),
  ]);
  const allocOf = new Map(allocations.map((a) => [a.dept, a]));
  const depts = [...new Set([...allocOf.keys(), ...grants.keys()])];
  if (!depts.length) return [];
  const levels = await countLevels(depts);
  const scopes = await Promise.all(
    depts.map(async (dept) => ({ dept, scope: await deptScope(student, dept, { allocation: allocOf.get(dept) || null, levels, grantIds: grants.get(dept) || [] }) }))
  );
  return scopes.filter((s) => s.scope);
};

// May this student open this chart ({ _id, dept, position, difficulty })? Without loading a scope.
const canOpenChart = async (student, chart) => {
  const allocation = await Allocation.findOne({ student: student._id, dept: chart.dept }).select('start end level').lean();
  if (await inAllocation(allocation, chart)) return true;
  return Boolean(await ChartGrant.exists({ student: student._id, chart: chart._id }));
};

// Departments each student has charts in (allocations + bought charts): Map(studentId -> Set(dept)).
const departmentsOf = async (studentIds) => {
  const [allocations, grants] = await Promise.all([
    Allocation.find({ student: { $in: studentIds } }).select('student dept').lean(),
    ChartGrant.aggregate([{ $match: { student: { $in: studentIds } } }, { $group: { _id: { student: '$student', dept: '$dept' } } }]),
  ]);
  const out = new Map();
  const add = (student, dept) => {
    const k = String(student);
    (out.get(k) || out.set(k, new Set()).get(k)).add(dept);
  };
  allocations.forEach((a) => add(a.student, a.dept));
  grants.forEach((g) => add(g._id.student, g._id.dept));
  return out;
};

// Students who have charts in a department (either source).
const studentsInDept = async (dept, studentIds) => {
  const filter = { dept, ...(studentIds ? { student: { $in: studentIds } } : {}) };
  const [a, g] = await Promise.all([Allocation.distinct('student', filter), ChartGrant.distinct('student', filter)]);
  return [...new Map([...a, ...g].map((id) => [String(id), id])).values()];
};

module.exports = { grantsByDept, deptScope, studentScopes, canOpenChart, departmentsOf, studentsInDept };
