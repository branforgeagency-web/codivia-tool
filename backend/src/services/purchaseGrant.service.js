const { Allocation, Chart, Payment, PurchaseGrant, User } = require('../models');
const { PAYMENT_STATUS, PURCHASE_STATUSES } = require('../config/purchases');
const { ALL_LEVELS, ALLOCATION_LEVEL_KEYS } = require('../config/allocations');
const { ALL_DISEASES } = require('../config/diseases');
const { GRANT_STATE, GRANT_STATES, CHART_LOCKS } = require('../config/purchaseGrants');
const { FREE_CHARTS, GRANT_MODE } = require('../config/chartPicks');
const { ROLES } = require('../config/roles');
const { levelLabel } = require('../config/packages');
const { expiryOf, daysLeft } = require('../utils/purchaseExpiry');
const { purchaseEmails } = require('../email');

// ---------- Purchase grants: home-site purchases → charts the student can open ----------

const DUPLICATE_KEY = 11000;
const keyOf = (dept, level) => `${dept}|${level || ALL_LEVELS}`;
const sameTime = (a, b) => (a ? new Date(a).getTime() : null) === (b ? new Date(b).getTime() : null);
const onlyDuplicates = (e) => e && (e.code === DUPLICATE_KEY || ((e.writeErrors || []).length > 0 && e.writeErrors.every((w) => (w.code ?? (w.err && w.err.code)) === DUPLICATE_KEY)));

const isPicks = (g) => g.mode === GRANT_MODE.PICKS;
const chartsOf = (g) => g.charts || [];
// Departments a pack has charts in (an older pack also names its own, even before charts are uploaded).
const deptsOf = (g) => [...new Set([...chartsOf(g).map((c) => c.dept), ...(g.dept ? [g.dept] : [])])];

const isGrantOpen = (g, now = new Date()) => !g.revokedAt && (!g.expiresAt || new Date(g.expiresAt) > now);

// The set the student picked on the home page (packageSnapshot.chartStart..chartEnd), if valid.
const pickedRange = (snap) => {
  const start = Number(snap.chartStart);
  const end = Number(snap.chartEnd);
  return Number.isInteger(start) && Number.isInteger(end) && start >= 1 && end >= start ? { start, end } : null;
};

// Pure: the grants to create / update for this student's payments. A pack sold without a department is
// a balance: the student chooses its charts later (mode picks, services/chartPick.service.js).
// Packs sold for one department (before 2026-12-28) keep what was bought: the set the student picked
// on the home page (chartStart..chartEnd: chart numbers of that level in the department, upload order). Buying a set again after it expired re-opens it (drafts and scores
// kept); another set opens only that set. Older purchases without a set take the next
// `chartCount` charts of the level after what the student already has.
const planGrants = ({ student, payments, grants, allocations, now = new Date() }) => {
  const byPayment = new Map(grants.map((g) => [String(g.payment), g]));
  const lastEnd = new Map();
  const bump = (k, end) => lastEnd.set(k, Math.max(lastEnd.get(k) || 0, end));
  // An allocation for one disease counts other chart numbers, so it doesn't move a pack's start.
  allocations.filter((a) => (a.disease || ALL_DISEASES) === ALL_DISEASES).forEach((a) => bump(keyOf(a.dept, a.level), a.end));
  grants.forEach((g) => bump(keyOf(g.dept, g.level), g.end));

  const creates = [];
  const updates = [];
  const ordered = [...payments].sort((a, b) => new Date(a.paidAt || a.createdAt || 0) - new Date(b.paidAt || b.createdAt || 0));
  ordered.forEach((p) => {
    const g = byPayment.get(String(p._id));
    const refunded = p.status === PAYMENT_STATUS.REFUNDED;
    const expiresAt = expiryOf(p);
    if (g) {
      const revokedAt = refunded ? p.refundedAt || g.revokedAt || now : null;
      if (!sameTime(g.expiresAt, expiresAt) || !sameTime(g.revokedAt, revokedAt)) updates.push({ id: g._id, expiresAt, revokedAt });
      return;
    }
    if (p.status !== PAYMENT_STATUS.CAPTURED) return; // refunded before it was ever granted
    const snap = p.packageSnapshot || {};
    const dept = String(snap.dept || '').trim().toUpperCase();
    const chartCount = Number(snap.chartCount);
    if (!(chartCount >= 1)) return;
    const base = { student, payment: p._id, package: p.package || null, name: snap.name || '', paidAt: p.paidAt || p.createdAt || null, expiresAt, revokedAt: null };
    if (!dept) {
      creates.push({ ...base, mode: GRANT_MODE.PICKS, chartCount });
      return;
    }
    const level = ALLOCATION_LEVEL_KEYS.includes(snap.level) ? snap.level : ALL_LEVELS;
    const picked = pickedRange(snap);
    const start = picked ? picked.start : (lastEnd.get(keyOf(dept, level)) || 0) + 1;
    const end = picked ? picked.end : start + chartCount - 1;
    bump(keyOf(dept, level), end);
    creates.push({ ...base, mode: GRANT_MODE.RANGE, dept, level, chartCount: end - start + 1, start, end });
  });
  return { creates, updates };
};

// The free charts every student account starts with, once: `payment` (unique) holds the student's own id.
// match = which students; without it every student who has not received them yet.
const giveFreeCharts = async (match = {}) => {
  if (!FREE_CHARTS.count) return;
  const given = match._id ? [] : await PurchaseGrant.distinct('student', { free: true });
  const students = await User.find({ role: ROLES.STUDENT, deletedAt: null, ...(given.length && { _id: { $nin: given } }), ...match }).select('_id').lean();
  if (!students.length) return;
  const rows = students.map(({ _id }) => ({ student: _id, payment: _id, free: true, name: FREE_CHARTS.name, mode: GRANT_MODE.PICKS, chartCount: FREE_CHARTS.count }));
  await PurchaseGrant.insertMany(rows, { ordered: false }).catch((e) => {
    if (!onlyDuplicates(e)) throw e; // another request gave them first
  });
};

// Grants any new captured purchase and keeps expiry / refund in step with the payment. Safe to run
// on every student read: a payment is granted once (unique index), repeat calls change nothing.
const syncGrants = async (student) => {
  const [payments, grants, allocations] = await Promise.all([
    Payment.find({ user: student._id, status: { $in: PURCHASE_STATUSES } })
      .select('status package packageSnapshot paidAt createdAt accessExpiresAt refundedAt')
      .lean(),
    PurchaseGrant.find({ student: student._id }).lean(),
    Allocation.find({ student: student._id }).select('dept end level disease').lean(),
  ]);
  if (!grants.some((g) => g.free)) await giveFreeCharts({ _id: student._id });
  const { creates, updates } = planGrants({ student: student._id, payments, grants, allocations });
  if (updates.length) {
    await PurchaseGrant.bulkWrite(updates.map(({ id, expiresAt, revokedAt }) => ({ updateOne: { filter: { _id: id }, update: { $set: { expiresAt, revokedAt } } } })), { ordered: false });
  }
  if (creates.length) {
    await PurchaseGrant.insertMany(creates, { ordered: false }).catch((e) => {
      if (!onlyDuplicates(e)) throw e; // another request granted it first
    });
    purchaseEmails(student._id); // not awaited, never throws; each purchase is emailed once
  }
};

// Older packs: write down which charts start..end means, once. A pack bought for more charts than the
// department has keeps filling as charts are uploaded.
const pinRange = async (g) => {
  const have = new Set(chartsOf(g).map((c) => c.chart));
  if (isPicks(g) || !g.dept || !g.start || have.size >= g.chartCount) return g;
  const level = g.level || ALL_LEVELS;
  const rows = await Chart.find(level === ALL_LEVELS ? { dept: g.dept } : { dept: g.dept, difficulty: level })
    .sort({ position: 1 })
    .skip(g.start - 1)
    .limit(g.end - g.start + 1)
    .select('_id')
    .lean();
  const add = rows
    .filter((c) => !have.has(c._id))
    .slice(0, g.chartCount - have.size)
    .map((c) => ({ chart: c._id, dept: g.dept, pickedAt: g.paidAt || new Date(), openedAt: null }));
  if (!add.length) return g;
  // Only while nobody else added to it since we read it.
  await PurchaseGrant.updateOne({ _id: g._id, [`charts.${have.size}`]: { $exists: false } }, { $push: { charts: { $each: add } } });
  return { ...g, charts: [...chartsOf(g), ...add] };
};

// The student's packs with their charts, oldest first; with a dept, only packs that reach into it.
const grantsOf = async (studentId, dept) => {
  const rows = await PurchaseGrant.find({ student: studentId }).sort({ paidAt: 1, _id: 1 }).lean();
  const grants = await Promise.all(rows.map(pinRange));
  return dept ? grants.filter((g) => deptsOf(g).includes(dept)) : grants;
};

// Free charts, and purchases of students who haven't opened Codivia since paying (or being refunded), so
// admin pages are right without waiting for the student's next visit.
const syncNewPurchases = async () => {
  await giveFreeCharts();
  const [payments, grants] = await Promise.all([
    Payment.find({ status: { $in: PURCHASE_STATUSES }, 'packageSnapshot.chartCount': { $gte: 1 } }).select('user status').lean(),
    PurchaseGrant.find().select('payment revokedAt').lean(),
  ]);
  const byPayment = new Map(grants.map((g) => [String(g.payment), g]));
  const behind = payments.filter((p) => {
    const g = byPayment.get(String(p._id));
    return p.status === PAYMENT_STATUS.REFUNDED ? g && !g.revokedAt : !g;
  });
  const students = [...new Set(behind.filter((p) => p.user).map((p) => String(p.user)))];
  for (const id of students) await syncGrants({ _id: id });
};

// Call before anything that renumbers a department's charts (delete, move, new difficulty): older packs
// are bought by number, so their charts are written down first and never change.
const pinDepartment = async (dept) => {
  await syncNewPurchases();
  const grants = await PurchaseGrant.find({ dept, mode: { $ne: GRANT_MODE.PICKS } }).lean();
  await Promise.all(grants.map(pinRange));
};

// A chart left the pool: packs get that chart back into their balance.
const dropChart = (chartId) => PurchaseGrant.updateMany({ 'charts.chart': chartId }, { $pull: { charts: { chart: chartId } } });
const moveChart = (chartId, dept) =>
  PurchaseGrant.updateMany({ 'charts.chart': chartId }, { $set: { 'charts.$[c].dept': dept } }, { arrayFilters: [{ 'c.chart': chartId }] });

// Balance over the open packs: { total, picked, left, free } (free = the part of total that was not bought).
const balanceOf = (grants, now = new Date()) => {
  const open = grants.filter((g) => isPicks(g) && isGrantOpen(g, now));
  const total = open.reduce((n, g) => n + g.chartCount, 0);
  const picked = open.reduce((n, g) => n + chartsOf(g).length, 0);
  const free = open.filter((g) => g.free).reduce((n, g) => n + g.chartCount, 0);
  return { total, picked, left: Math.max(0, total - picked), free };
};

const grantState = (g, now, available) => {
  if (g.revokedAt) return GRANT_STATE.REFUNDED;
  if (g.expiresAt && new Date(g.expiresAt) <= now) return GRANT_STATE.EXPIRED;
  return !isPicks(g) && available != null && available < g.chartCount ? GRANT_STATE.WAITING : GRANT_STATE.ACTIVE;
};

// One pack as the student / admin sees it. `available` = charts it unlocks so far; `inDept` = how many
// of them are in the department being shown.
const packView = (g, now, dept = null) => {
  const available = chartsOf(g).length;
  const state = grantState(g, now, available);
  return {
    id: String(g._id),
    payment: String(g.payment),
    name: g.name,
    mode: isPicks(g) ? GRANT_MODE.PICKS : GRANT_MODE.RANGE,
    dept: g.dept || null,
    level: g.level,
    levelLabel: isPicks(g) ? '' : levelLabel(g.level),
    chartCount: g.chartCount,
    available,
    inDept: dept ? chartsOf(g).filter((c) => c.dept === dept).length : available,
    range: isPicks(g) ? null : { start: g.start, end: g.end },
    paidAt: g.paidAt,
    expiresAt: g.expiresAt,
    refundedAt: g.revokedAt,
    daysLeft: state === GRANT_STATE.ACTIVE || state === GRANT_STATE.WAITING ? daysLeft(g.expiresAt, now) : null,
    state,
    ...GRANT_STATES[state],
  };
};

const DATE = { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' };
// Why a chart covered only by ended packs is closed (the pack that ended last).
const lockOf = (ended) => {
  const g = [...ended].sort((a, b) => new Date(b.revokedAt || b.expiresAt) - new Date(a.revokedAt || a.expiresAt))[0];
  const key = g.revokedAt ? GRANT_STATE.REFUNDED : GRANT_STATE.EXPIRED;
  const at = g.revokedAt || g.expiresAt;
  const date = new Date(at).toLocaleDateString('en-IN', DATE);
  return { open: false, key, label: CHART_LOCKS[key].label, hint: CHART_LOCKS[key].hint.replace('{pack}', g.name || 'package').replace('{date}', date), at };
};

module.exports = { giveFreeCharts, isPicks, chartsOf, deptsOf, pinDepartment, dropChart, moveChart, syncNewPurchases, balanceOf, planGrants, syncGrants, grantsOf, isGrantOpen, grantState, packView, lockOf };
