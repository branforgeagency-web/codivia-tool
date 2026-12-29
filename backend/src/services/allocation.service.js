const { Allocation, Chart, Department, Disease, User } = require('../models');
const { ROLES } = require('../config/roles');
const { USER_STATUS } = require('../config/userStatus');
const ApiError = require('../utils/ApiError');
const httpStatus = require('../utils/httpStatus');
const { escapeRegex } = require('../utils/codeText');
const { ALL_LEVELS, ALLOCATION_LEVELS } = require('../config/allocations');
const { ALL_DISEASES } = require('../config/diseases');
const { diseaseChoices, diseaseKeyOf, diseaseMatch, diseasesByDept, diseaseTest, systemKeyOf } = require('./disease.service');

// Only active, not-deleted students count and can be allocated charts.
const LIVE_STUDENT = Object.freeze({ role: ROLES.STUDENT, status: USER_STATUS.ACTIVE, deletedAt: null });

const fieldError = (field, message) => new ApiError(httpStatus.BAD_REQUEST, message, [{ field, message }]);

// ---------- shared counting (used by the admin Departments and Overview APIs) ----------

// { CARDIO: 600, ... }: charts per department.
const countCharts = async () => {
  const rows = await Chart.aggregate([{ $group: { _id: '$dept', n: { $sum: 1 } } }]);
  return Object.fromEntries(rows.map((r) => [r._id, r.n]));
};

const emptyPools = () => Object.fromEntries(ALLOCATION_LEVELS.map((l) => [l.key, 0]));
const addTo = (pools, level, n) => {
  pools[level] = (pools[level] || 0) + n;
  pools[ALL_LEVELS] += n;
};

// { CARDIO: { all: 600, beginner: 200, moderate: 250, advanced: 150, diseases: { <disease key>: { all, … } } }, ... }:
// charts per department and difficulty, also per disease and per system ('sys:…'). An allocation's pool = poolOf(levels, allocation).
const countLevels = async (depts) => {
  const inSystems = await Disease.find({ system: { $ne: null } }).select('system').lean();
  const systemOf = new Map(inSystems.map((d) => [String(d._id), d.system]));
  const rows = await Chart.aggregate([
    ...(depts ? [{ $match: { dept: { $in: depts } } }] : []),
    { $group: { _id: { dept: '$dept', level: '$difficulty', disease: { $ifNull: ['$disease', null] } }, n: { $sum: 1 } } },
  ]);
  const out = {};
  rows.forEach(({ _id, n }) => {
    const d = (out[_id.dept] ||= { ...emptyPools(), diseases: {} });
    addTo(d, _id.level, n);
    [diseaseKeyOf(_id), systemKeyOf(systemOf.get(String(_id.disease)))].forEach((key) => addTo((d.diseases[key] ||= emptyPools()), _id.level, n));
  });
  return out;
};
// Only the level counts of a department, as sent to the pages: { all, beginner, … }.
const levelPools = (levels, dept) => {
  const { diseases, ...pools } = levels[dept] || emptyPools();
  return pools;
};
const levelOf = (a) => (a && a.level) || ALL_LEVELS;
const diseaseOf = (a) => (a && a.disease) || ALL_DISEASES; // allocations from before diseases = every chart
// The pool an allocation counts in: its department's charts of its disease and level.
const poolOf = (levels, a) => {
  const dept = levels[a.dept] || { diseases: {} };
  const pools = diseaseOf(a) === ALL_DISEASES ? dept : (dept.diseases || {})[diseaseOf(a)];
  return (pools || {})[levelOf(a)] || 0;
};
// Chart filter of an allocation's disease + level, and whether that is the whole department.
const subsetOf = async (a) => ({ ...(await diseaseMatch(diseaseOf(a))), ...(levelOf(a) === ALL_LEVELS ? {} : { difficulty: levelOf(a) }) });
const sameSubset = (a, b) => diseaseOf(a) === diseaseOf(b) && levelOf(a) === levelOf(b);
const isWholeDept = (a) => diseaseOf(a) === ALL_DISEASES && levelOf(a) === ALL_LEVELS;

// The charts one allocation covers: { range, assigned, level, match (Chart filter), has(chart) }, or
// null when its pool is empty. Whole department = charts by position; a disease / level = its charts in pool order.
const allocationScope = async (a, pool) => {
  if (!pool) return null;
  const level = levelOf(a);
  const from = Math.min(a.start, pool);
  const range = { start: from, end: Math.max(from, Math.min(a.end, pool)) };
  const assigned = range.end - range.start + 1;
  if (isWholeDept(a)) {
    return {
      range,
      assigned,
      level,
      match: { dept: a.dept, position: { $gte: range.start, $lte: range.end } },
      has: (c) => c.position >= range.start && c.position <= range.end,
    };
  }
  const ids = (
    await Chart.find({ dept: a.dept, ...(await subsetOf(a)) }).sort({ position: 1 }).skip(range.start - 1).limit(assigned).select('_id').lean()
  ).map((c) => c._id);
  const set = new Set(ids);
  return { range, assigned, level, match: { dept: a.dept, _id: { $in: ids } }, has: (c) => set.has(c._id) };
};

// Is this chart ({ dept, position, difficulty, disease }) inside the allocation? Without loading the whole scope.
const inAllocation = async (a, chart) => {
  if (!a) return false;
  if (isWholeDept(a)) return chart.position >= a.start && chart.position <= a.end;
  if (levelOf(a) !== ALL_LEVELS && chart.difficulty !== levelOf(a)) return false;
  if (!(await diseaseTest(diseaseOf(a)))(chart)) return false;
  const nth = (await Chart.countDocuments({ dept: chart.dept, ...(await subsetOf(a)), position: { $lt: chart.position } })) + 1;
  return nth >= a.start && nth <= a.end;
};

// Charts in a range once it is clamped to the department's pool (the frontend's allocCount).
const rangeCount = (start, end, pool) => {
  if (!pool) return 0;
  const from = Math.min(start, pool);
  const to = Math.max(from, Math.min(end, pool));
  return to - from + 1;
};

// Allocation totals for active students:
//   byDept[dept] = { allocated, students }, plus how many students have any department.
const summarize = async () => {
  const [ids, levels, archived] = await Promise.all([User.find(LIVE_STUDENT).distinct('_id'), countLevels(), Department.archivedIds()]);
  const rows = await Allocation.find({ student: { $in: ids }, dept: { $nin: archived } }).select('student dept start end level disease').lean();
  const byDept = {};
  const assigned = new Set();
  rows.forEach((r) => {
    const count = rangeCount(r.start, r.end, poolOf(levels, r));
    if (!count) return;
    const d = (byDept[r.dept] ||= { allocated: 0, students: 0 });
    d.allocated += count;
    d.students += 1;
    assigned.add(String(r.student));
  });
  return { byDept, assignedStudents: assigned.size, students: ids.length };
};

// ---------- Manage allocation (one department) ----------

// pools = charts per level ({ all, beginner, … }); pool = all of them; diseases = [{ key, name, pools }].
const findDepartment = async (key) => {
  const [dept, levels, diseases] = await Promise.all([Department.findById(key).select('name group isActive').lean(), countLevels([key]), diseasesByDept([key])]);
  if (!dept) throw new ApiError(httpStatus.NOT_FOUND, 'Department not found');
  const pools = levelPools(levels, key);
  return { key: dept._id, name: dept.name, group: dept.group, isActive: dept.isActive, pool: pools[ALL_LEVELS], pools, diseases: diseaseChoices(diseases[key] || [], { pools }) };
};
const diseaseIn = (department, a) => department.diseases.find((d) => d.key === diseaseOf(a));
const rangePool = (department, a) => ((diseaseOf(a) === ALL_DISEASES ? department : diseaseIn(department, a)) || { pools: {} }).pools[levelOf(a)] || 0;
const levelLabel = (level) => (ALLOCATION_LEVELS.find((l) => l.key === level) || ALLOCATION_LEVELS[0]).label;

// "charts", "beginner charts", "beginner Heart Failure charts": what a range counts, for messages.
const rangeWhat = (a, diseases) => {
  const disease = diseaseOf(a) === ALL_DISEASES ? '' : (diseases.find((d) => d.key === diseaseOf(a)) || { name: 'such' }).name;
  return [levelOf(a) === ALL_LEVELS ? '' : levelLabel(levelOf(a)).toLowerCase(), disease, 'charts'].filter(Boolean).join(' ');
};

// A disease of another department has no charts in this one, so it is refused here too.
const checkRange = (department, a) => {
  const { end } = a;
  const pool = rangePool(department, a);
  const what = rangeWhat(a, department.diseases);
  if (!pool) throw new ApiError(httpStatus.BAD_REQUEST, `${department.name} has no ${what} to allocate`);
  if (end > pool) throw fieldError('end', `end must be ${pool} or less (the department has ${pool} ${what})`);
};

const studentView = (s) => ({ id: String(s._id), name: s.name, email: s.email, studentId: s.studentId });

// Other students whose range in this department overlaps [start, end]. Overlaps are allowed
// (two students may share charts), so they are reported, not refused.
// Ranges of different diseases / levels count different charts, so only the same ones are compared.
const overlapsOf = (userId, mine, allocations, students) =>
  allocations
    .filter((a) => String(a.student) !== String(userId) && sameSubset(a, mine) && a.start <= mine.end && a.end >= mine.start && students.has(String(a.student)))
    .map((a) => {
      const s = students.get(String(a.student));
      return { ...studentView(s), from: Math.max(mine.start, a.start), to: Math.min(mine.end, a.end) };
    });

const allocationView = (a, department) =>
  a ? { start: a.start, end: a.end, level: levelOf(a), disease: diseaseOf(a), diseaseName: (diseaseIn(department, a) || {}).name || '', count: rangeCount(a.start, a.end, rangePool(department, a)) } : null;

// Every active student with their range in this department (or null), for the Manage allocation screen.
const queryAllocations = async (deptKey, { search, assigned = 'all', page = 1, limit = 10 }) => {
  const department = await findDepartment(deptKey);
  const [students, allocations] = await Promise.all([
    User.find(LIVE_STUDENT).select('name email studentId').sort({ name: 1, _id: 1 }).lean(),
    Allocation.find({ dept: deptKey }).select('student dept start end level disease').lean(),
  ]);
  const studentById = new Map(students.map((s) => [String(s._id), s]));
  const live = allocations.filter((a) => studentById.has(String(a.student)));
  const byStudent = new Map(live.map((a) => [String(a.student), a]));

  let rows = students;
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i');
    rows = rows.filter((s) => pattern.test(s.name) || pattern.test(s.email) || pattern.test(s.studentId || ''));
  }
  if (assigned !== 'all') rows = rows.filter((s) => byStudent.has(String(s._id)) === (assigned === 'assigned'));

  const allocated = live.reduce((n, a) => n + rangeCount(a.start, a.end, rangePool(department, a)), 0);
  const results = rows.slice((page - 1) * limit, page * limit).map((s) => {
    const a = byStudent.get(String(s._id));
    return {
      student: studentView(s),
      allocation: allocationView(a, department),
      overlaps: a ? overlapsOf(s._id, a, live, studentById) : [],
    };
  });

  return {
    department,
    levels: ALLOCATION_LEVELS,
    summary: { students: students.length, assigned: live.length, unassigned: students.length - live.length, allocated, available: department.pool - allocated },
    results,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(rows.length / limit)),
    totalResults: rows.length,
  };
};

const findLiveStudents = async (ids) => {
  const found = await User.find({ _id: { $in: ids }, ...LIVE_STUDENT }).select('name email studentId').lean();
  return new Map(found.map((s) => [String(s._id), s]));
};

// Give one student charts start..end of this department (replaces any range they had).
const setAllocation = async (deptKey, userId, { start, end, level = ALL_LEVELS, disease = ALL_DISEASES }) => {
  const range = { start, end, level, disease };
  const department = await findDepartment(deptKey);
  checkRange(department, range);
  const students = await findLiveStudents([userId]);
  if (!students.has(String(userId))) throw new ApiError(httpStatus.NOT_FOUND, 'Student not found');

  await Allocation.updateOne({ student: userId, dept: deptKey }, { $set: range }, { upsert: true });

  const others = await Allocation.find({ dept: deptKey, student: { $ne: userId } }).select('student start end level disease').lean();
  const otherStudents = await findLiveStudents(others.map((a) => a.student));
  return {
    department,
    student: studentView(students.get(String(userId))),
    allocation: allocationView(range, department),
    overlaps: overlapsOf(userId, range, others, otherStudents),
  };
};

// Take away a student's access to this department.
const removeAllocation = async (deptKey, userId) => {
  await findDepartment(deptKey);
  const { deletedCount } = await Allocation.deleteOne({ student: userId, dept: deptKey });
  if (!deletedCount) throw new ApiError(httpStatus.NOT_FOUND, 'This student has no allocation in this department');
};

// The Manage allocation form's "Save": many students at once. A range sets it; start/end null removes it.
// Everything is checked first, so either all rows are saved or none.
const saveAllocations = async (deptKey, items) => {
  const department = await findDepartment(deptKey);
  const ids = items.map((i) => i.userId);
  const students = await findLiveStudents(ids);
  const missing = ids.filter((id) => !students.has(id));
  if (missing.length) {
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      'Some students were not found',
      missing.map((id) => ({ field: 'allocations', message: `Student ${id} not found` }))
    );
  }
  items.filter((i) => i.start != null).forEach((i) => checkRange(department, i));

  const ops = items.map((i) =>
    i.start == null
      ? { deleteOne: { filter: { student: i.userId, dept: deptKey } } }
      : { updateOne: { filter: { student: i.userId, dept: deptKey }, update: { $set: { start: i.start, end: i.end, level: levelOf(i), disease: diseaseOf(i) } }, upsert: true } }
  );
  if (ops.length) await Allocation.bulkWrite(ops, { ordered: false });
  return { department, saved: items.filter((i) => i.start != null).length, removed: items.filter((i) => i.start == null).length };
};

module.exports = {
  LIVE_STUDENT,
  countCharts,
  countLevels,
  levelPools,
  poolOf,
  levelOf,
  diseaseOf,
  rangeWhat,
  allocationScope,
  inAllocation,
  rangeCount,
  summarize, queryAllocations, setAllocation, removeAllocation, saveAllocations };
