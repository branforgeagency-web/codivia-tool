const { Coupon, Payment } = require('../models');
const {
  COUPON_DEFAULTS,
  COUPON_FILTERS,
  COUPON_LIMITS,
  COUPON_STATE,
  COUPON_STATES,
  COUPON_TEXT,
  COUPON_TYPES,
} = require('../config/coupons');
const { PACKAGE_CURRENCY } = require('../config/packages');
const { PAYMENT_STATUS } = require('../config/purchases');
const ApiError = require('../utils/ApiError');
const httpStatus = require('../utils/httpStatus');

// ---------- Coupons (admin). The website's server applies them at checkout. ----------

const DUPLICATE_KEY = 11000;
const LIVE = Object.freeze({ deletedAt: null });
const NO_USE = Object.freeze({ uses: 0, discount: 0 });

const notFound = () => new ApiError(httpStatus.NOT_FOUND, 'Coupon not found');
const fieldError = (field, message, status = httpStatus.BAD_REQUEST) => new ApiError(status, message, [{ field, message }]);
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const stateOf = (c, now) => {
  if (!c.isActive) return COUPON_STATE.DISABLED;
  if (c.endsAt && c.endsAt <= now) return COUPON_STATE.EXPIRED;
  return c.startsAt && c.startsAt > now ? COUPON_STATE.SCHEDULED : COUPON_STATE.ACTIVE;
};

// The same rules as stateOf, as a Mongo filter ($and, so it can sit next to a search's $or).
const stateFilter = (state, now) => {
  const ended = { endsAt: { $ne: null, $lte: now } };
  const notEnded = { $or: [{ endsAt: null }, { endsAt: { $gt: now } }] };
  const rules = {
    [COUPON_STATE.DISABLED]: [{ isActive: false }],
    [COUPON_STATE.EXPIRED]: [{ isActive: true }, ended],
    [COUPON_STATE.SCHEDULED]: [{ isActive: true }, notEnded, { startsAt: { $gt: now } }],
    [COUPON_STATE.ACTIVE]: [{ isActive: true }, notEnded, { $or: [{ startsAt: null }, { startsAt: { $lte: now } }] }],
  };
  return rules[state] ? { $and: rules[state] } : {};
};

const view = (c, usage = NO_USE, now = new Date()) => ({
  id: String(c._id),
  code: c.code,
  note: c.note || '',
  type: c.type,
  value: c.value,
  minAmount: c.minAmount ?? null,
  startsAt: c.startsAt || null,
  endsAt: c.endsAt || null,
  maxUses: c.maxUses ?? null,
  maxUsesPerStudent: c.maxUsesPerStudent ?? null,
  isActive: c.isActive,
  state: stateOf(c, now),
  uses: usage.uses,
  discountGiven: usage.discount,
  createdAt: c.createdAt,
});

// Paid orders per coupon: how many, and the rupees taken off.
const usageOf = async (ids) => {
  const rows = ids.length
    ? await Payment.aggregate([
        { $match: { 'coupon.id': { $in: ids }, status: PAYMENT_STATUS.CAPTURED } },
        { $group: { _id: '$coupon.id', uses: { $sum: 1 }, discount: { $sum: '$coupon.discount' } } },
      ])
    : [];
  return new Map(rows.map((r) => [String(r._id), r]));
};

const assertRules = ({ type, value, startsAt, endsAt }) => {
  const { max, unit } = COUPON_TYPES.find((t) => t.key === type);
  if (value > max) throw fieldError('value', `Enter ${max}${unit} or less`);
  if (startsAt && endsAt && new Date(endsAt) <= new Date(startsAt)) throw fieldError('endsAt', 'The end date must be after the start date');
};

const refuseDuplicate = (e) => {
  throw e && e.code === DUPLICATE_KEY ? fieldError('code', COUPON_TEXT.duplicate, httpStatus.CONFLICT) : e;
};

const findCoupon = async (couponId) => {
  const c = await Coupon.findOne({ _id: couponId, ...LIVE }).lean();
  if (!c) throw notFound();
  return c;
};

const getMeta = () => ({
  types: COUPON_TYPES,
  states: COUPON_STATES,
  filters: COUPON_FILTERS,
  limits: COUPON_LIMITS,
  defaults: COUPON_DEFAULTS,
  currency: PACKAGE_CURRENCY,
  text: COUPON_TEXT,
});

const queryCoupons = async ({ state = 'all', search, page = 1, limit = COUPON_LIMITS.defaultLimit }) => {
  const now = new Date();
  const base = { ...LIVE };
  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    base.$or = [{ code: rx }, { note: rx }];
  }
  const filter = { ...base, ...stateFilter(state, now) };
  const [docs, totalResults, counts, totals] = await Promise.all([
    Coupon.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Coupon.countDocuments(filter),
    Promise.all(COUPON_FILTERS.map((f) => Coupon.countDocuments({ ...base, ...stateFilter(f.key, now) }))),
    Payment.aggregate([
      { $match: { 'coupon.id': { $ne: null }, status: PAYMENT_STATUS.CAPTURED } },
      { $group: { _id: null, uses: { $sum: 1 }, discount: { $sum: '$coupon.discount' } } },
    ]),
  ]);
  const usage = await usageOf(docs.map((d) => d._id));
  const filters = COUPON_FILTERS.map((f, i) => ({ ...f, count: counts[i] }));
  const { uses, discount } = totals[0] || NO_USE;
  return {
    results: docs.map((c) => view(c, usage.get(String(c._id)), now)),
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(totalResults / limit)),
    totalResults,
    filters,
    statistics: { ...Object.fromEntries(filters.map((f) => [f.key, f.count])), uses, discountGiven: discount },
  };
};

const createCoupon = async (body, actor) => {
  assertRules(body);
  const c = await Coupon.create({ ...body, createdBy: actor._id, updatedBy: actor._id }).catch(refuseDuplicate);
  return view(c);
};

const updateCoupon = async (couponId, body, actor) => {
  const before = await findCoupon(couponId);
  assertRules({ ...before, ...body });
  const c = await Coupon.findOneAndUpdate({ _id: couponId, ...LIVE }, { ...body, updatedBy: actor._id }, { new: true, runValidators: true })
    .lean()
    .catch(refuseDuplicate);
  if (!c) throw notFound();
  const usage = await usageOf([c._id]);
  return { before: view(before), coupon: view(c, usage.get(String(c._id))) };
};

const setStatus = async (couponId, isActive, actor) => (await updateCoupon(couponId, { isActive }, actor)).coupon;

// Soft delete: old payments still name the coupon.
const deleteCoupon = async (couponId, actor) => {
  const c = await Coupon.findOneAndUpdate({ _id: couponId, ...LIVE }, { deletedAt: new Date(), updatedBy: actor._id }, { new: true }).lean();
  if (!c) throw notFound();
  return view(c);
};

module.exports = { getMeta, queryCoupons, createCoupon, updateCoupon, setStatus, deleteCoupon, stateOf };
