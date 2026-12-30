const mongoose = require('mongoose');
const { Payment, PurchaseGrant, User } = require('../models');
const { expiryOf, EXPIRY_EXPR, daysLeft } = require('../utils/purchaseExpiry');
const { chartsOf, isPicks, syncGrants, syncNewPurchases } = require('./purchaseGrant.service');
const { PACKAGE_CURRENCY, levelLabel } = require('../config/packages');
const {
  PAYMENT_STATUS,
  PURCHASE_STATUSES,
  PURCHASE_STATE,
  PURCHASE_STATES,
  PURCHASE_FILTERS,
  PURCHASE_LIMITS,
  PAYMENT_METHODS,
  PURCHASE_TEXT,
} = require('../config/purchases');
const { BILLING_DEPT, BILLING_PURCHASES } = require('../config/billing');
const ApiError = require('../utils/ApiError');
const httpStatus = require('../utils/httpStatus');

// ---------- Package purchases (read-only view of the home app's `home_payments`) ----------

const USER_FIELDS = 'name email phone studentId';
const NEWEST = Object.freeze({ paidAt: -1, createdAt: -1, _id: -1 });
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const asId = (id) => new mongoose.Types.ObjectId(String(id));

const stateOf = (p, now) => {
  if (p.status === PAYMENT_STATUS.REFUNDED) return PURCHASE_STATE.REFUNDED;
  const ends = expiryOf(p); // saved date, else paid date + access days
  return !ends || ends > now ? PURCHASE_STATE.ACTIVE : PURCHASE_STATE.EXPIRED;
};

// Mongo filter for one derived state (always within PURCHASE_STATUSES).
const stateFilter = (state, now) => {
  if (state === PURCHASE_STATE.REFUNDED) return { status: PAYMENT_STATUS.REFUNDED };
  if (state === PURCHASE_STATE.ACTIVE) return { status: PAYMENT_STATUS.CAPTURED, $expr: { $or: [{ $eq: [EXPIRY_EXPR, null] }, { $gt: [EXPIRY_EXPR, now] }] } };
  if (state === PURCHASE_STATE.EXPIRED) return { status: PAYMENT_STATUS.CAPTURED, $expr: { $and: [{ $ne: [EXPIRY_EXPR, null] }, { $lte: [EXPIRY_EXPR, now] }] } };
  return { status: { $in: PURCHASE_STATUSES } };
};

// grant = the PurchaseGrant made from this payment (which charts it unlocked), if any yet.
const view = (p, now, withUser, grant) => {
  const snap = p.packageSnapshot || {};
  const state = stateOf(p, now);
  const out = {
    id: String(p._id),
    package: { id: p.package ? String(p.package) : null, name: snap.name || '—', dept: snap.dept || '', chartCount: snap.chartCount ?? null, level: snap.level || null, levelLabel: snap.level ? levelLabel(snap.level) : '', accessDays: snap.accessDays ?? null },
    amount: p.amount ?? 0,
    coupon: p.coupon && p.coupon.code ? { code: p.coupon.code, discount: p.coupon.discount || 0 } : null,
    currency: p.currency || PACKAGE_CURRENCY.code,
    method: p.method ? PAYMENT_METHODS[p.method] || p.method : '',
    orderId: p.orderId || '',
    paymentId: p.paymentId || '',
    paidAt: p.paidAt || p.createdAt || null,
    accessExpiresAt: expiryOf(p),
    refundedAt: p.refundedAt || null,
    state,
    daysLeft: state === PURCHASE_STATE.ACTIVE ? daysLeft(expiryOf(p), now) : null,
    charts: grant ? chartsView(grant) : null, // null = not unlocked yet (student hasn't signed in since)
  };
  if (withUser) {
    const u = p.user && typeof p.user === 'object' && p.user.email !== undefined ? p.user : null;
    out.user = u ? { id: String(u._id), name: u.name, email: u.email, phone: u.phone || '', studentId: u.studentId || '' } : { id: p.user ? String(p.user) : null, name: 'Unknown user', email: '', phone: '', studentId: '' };
  }
  return out;
};

// Counts per state + amount paid (refunds excluded) for a base filter.
const summarise = async (base, now) => {
  const [active, expired, refunded, revenue] = await Promise.all([
    Payment.countDocuments({ ...base, ...stateFilter(PURCHASE_STATE.ACTIVE, now) }),
    Payment.countDocuments({ ...base, ...stateFilter(PURCHASE_STATE.EXPIRED, now) }),
    Payment.countDocuments({ ...base, ...stateFilter(PURCHASE_STATE.REFUNDED, now) }),
    Payment.aggregate([{ $match: { ...base, status: PAYMENT_STATUS.CAPTURED } }, { $group: { _id: null, total: { $sum: '$amount' } } }]),
  ]);
  return { counts: { all: active + expired + refunded, active, expired, refunded }, revenue: revenue[0] ? revenue[0].total : 0 };
};

// Packages that appear in purchases (name as bought), for the admin filter.
const purchasedPackages = async () => {
  const rows = await Payment.aggregate([
    { $match: { status: { $in: PURCHASE_STATUSES }, package: { $ne: null } } },
    { $sort: { paidAt: -1 } },
    { $group: { _id: '$package', name: { $first: '$packageSnapshot.name' }, dept: { $first: '$packageSnapshot.dept' } } },
    { $sort: { name: 1 } },
  ]);
  return rows.map((r) => ({ id: String(r._id), name: r.name || String(r._id), dept: r.dept || '' }));
};

const getMeta = async () => ({
  states: PURCHASE_STATES,
  filters: PURCHASE_FILTERS,
  limits: PURCHASE_LIMITS,
  currency: PACKAGE_CURRENCY,
  text: PURCHASE_TEXT,
  packages: await purchasedPackages(),
});

// What a pack unlocked: a balance with the charts chosen per department, or an older pack's fixed set.
const chartsView = (g) => {
  if (!isPicks(g)) return { start: g.start, end: g.end, level: g.level, dept: g.dept };
  const depts = {};
  chartsOf(g).forEach((c) => (depts[c.dept] = (depts[c.dept] || 0) + 1));
  return { picked: chartsOf(g).length, total: g.chartCount, depts: Object.entries(depts).map(([dept, count]) => ({ dept, count })) };
};

// PurchaseGrant per payment id, for the "Charts" column.
const grantsFor = async (docs) => {
  const grants = docs.length ? await PurchaseGrant.find({ payment: { $in: docs.map((d) => d._id) } }).select('payment mode chartCount charts.chart charts.dept dept level start end').lean() : [];
  return new Map(grants.map((g) => [String(g.payment), g]));
};

// Admin list: search by user name / email, filter by package and state; tab counts follow search + package.
const queryPurchases = async ({ search, packageId, state = 'all', page = 1, limit = PURCHASE_LIMITS.defaultLimit }) => {
  await syncNewPurchases();
  const now = new Date();
  const base = {};
  if (packageId) base.package = asId(packageId);
  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    const users = await User.find({ $or: [{ name: rx }, { email: rx }, { studentId: rx }] }).select('_id').lean();
    base.user = { $in: users.map((u) => u._id) };
  }
  const filter = { ...base, ...stateFilter(state, now) };
  const [docs, totalResults, summary] = await Promise.all([
    Payment.find(filter).populate('user', USER_FIELDS).sort(NEWEST).skip((page - 1) * limit).limit(limit).lean(),
    Payment.countDocuments(filter),
    summarise(base, now),
  ]);
  const grantOf = await grantsFor(docs);
  return {
    results: docs.map((p) => view(p, now, true, grantOf.get(String(p._id)))),
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(totalResults / limit)),
    totalResults,
    filters: PURCHASE_FILTERS.map((f) => ({ ...f, count: summary.counts[f.key] || 0 })),
    statistics: { ...summary.counts, revenue: summary.revenue, currency: PACKAGE_CURRENCY },
  };
};

// One user's purchases (admin student panel, and the student's own page). Unpaged: a user has few.
const userPurchases = async (userId) => {
  if (!(await User.exists({ _id: userId }))) throw new ApiError(httpStatus.NOT_FOUND, 'User not found');
  await syncGrants({ _id: asId(userId) }); // unlock anything bought since the last visit
  const now = new Date();
  const base = { user: asId(userId) };
  const [docs, summary] = await Promise.all([
    Payment.find({ ...base, status: { $in: PURCHASE_STATUSES } }).sort(NEWEST).lean(),
    summarise(base, now),
  ]);
  const grantOf = await grantsFor(docs);
  return {
    results: docs.map((p) => view(p, now, false, grantOf.get(String(p._id)))),
    statistics: { ...summary.counts, revenue: summary.revenue },
    states: PURCHASE_STATES,
    currency: PACKAGE_CURRENCY,
    text: PURCHASE_TEXT,
  };
};

// A biller's own page: medical billing packages only, without the coding charts a purchase unlocks.
const billerPurchases = async (userId) => {
  const now = new Date();
  const base = { user: asId(userId), 'packageSnapshot.dept': BILLING_DEPT };
  const [docs, summary] = await Promise.all([
    Payment.find({ ...base, status: { $in: PURCHASE_STATUSES } }).sort(NEWEST).lean(),
    summarise(base, now),
  ]);
  return {
    results: docs.map((p) => view(p, now, false, null)),
    statistics: { ...summary.counts, revenue: summary.revenue },
    states: PURCHASE_STATES,
    currency: PACKAGE_CURRENCY,
    text: { ...PURCHASE_TEXT, ...BILLING_PURCHASES },
  };
};

const myPurchases = (user) => (user.billingAccess ? billerPurchases(user._id) : userPurchases(user._id));

module.exports = { getMeta, queryPurchases, userPurchases, myPurchases, stateOf };
