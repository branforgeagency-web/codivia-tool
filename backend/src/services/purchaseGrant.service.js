const { Allocation, Payment, PurchaseGrant } = require('../models');
const { PAYMENT_STATUS, PURCHASE_STATUSES } = require('../config/purchases');
const { ALL_LEVELS, ALLOCATION_LEVEL_KEYS } = require('../config/allocations');
const { GRANT_STATE, GRANT_STATES, CHART_LOCKS } = require('../config/purchaseGrants');
const { levelLabel } = require('../config/packages');
const { expiryOf, daysLeft } = require('../utils/purchaseExpiry');

// ---------- Purchase grants: home-site purchases → charts the student can open ----------

const DUPLICATE_KEY = 11000;
const keyOf = (dept, level) => `${dept}|${level || ALL_LEVELS}`;
const sameTime = (a, b) => (a ? new Date(a).getTime() : null) === (b ? new Date(b).getTime() : null);
const onlyDuplicates = (e) => e && (e.code === DUPLICATE_KEY || ((e.writeErrors || []).length > 0 && e.writeErrors.every((w) => (w.code ?? (w.err && w.err.code)) === DUPLICATE_KEY)));

const isGrantOpen = (g, now = new Date()) => !g.revokedAt && (!g.expiresAt || new Date(g.expiresAt) > now);

// The set the student picked on the home page (packageSnapshot.chartStart..chartEnd), if valid.
const pickedRange = (snap) => {
  const start = Number(snap.chartStart);
  const end = Number(snap.chartEnd);
  return Number.isInteger(start) && Number.isInteger(end) && start >= 1 && end >= start ? { start, end } : null;
};

// Pure: the grants to create / update for this student's payments. A pack unlocks the set the
// student picked on the home page (chartStart..chartEnd: chart numbers of that level in the
// department, upload order). Buying a set again after it expired re-opens it (drafts and scores
// kept); another set opens only that set. Older purchases without a set take the next
// `chartCount` charts of the level after what the student already has.
const planGrants = ({ student, payments, grants, allocations, now = new Date() }) => {
  const byPayment = new Map(grants.map((g) => [String(g.payment), g]));
  const lastEnd = new Map();
  const bump = (k, end) => lastEnd.set(k, Math.max(lastEnd.get(k) || 0, end));
  allocations.forEach((a) => bump(keyOf(a.dept, a.level), a.end));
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
    if (!dept || !(chartCount >= 1)) return;
    const level = ALLOCATION_LEVEL_KEYS.includes(snap.level) ? snap.level : ALL_LEVELS;
    const picked = pickedRange(snap);
    const start = picked ? picked.start : (lastEnd.get(keyOf(dept, level)) || 0) + 1;
    const end = picked ? picked.end : start + chartCount - 1;
    bump(keyOf(dept, level), end);
    creates.push({ student, payment: p._id, package: p.package || null, name: snap.name || '', dept, level, chartCount: end - start + 1, start, end, paidAt: p.paidAt || p.createdAt || null, expiresAt, revokedAt: null });
  });
  return { creates, updates };
};

// Grants any new captured purchase and keeps expiry / refund in step with the payment. Safe to run
// on every student read: a payment is granted once (unique index), repeat calls change nothing.
const syncGrants = async (student) => {
  const [payments, grants, allocations] = await Promise.all([
    Payment.find({ user: student._id, status: { $in: PURCHASE_STATUSES } })
      .select('status package packageSnapshot paidAt createdAt accessExpiresAt refundedAt')
      .lean(),
    PurchaseGrant.find({ student: student._id }).lean(),
    Allocation.find({ student: student._id }).select('dept end level').lean(),
  ]);
  const { creates, updates } = planGrants({ student: student._id, payments, grants, allocations });
  if (updates.length) {
    await PurchaseGrant.bulkWrite(updates.map(({ id, expiresAt, revokedAt }) => ({ updateOne: { filter: { _id: id }, update: { $set: { expiresAt, revokedAt } } } })), { ordered: false });
  }
  if (creates.length) {
    await PurchaseGrant.insertMany(creates, { ordered: false }).catch((e) => {
      if (!onlyDuplicates(e)) throw e; // another request granted it first
    });
  }
};

const grantsOf = (studentId, dept) => PurchaseGrant.find(dept ? { student: studentId, dept } : { student: studentId }).sort({ paidAt: 1, _id: 1 }).lean();

const grantState = (g, now, available) => {
  if (g.revokedAt) return GRANT_STATE.REFUNDED;
  if (g.expiresAt && new Date(g.expiresAt) <= now) return GRANT_STATE.EXPIRED;
  return available != null && available < g.chartCount ? GRANT_STATE.WAITING : GRANT_STATE.ACTIVE;
};

// One pack as the student / admin sees it. `available` = charts uploaded so far for its range.
const packView = (g, now, available = null) => {
  const state = grantState(g, now, available);
  return {
    id: String(g._id),
    payment: String(g.payment),
    name: g.name,
    dept: g.dept,
    level: g.level,
    levelLabel: levelLabel(g.level),
    chartCount: g.chartCount,
    available,
    range: { start: g.start, end: g.end },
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

module.exports = { planGrants, syncGrants, grantsOf, isGrantOpen, grantState, packView, lockOf };
