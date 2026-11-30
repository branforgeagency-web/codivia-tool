const { Allocation, Chart, Department, User } = require('../models');
const { ROLES } = require('../config/roles');
const { USER_STATUS } = require('../config/userStatus');
const ApiError = require('../utils/ApiError');
const httpStatus = require('../utils/httpStatus');
const { escapeRegex } = require('../utils/codeText');
const { ALL_LEVELS, ALLOCATION_LEVELS } = require('../config/allocations');

// Only active, not-deleted students count and can be allocated charts.
const LIVE_STUDENT = Object.freeze({ role: ROLES.STUDENT, status: USER_STATUS.ACTIVE, deletedAt: null });

const fieldError = (field, message) => new ApiError(httpStatus.BAD_REQUEST, message, [{ field, message }]);

// ---------- shared counting (used by the admin Departments and Overview APIs) ----------

// { CARDIO: 600, ... }: charts per department.
const countCharts = async () => {
  const rows = await Chart.aggregate([{ $group: { _id: '$dept', n: { $sum: 1 } } }]);
  return Object.fromEntries(rows.map((r) => [r._id, r.n]));
};

// { CARDIO: { all: 600, beginner: 200, moderate: 250, advanced: 150 }, ... }: charts per department
// and difficulty. An allocation's pool is the count for its level (config/allocations.js).
const countLevels = async (depts) => {
  const rows = await Chart.aggregate([
    ...(depts ? [{ $match: { dept: { $in: depts } } }] : []),
    { $group: { _id: { dept: '$dept', level: '$difficulty' }, n: { $sum: 1 } } },
  ]);
  const out = {};
  rows.forEach(({ _id, n }) => {
    const d = (out[_id.dept] ||= Object.fromEntries(ALLOCATION_LEVELS.map((l) => [l.key, 0])));
    d[_id.level] = (d[_id.level] || 0) + n;
    d[ALL_LEVELS] += n;
  });
  return out;
};
const levelOf = (a) => (a && a.level) || ALL_LEVELS;
// The pool an allocation counts in: its department's charts of its level.
const poolOf = (levels, a) => (levels[a.dept] || {})[levelOf(a)] || 0;

// The charts one allocation covers: { range, assigned, level, match (Chart filter), has(chart) }, or
// null when its pool is empty. 'all' = charts by position; a level = that level's charts in pool order.
const allocationScope = async (a, pool) => {
  if (!pool) return null;
  const level = levelOf(a);
  const from = Math.min(a.start, pool);
  const range = { start: from, end: Math.max(from, Math.min(a.end, pool)) };
  const assigned = range.end - range.start + 1;
  if (level === ALL_LEVELS) {
    return {
      range,
      assigned,
      level,
      match: { dept: a.dept, position: { $gte: range.start, $lte: range.end } },
      has: (c) => c.position >= range.start && c.position <= range.end,
    };
  }
  const ids = (
    await Chart.find({ dept: a.dept, difficulty: level }).sort({ position: 1 }).skip(range.start - 1).limit(assigned).select('_id').lean()
  ).map((c) => c._id);
  const set = new Set(ids);
  return { range, assigned, level, match: { dept: a.dept, _id: { $in: ids } }, has: (c) => set.has(c._id) };
};

// Is this chart ({ dept, position, difficulty }) inside the allocation? Without loading the whole scope.
const inAllocation = async (a, chart) => {
  if (!a) return false;
  const level = levelOf(a);
  if (level === ALL_LEVELS) return chart.position >= a.start && chart.position <= a.end;
  if (chart.difficulty !== level) return false;
  const nth = (await Chart.countDocuments({ dept: chart.dept, difficulty: level, position: { $lt: chart.position } })) + 1;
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
  const [ids, levels] = await Promise.all([User.find(LIVE_STUDENT).distinct('_id'), countLevels()]);
  const rows = await Allocation.find({ student: { $in: ids } }).select('student dept start end level').lean();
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

// pools = charts per level ({ all, beginner, … }); pool = all of them.
const findDepartment = async (key) => {
  const [dept, levels] = await Promise.all([Department.findById(key).select('name group isActive').lean(), countLevels([key])]);
  if (!dept) throw new ApiError(httpStatus.NOT_FOUND, 'Department not found');
  const pools = levels[key] || Object.fromEntries(ALLOCATION_LEVELS.map((l) => [l.key, 0]));
  return { key: dept._id, name: dept.name, group: dept.group, isActive: dept.isActive, pool: pools[ALL_LEVELS], pools };
};
const levelPool = (department, level) => department.pools[level || ALL_LEVELS] || 0;
const levelLabel = (level) => (ALLOCATION_LEVELS.find((l) => l.key === level) || ALLOCATION_LEVELS[0]).label;

const checkRange = (department, start, end, level = ALL_LEVELS) => {
  const pool = levelPool(department, level);
  const what = level === ALL_LEVELS ? 'charts' : `${levelLabel(level).toLowerCase()} charts`;
  if (!pool) throw new ApiError(httpStatus.BAD_REQUEST, `${department.name} has no ${what} to allocate`);
  if (end > pool) throw fieldError('end', `end must be ${pool} or less (the department has ${pool} ${what})`);
};

const studentView = (s) => ({ id: String(s._id), name: s.name, email: s.email, studentId: s.studentId });

// Other students whose range in this department overlaps [start, end]. Overlaps are allowed
// (two students may share charts), so they are reported, not refused.
// Ranges of different levels count different charts, so only the same level is compared.
const overlapsOf = (userId, start, end, allocations, students, level = ALL_LEVELS) =>
  allocations
    .filter((a) => String(a.student) !== String(userId) && levelOf(a) === level && a.start <= end && a.end >= start && students.has(String(a.student)))
    .map((a) => {
      const s = students.get(String(a.student));
      return { ...studentView(s), from: Math.max(start, a.start), to: Math.min(end, a.end) };
    });

const allocationView = (a, department) =>
  a ? { start: a.start, end: a.end, level: levelOf(a), count: rangeCount(a.start, a.end, levelPool(department, levelOf(a))) } : null;

// Every active student with their range in this department (or null), for the Manage allocation screen.
const queryAllocations = async (deptKey, { search, assigned = 'all', page = 1, limit = 10 }) => {
  const department = await findDepartment(deptKey);
  const [students, allocations] = await Promise.all([
    User.find(LIVE_STUDENT).select('name email studentId').sort({ name: 1, _id: 1 }).lean(),
    Allocation.find({ dept: deptKey }).select('student dept start end level').lean(),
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

  const allocated = live.reduce((n, a) => n + rangeCount(a.start, a.end, levelPool(department, levelOf(a))), 0);
  const results = rows.slice((page - 1) * limit, page * limit).map((s) => {
    const a = byStudent.get(String(s._id));
    return {
      student: studentView(s),
      allocation: allocationView(a, department),
      overlaps: a ? overlapsOf(s._id, a.start, a.end, live, studentById, levelOf(a)) : [],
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
const setAllocation = async (deptKey, userId, { start, end, level = ALL_LEVELS }) => {
  const department = await findDepartment(deptKey);
  checkRange(department, start, end, level);
  const students = await findLiveStudents([userId]);
  if (!students.has(String(userId))) throw new ApiError(httpStatus.NOT_FOUND, 'Student not found');

  await Allocation.updateOne({ student: userId, dept: deptKey }, { $set: { start, end, level } }, { upsert: true });

  const others = await Allocation.find({ dept: deptKey, student: { $ne: userId } }).select('student start end level').lean();
  const otherStudents = await findLiveStudents(others.map((a) => a.student));
  return {
    department,
    student: studentView(students.get(String(userId))),
    allocation: allocationView({ start, end, level }, department),
    overlaps: overlapsOf(userId, start, end, others, otherStudents, level),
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
  items.filter((i) => i.start != null).forEach((i) => checkRange(department, i.start, i.end, i.level));

  const ops = items.map((i) =>
    i.start == null
      ? { deleteOne: { filter: { student: i.userId, dept: deptKey } } }
      : { updateOne: { filter: { student: i.userId, dept: deptKey }, update: { $set: { start: i.start, end: i.end, level: i.level || ALL_LEVELS } }, upsert: true } }
  );
  if (ops.length) await Allocation.bulkWrite(ops, { ordered: false });
  return { department, saved: items.filter((i) => i.start != null).length, removed: items.filter((i) => i.start == null).length };
};

module.exports = {
  LIVE_STUDENT,
  countCharts,
  countLevels,
  poolOf,
  levelOf,
  allocationScope,
  inAllocation,
  rangeCount,
  summarize, queryAllocations, setAllocation, removeAllocation, saveAllocations };
