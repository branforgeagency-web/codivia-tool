const mongoose = require('mongoose');
const { Payment, User } = require('../models');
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
const ApiError = require('../utils/ApiError');
const httpStatus = require('../utils/httpStatus');

// ---------- Package purchases (read-only view of the home app's `home_payments`) ----------

const USER_FIELDS = 'name email phone studentId';
const NEWEST = Object.freeze({ paidAt: -1, createdAt: -1, _id: -1 });
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const asId = (id) => new mongoose.Types.ObjectId(String(id));

const stateOf = (p, now) => {
  if (p.status === PAYMENT_STATUS.REFUNDED) return PURCHASE_STATE.REFUNDED;
  return !p.accessExpiresAt || new Date(p.accessExpiresAt) > now ? PURCHASE_STATE.ACTIVE : PURCHASE_STATE.EXPIRED;
};

// Mongo filter for one derived state (always within PURCHASE_STATUSES).
const stateFilter = (state, now) => {
  if (state === PURCHASE_STATE.REFUNDED) return { status: PAYMENT_STATUS.REFUNDED };
  if (state === PURCHASE_STATE.ACTIVE) return { status: PAYMENT_STATUS.CAPTURED, $or: [{ accessExpiresAt: null }, { accessExpiresAt: { $gt: now } }] };
  if (state === PURCHASE_STATE.EXPIRED) return { status: PAYMENT_STATUS.CAPTURED, accessExpiresAt: { $ne: null, $lte: now } };
  return { status: { $in: PURCHASE_STATUSES } };
};

const DAY = 24 * 60 * 60 * 1000;

const view = (p, now, withUser) => {
  const snap = p.packageSnapshot || {};
  const state = stateOf(p, now);
  const out = {
    id: String(p._id),
    package: { id: p.package ? String(p.package) : null, name: snap.name || '—', dept: snap.dept || '', chartCount: snap.chartCount ?? null, level: snap.level || null, levelLabel: snap.level ? levelLabel(snap.level) : '', accessDays: snap.accessDays ?? null },
    amount: p.amount ?? 0,
    currency: p.currency || PACKAGE_CURRENCY.code,
    method: p.method ? PAYMENT_METHODS[p.method] || p.method : '',
    orderId: p.orderId || '',
    paymentId: p.paymentId || '',
    paidAt: p.paidAt || p.createdAt || null,
    accessExpiresAt: p.accessExpiresAt || null,
    refundedAt: p.refundedAt || null,
    state,
    daysLeft: state === PURCHASE_STATE.ACTIVE && p.accessExpiresAt ? Math.max(0, Math.ceil((new Date(p.accessExpiresAt) - now) / DAY)) : null,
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

// Admin list: search by user name / email, filter by package and state; tab counts follow search + package.
const queryPurchases = async ({ search, packageId, state = 'all', page = 1, limit = PURCHASE_LIMITS.defaultLimit }) => {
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
  return {
    results: docs.map((p) => view(p, now, true)),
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
  const now = new Date();
  const base = { user: asId(userId) };
  const [docs, summary] = await Promise.all([
    Payment.find({ ...base, status: { $in: PURCHASE_STATUSES } }).sort(NEWEST).lean(),
    summarise(base, now),
  ]);
  return {
    results: docs.map((p) => view(p, now, false)),
    statistics: { ...summary.counts, revenue: summary.revenue },
    states: PURCHASE_STATES,
    currency: PACKAGE_CURRENCY,
    text: PURCHASE_TEXT,
  };
};

module.exports = { getMeta, queryPurchases, userPurchases, stateOf };
