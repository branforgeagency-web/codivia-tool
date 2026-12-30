const { Allocation, Chart, PurchaseGrant } = require('../models');
const { ALL_LEVELS } = require('../config/allocations');
const { allocationScope, diseaseOf, inAllocation, levelOf, poolOf } = require('./allocation.service');
const { chartsOf, deptsOf, grantsOf, isGrantOpen, packView, lockOf } = require('./purchaseGrant.service');

// ---------- Which charts a student can open in a department ----------
// Sources: the admin allocation (never ends) + purchase grants (end on expiry / refund).
// A chart is open when any open source covers it. Charts only ended packs cover are `locked`: never in
// `charts`, `match` or the counts, but listed as locked in My Charts; access(id) says why.

// A pack's charts in one department (kept by chart ID), or null when it has none there.
const grantScope = (g, dept) => {
  const ids = chartsOf(g).filter((c) => c.dept === dept).map((c) => c.chart);
  if (!ids.length) return null;
  const set = new Set(ids);
  return { assigned: ids.length, match: { dept, _id: { $in: ids } }, has: (c) => set.has(c._id) };
};

/**
 * One department for one student. levels = countLevels() result.
 * → { charts: [{ _id, position }], locked: [{ _id, position }], open: Set, access(id) → null | lock, has(chart), match, packs, range, level, pool, assigned, anyOpen }
 */
const buildAccess = async ({ dept, allocation, grants, levels, now = new Date() }) => {
  const poolFor = (a) => poolOf(levels, { ...a, dept });
  const sources = await Promise.all([
    ...(allocation ? [allocationScope(allocation, poolFor(allocation)).then((scope) => ({ scope, open: true, admin: true }))] : []),
    ...grants.map((g) => ({ scope: grantScope(g, dept), open: isGrantOpen(g, now), g })),
  ]);
  const live = sources.filter((s) => s.scope);
  const found = live.length ? await Chart.find({ $or: live.map((s) => s.scope.match) }).select('_id position').sort({ position: 1 }).lean() : [];

  const locks = new Map();
  const charts = found.filter((c) => {
    const hits = live.filter((s) => s.scope.has(c));
    if (hits.some((s) => s.open)) return true;
    locks.set(c._id, lockOf(hits.map((s) => s.g)));
    return false;
  });
  const ids = new Set(charts.map((c) => c._id));
  const open = ids;
  const admin = sources.find((s) => s.admin);
  return {
    charts,
    locked: found.filter((c) => locks.has(c._id)),
    open,
    access: (id) => locks.get(id) || null,
    has: (c) => ids.has(c._id),
    match: { dept, _id: { $in: [...ids] } },
    packs: grants.map((g) => packView(g, now, dept)),
    // The admin's range, when that is all the student has here; bought charts have no range.
    range: admin && admin.scope && !grants.length ? admin.scope.range : null,
    level: allocation ? levelOf(allocation) : undefined,
    disease: allocation ? diseaseOf(allocation) : undefined,
    pool: allocation ? poolFor(allocation) : (levels[dept] || {})[ALL_LEVELS] || 0,
    assigned: charts.length,
    anyOpen: sources.some((s) => s.open),
  };
};

// Can the student work on this chart ({ _id, dept, position, difficulty, disease })?
// → { open: true } | lock (ended pack) | null (not theirs).
const chartAccess = async (student, chart) => {
  const [allocation, grants] = await Promise.all([
    Allocation.findOne({ student: student._id, dept: chart.dept }).select('dept start end level disease').lean(),
    grantsOf(student._id, chart.dept),
  ]);
  if (allocation && (await inAllocation(allocation, chart))) return { open: true };
  const now = new Date();
  const ended = [];
  for (const g of grants) {
    if (!chartsOf(g).some((c) => c.chart === chart._id)) continue;
    if (isGrantOpen(g, now)) return { open: true };
    ended.push(g);
  }
  return ended.length ? lockOf(ended) : null;
};

// Students who have charts per department, from the admin allocation or a pack (also an ended one: its
// submitted charts can still be audited). Returns Map dept -> Set of student ids (strings).
const studentsByDept = async (studentIds, dept) => {
  const [allocations, grants] = await Promise.all([
    Allocation.find({ student: { $in: studentIds }, ...(dept ? { dept } : {}) }).select('student dept').lean(),
    PurchaseGrant.find({ student: { $in: studentIds }, ...(dept ? { $or: [{ dept }, { 'charts.dept': dept }] } : {}) }).select('student dept charts.dept').lean(),
  ]);
  const out = new Map();
  const add = (key, student) => {
    if (!out.has(key)) out.set(key, new Set());
    out.get(key).add(String(student));
  };
  allocations.forEach((a) => add(a.dept, a.student));
  grants.forEach((g) => deptsOf(g).forEach((key) => add(key, g.student)));
  return out;
};

module.exports = { buildAccess, chartAccess, grantScope, studentsByDept };
