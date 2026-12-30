const { Allocation, ChartResult, Department, PurchaseGrant, User } = require('../models');
const { LISTED_DEPARTMENT, OPEN_DEPARTMENT } = require('../config/departments');
const { STUDENT_STATUS_FILTERS, BULK_ALLOCATION } = require('../config/adminStudents');
const ApiError = require('../utils/ApiError');
const httpStatus = require('../utils/httpStatus');
const { escapeRegex } = require('../utils/codeText');
const { LIVE_STUDENT, countCharts, countLevels, diseaseOf, levelPools, poolOf, levelOf, rangeCount, rangeWhat } = require('./allocation.service');
const { ALL_LEVELS, ALLOCATION_LEVELS } = require('../config/allocations');
const { ALL_DISEASES, GENERAL, NO_DISEASE } = require('../config/diseases');
const { chartDiseases, diseaseChoices, diseaseNames, diseasesByDept } = require('./disease.service');
const { balanceOf, chartsOf, grantsOf, isGrantOpen, syncGrants, syncNewPurchases } = require('./purchaseGrant.service');
const userService = require('./user.service');
const { ROLES } = require('../config/roles');
const { USER_STATUS } = require('../config/userStatus');

// Students the admin manages: every account not deleted, including disabled ones (so they can be
// enabled again). LIVE_STUDENT (active only) is still used for allocation overlaps and bulk allocate.
const LISTED_STUDENT = Object.freeze({ role: ROLES.STUDENT, deletedAt: null });
const STUDENT_FIELDS = 'name email phone organization studentId status billingAccess createdAt lastLoginAt';

// ---------- Admin Students page ----------

const fieldError = (field, message) => new ApiError(httpStatus.BAD_REQUEST, message, [{ field, message }]);
const notFound = () => new ApiError(httpStatus.NOT_FOUND, 'Student not found');
const average = (sum, n) => (n ? Math.round(sum / n) : null);

// Allocations as the frontend's `depts` map: { DEPT: { start, end, level, disease, diseaseName } }.
const deptsMap = (rows, names) => Object.fromEntries(rows.map((a) => [a.dept, { start: a.start, end: a.end, level: levelOf(a), disease: diseaseOf(a), diseaseName: diseaseLabel(a, names) }]));
// The disease an allocation is for, by name; '' = every chart.
const diseaseLabel = (a, names) => (diseaseOf(a) === ALL_DISEASES ? '' : diseaseOf(a) === NO_DISEASE ? GENERAL.name : names.get(diseaseOf(a)) || '');
const allocationDiseases = (rows) => diseaseNames(rows.map(diseaseOf).filter((key) => key !== ALL_DISEASES && key !== NO_DISEASE));

const groupBy = (rows, key) => {
  const m = new Map();
  rows.forEach((r) => {
    const k = String(r[key]);
    if (!m.has(k)) m.set(k, []);
    m.get(k).push(r);
  });
  return m;
};

const findStudent = async (userId) => {
  const s = await User.findOne({ _id: userId, ...LISTED_STUDENT }).select(STUDENT_FIELDS).lean();
  if (!s) throw notFound();
  return s;
};

const studentView = (s) => ({
  uid: String(s._id),
  id: s.studentId || String(s._id),
  name: s.name || s.email,
  email: s.email,
  phone: s.phone || '',
  organization: s.organization || '',
  billingAccess: Boolean(s.billingAccess),
  accountStatus: s.status === USER_STATUS.DISABLED ? USER_STATUS.DISABLED : USER_STATUS.ACTIVE,
  createdAt: s.createdAt,
  lastLoginAt: s.lastLoginAt,
});

// Every student (active or disabled) as a card: allocated departments (with progress) + overall progress + status.
// Worked out from aggregates, so the full score history is never loaded for the list.
const buildCards = async () => {
  const students = await User.find(LISTED_STUDENT).select(STUDENT_FIELDS).sort({ name: 1, _id: 1 }).lean();
  const ids = students.map((s) => s._id);
  await syncNewPurchases();
  const [allocations, grants, scores, levels, departments] = await Promise.all([
    Allocation.find({ student: { $in: ids } }).select('student dept start end level disease').lean(),
    PurchaseGrant.find({ student: { $in: ids } }).select('student free mode chartCount charts.dept expiresAt revokedAt').lean(),
    ChartResult.aggregate([
      { $match: { student: { $in: ids } } },
      { $group: { _id: { student: '$student', dept: '$dept' }, n: { $sum: 1 }, scored: { $sum: { $cond: [{ $gte: ['$accuracy', 0] }, 1, 0] } }, sum: { $sum: '$accuracy' } } }, // scored: accuracy null = not scored yet
    ]),
    countLevels(),
    Department.find(LISTED_DEPARTMENT).select('name order').lean(),
  ]);
  const nameOf = new Map(departments.map((d) => [d._id, d.name]));
  const orderOf = new Map(departments.map((d) => [d._id, d.order]));
  const diseases = await allocationDiseases(allocations);
  const allocBy = groupBy(allocations, 'student');
  const grantsBy = groupBy(grants, 'student');
  const now = new Date();
  const scoresBy = groupBy(scores.map((s) => ({ ...s._id, n: s.n, scored: s.scored, sum: s.sum })), 'student');

  return students.map((s) => {
    const myScores = scoresBy.get(String(s._id)) || [];
    const workedIn = Object.fromEntries(myScores.map((x) => [x.dept, x.n]));
    const depts = (allocBy.get(String(s._id)) || [])
      .filter((a) => nameOf.has(a.dept) && poolOf(levels, a) > 0)
      .sort((a, b) => (orderOf.get(a.dept) ?? 999) - (orderOf.get(b.dept) ?? 999))
      .map((a) => {
        const pool = poolOf(levels, a);
        const assigned = rangeCount(a.start, a.end, pool);
        const worked = workedIn[a.dept] || 0;
        return {
          key: a.dept,
          name: nameOf.get(a.dept) || a.dept,
          start: a.start,
          end: Math.min(a.end, pool),
          level: levelOf(a),
          diseaseName: diseaseLabel(a, diseases),
          assigned,
          worked,
          complete: assigned > 0 && worked >= assigned,
        };
      });
    // Bought and free charts the student chose (open packs): added to the department's card, or a card of their own.
    const packs = grantsBy.get(String(s._id)) || [];
    const own = {};
    packs.filter((g) => isGrantOpen(g, now)).forEach((g) =>
      chartsOf(g).forEach((c) => {
        own[c.dept] = own[c.dept] || { bought: 0, free: 0 };
        own[c.dept][g.free ? 'free' : 'bought'] += 1;
      })
    );
    Object.entries(own).filter(([key]) => nameOf.has(key)).forEach(([key, n]) => {
      let d = depts.find((x) => x.key === key);
      if (!d) {
        d = { key, name: nameOf.get(key) || key, start: null, end: null, level: ALL_LEVELS, assigned: 0, worked: workedIn[key] || 0 };
        depts.push(d);
      }
      Object.assign(d, n);
      d.assigned += n.bought + n.free;
      d.complete = d.worked >= d.assigned;
    });
    const balance = balanceOf(packs, now);
    const worked = myScores.reduce((n, x) => n + x.n, 0);
    const progress = {
      worked,
      allocated: depts.reduce((n, d) => n + d.assigned, 0),
      avg: average(myScores.reduce((n, x) => n + x.sum, 0), myScores.reduce((n, x) => n + x.scored, 0)),
    };
    const view = studentView(s);
    const status = view.accountStatus === USER_STATUS.DISABLED ? 'disabled' : !depts.length && balance.total === balance.free ? 'unallocated' : worked > 0 ? 'active' : 'idle';
    return { ...view, status, progress, departments: depts, balance };
  });
};

// Students page: cards (search + status filter + pages), the stat tiles and the filter tab counts.
// Statistics and tab counts cover every student; search, status and page only change `results`.
const queryStudents = async ({ search, status = 'all', page = 1, limit = 10 }) => {
  const all = await buildCards();
  const term = (search || '').toLowerCase();
  const searched = term ? all.filter((s) => `${s.name} ${s.id} ${s.email} ${s.phone} ${s.organization}`.toLowerCase().includes(term)) : all;
  const matched = status === 'all' ? searched : searched.filter((s) => s.status === status);
  const countOf = (key) => (key === 'all' ? all.length : all.filter((s) => s.status === key).length);

  return {
    results: matched.slice((page - 1) * limit, page * limit),
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(matched.length / limit)),
    totalResults: matched.length,
    filters: STUDENT_STATUS_FILTERS.map((f) => ({ ...f, count: countOf(f.key) })),
    statistics: {
      students: all.length,
      active: countOf('active'),
      worked: all.reduce((n, s) => n + s.progress.worked, 0),
      allocated: all.reduce((n, s) => n + s.progress.allocated, 0),
      unallocated: countOf('unallocated'),
      disabled: countOf('disabled'),
    },
  };
};

// Performance panel: one student and every saved score ({ chartId: { dept, accuracy, ... } }),
// plus department names for the labels.
const getStudent = async (userId) => {
  const s = await findStudent(userId);
  const [results, departments] = await Promise.all([
    ChartResult.find({ student: s._id }).select(ChartResult.RESULT_LIST_FIELDS).lean(),
    Department.find().select('name').lean(),
  ]);
  const diseases = await chartDiseases(results.map((r) => r.chart));
  return {
    ...studentView(s),
    results: Object.fromEntries(results.map(({ chart, ...saved }) => [chart, { ...saved, diseaseName: diseases.get(chart) || '' }])),
    departmentNames: Object.fromEntries(departments.map((d) => [d._id, d.name])),
  };
};

// Charts of one department in the open packs.
const chosenIn = (grants, dept) => grants.filter((g) => isGrantOpen(g)).reduce((n, g) => n + chartsOf(g).filter((c) => c.dept === dept).length, 0);

// Manage Access form: every active department with charts, this student's range in it, and the
// other students' ranges there (so the form can flag overlaps while typing).
const getStudentAllocations = async (userId) => {
  const s = await findStudent(userId);
  await syncGrants(s);
  const grants = await grantsOf(s._id);
  const [departments, levels, liveIds] = await Promise.all([
    Department.find(OPEN_DEPARTMENT).select('name icon group elements order').sort({ order: 1, _id: 1 }).lean(),
    countLevels(),
    User.find(LIVE_STUDENT).distinct('_id'),
  ]);
  const withCharts = departments.filter((d) => levels[d._id] && levels[d._id][ALL_LEVELS] > 0);
  const keys = withCharts.map((d) => d._id);
  const [allocations, diseases, names] = await Promise.all([
    Allocation.find({ dept: { $in: keys }, student: { $in: liveIds } }).select('student dept start end level disease').lean(),
    diseasesByDept(keys),
    User.find({ _id: { $in: liveIds } }).select('name email').lean(),
  ]);
  const nameOf = new Map(names.map((u) => [String(u._id), u.name || u.email]));
  const byDept = groupBy(allocations, 'dept');

  return {
    student: studentView(s),
    levels: ALLOCATION_LEVELS, // the level choices (config/allocations.js)
    balance: balanceOf(grants), // bought + free charts: { total, picked, left, free }; separate from this allocation
    departments: withCharts.map((d) => {
      const rows = byDept.get(d._id) || [];
      const mine = rows.find((a) => String(a.student) === String(s._id));
      return {
        key: d._id,
        name: d.name,
        icon: d.icon,
        group: d.group,
        elements: d.elements,
        pool: levels[d._id][ALL_LEVELS],
        pools: levelPools(levels, d._id), // charts per level: { all, beginner, moderate, advanced }
        diseases: diseaseChoices(diseases[d._id] || [], { pools: levelPools(levels, d._id) }), // [{ key, name, pools }]
        bought: chosenIn(grants.filter((g) => !g.free), d._id),
        free: chosenIn(grants.filter((g) => g.free), d._id),
        range: mine ? { start: mine.start, end: mine.end, level: levelOf(mine), disease: diseaseOf(mine) } : null,
        others: rows.filter((a) => a !== mine).map((a) => ({ name: nameOf.get(String(a.student)) || '', start: a.start, end: a.end, level: levelOf(a), disease: diseaseOf(a) })),
      };
    }),
  };
};

// Manage Access save: replace one student's whole allocation map. Departments left out lose access.
// Everything is checked first, so either the whole map is saved or nothing is.
const setStudentAllocations = async (userId, depts) => {
  const student = await findStudent(userId);
  const keys = Object.keys(depts);
  const [found, levels, diseases] = await Promise.all([Department.find({ _id: { $in: keys }, ...LISTED_DEPARTMENT }).select('name').lean(), countLevels(keys), diseasesByDept(keys)]);
  const nameOf = new Map(found.map((d) => [d._id, d.name]));
  keys.forEach((k) => {
    if (!nameOf.has(k)) throw fieldError(`depts.${k}`, `Department ${k} not found`);
    const pool = poolOf(levels, { ...depts[k], dept: k });
    const what = rangeWhat(depts[k], diseases[k] || []);
    if (!pool) throw fieldError(`depts.${k}`, `${nameOf.get(k)} has no ${what} to allocate`);
    if (depts[k].end > pool) throw fieldError(`depts.${k}.end`, `${nameOf.get(k)}: end must be ${pool} or less (${pool} ${what})`);
  });

  // Ranges in archived departments are not on the form: they stay as they are.
  const archived = await Department.archivedIds();
  await Allocation.bulkWrite(
    [
      { deleteMany: { filter: { student: student._id, dept: { $nin: [...keys, ...archived] } } } },
      ...keys.map((k) => ({
        updateOne: {
          filter: { student: student._id, dept: k },
          update: { $set: { start: depts[k].start, end: depts[k].end, level: levelOf(depts[k]), disease: diseaseOf(depts[k]) } },
          upsert: true,
        },
      })),
    ],
    { ordered: true }
  );
  const saved = await Allocation.find({ student: student._id }).select('dept start end level disease').lean();
  return { uid: String(student._id), depts: deptsMap(saved, await allocationDiseases(saved)) };
};

// ---------- Bulk allocate starter charts ----------
// Every active student with NO allocation and no open bought pack (the free charts don't count) gets BULK_ALLOCATION.size charts in
// each starter department. Ranges cycle through each pool so students start at different charts.
// Students who already have any allocation are never touched.
const bulkPlan = async () => {
  await syncNewPurchases();
  const [students, allocated, buyers, departments, pools] = await Promise.all([
    User.find(LIVE_STUDENT).select('_id').sort({ name: 1, _id: 1 }).lean(),
    Allocation.distinct('student'),
    PurchaseGrant.find({ free: { $ne: true } }).select('student expiresAt revokedAt').lean(),
    Department.find({ _id: { $in: BULK_ALLOCATION.depts }, ...OPEN_DEPARTMENT }).select('name').lean(),
    countCharts(BULK_ALLOCATION.depts),
  ]);
  const has = new Set([...allocated, ...buyers.filter((g) => isGrantOpen(g)).map((g) => g.student)].map(String));
  const targets = students.filter((s) => !has.has(String(s._id)));
  const depts = BULK_ALLOCATION.depts
    .map((key) => ({ key, name: departments.find((d) => d._id === key)?.name, pool: pools[key] || 0 }))
    .filter((d) => d.name && d.pool > 0);

  const size = BULK_ALLOCATION.size;
  const cursor = Object.fromEntries(depts.map((d) => [d.key, 0]));
  const plan = targets.map((s) => {
    const ranges = {};
    depts.forEach(({ key, pool }) => {
      let start = cursor[key] * size + 1;
      if (start > pool) {
        cursor[key] = 0;
        start = 1;
      }
      const end = Math.min(start + size - 1, pool);
      ranges[key] = { start, end };
      cursor[key] = end >= pool ? 0 : cursor[key] + 1;
    });
    return { student: s._id, ranges };
  });
  return { depts, size, plan, students: students.length };
};

const previewBulkAllocation = async () => {
  const { depts, size, plan, students } = await bulkPlan();
  return {
    departments: depts,
    size,
    targets: plan.length,
    unchanged: students - plan.length,
    example: plan[0]?.ranges || null,
  };
};

const applyBulkAllocation = async () => {
  const { plan, depts, size } = await bulkPlan();
  const ops = plan.flatMap(({ student, ranges }) =>
    Object.entries(ranges).map(([dept, r]) => ({
      updateOne: { filter: { student, dept }, update: { $set: { start: r.start, end: r.end, level: ALL_LEVELS, disease: ALL_DISEASES } }, upsert: true },
    }))
  );
  if (ops.length) await Allocation.bulkWrite(ops, { ordered: false });
  return { allocated: plan.length, depts: depts.map((d) => d.key), size };
};

// Add a student by hand (Students page → Add student). Same account as a self sign-up: the server
// issues the next Student ID (STU-00001…) and stores the password hashed.
const createStudent = async ({ name, email, password }, actor) => {
  const user = await userService.createUser({ name, email, password, role: ROLES.STUDENT }, actor);
  return { student: studentView(user.toObject ? user.toObject() : user) };
};

// Edit a student's name, email or password (Students page → Edit). A new password signs the
// student out everywhere (userService.updateUser revokes their sessions).
const updateStudent = async (userId, updates, actor) => {
  await findStudent(userId);
  const user = await userService.updateUser(userId, updates, actor);
  return { student: studentView(user.toObject ? user.toObject() : user) };
};

// Disable or re-enable a student's account (Students page → Disable / Enable). A disabled student
// can't sign in and is signed out everywhere (userService.updateUser revokes their sessions); their
// scores, allocations and certificates stay, and enabling the account restores access as it was.
const setStudentStatus = async (userId, status, actor) => {
  await findStudent(userId);
  const user = await userService.updateUser(userId, { status }, actor);
  return { student: studentView(user.toObject ? user.toObject() : user) };
};

// Delete a student (soft delete: they can no longer sign in and leave the Students list; their
// scores, allocations and certificates stay in the database for the records).
const deleteStudent = async (userId, actor) => {
  await findStudent(userId);
  await userService.deleteUser(userId, actor);
};

module.exports = {
  createStudent,
  updateStudent,
  deleteStudent,
  setStudentStatus,
  queryStudents,
  getStudent,
  getStudentAllocations,
  setStudentAllocations,
  previewBulkAllocation,
  applyBulkAllocation,
};
