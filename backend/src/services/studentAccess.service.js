const { Allocation, Chart } = require('../models');
const { allocationScope, inAllocation, levelOf } = require('./allocation.service');
const { grantsOf, isGrantOpen, packView, lockOf } = require('./purchaseGrant.service');

// ---------- Which charts a student can open in a department ----------
// Sources: the admin allocation (never ends) + purchase grants (end on expiry / refund).
// A chart is open when any open source covers it. Charts only ended packs cover are left out of the
// lists (scores stay on My Progress); access(id) still says why, for a direct link to one.

// A grant's charts. Unlike an allocation, a range past the department's pool is empty (not clamped
// to the last chart): it fills as charts of that level are uploaded.
const grantScope = (g, pool) => (pool >= g.start ? allocationScope({ dept: g.dept, level: g.level, start: g.start, end: Math.min(g.end, pool) }, pool) : null);

/**
 * One department for one student. levels = countLevels() result.
 * → { charts: [{ _id, position }], open: Set, access(id) → null | lock, has(chart), match, packs, range, level, pool, assigned, anyOpen }
 */
const buildAccess = async ({ dept, allocation, grants, levels, now = new Date() }) => {
  const poolFor = (a) => (levels[dept] || {})[levelOf(a)] || 0;
  const sources = await Promise.all([
    ...(allocation ? [allocationScope(allocation, poolFor(allocation)).then((scope) => ({ scope, open: true, admin: true }))] : []),
    ...grants.map(async (g) => ({ scope: await grantScope(g, poolFor(g)), open: isGrantOpen(g, now), g })),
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
  const first = grants[0];
  return {
    charts,
    open,
    access: (id) => locks.get(id) || null,
    has: (c) => ids.has(c._id),
    match: { dept, _id: { $in: [...ids] } },
    packs: grants.map((g) => {
      const s = sources.find((x) => x.g === g);
      return packView(g, now, s && s.scope ? s.scope.assigned : 0);
    }),
    // Kept for the old card / route shape: the admin range, else the first pack's.
    range: admin && admin.scope ? admin.scope.range : first ? { start: first.start, end: first.end } : null,
    level: allocation ? levelOf(allocation) : first ? first.level : undefined,
    pool: allocation ? poolFor(allocation) : first ? poolFor(first) : 0,
    assigned: charts.length,
    anyOpen: sources.some((s) => s.open),
  };
};

// Can the student work on this chart ({ _id, dept, position, difficulty })?
// → { open: true } | lock (ended pack) | null (not theirs).
const chartAccess = async (student, chart) => {
  const [allocation, grants] = await Promise.all([
    Allocation.findOne({ student: student._id, dept: chart.dept }).select('dept start end level').lean(),
    grantsOf(student._id, chart.dept),
  ]);
  if (allocation && (await inAllocation(allocation, chart))) return { open: true };
  const now = new Date();
  const ended = [];
  for (const g of grants) {
    if (!(await inAllocation(g, chart))) continue;
    if (isGrantOpen(g, now)) return { open: true };
    ended.push(g);
  }
  return ended.length ? lockOf(ended) : null;
};

module.exports = { buildAccess, chartAccess, grantScope };
