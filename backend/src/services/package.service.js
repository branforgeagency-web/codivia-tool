const { Package } = require('../models');
const {
  PACKAGE_STATUS,
  PACKAGE_FILTERS,
  PACKAGE_LIMITS,
  PACKAGE_CURRENCY,
  PACKAGE_DEFAULTS,
  PACKAGE_BADGES,
  PACKAGE_STATUSES,
  PACKAGE_SORTS,
} = require('../config/packages');
const ApiError = require('../utils/ApiError');
const httpStatus = require('../utils/httpStatus');

// ---------- Chart packages (admin /admin/packages, public /packages) ----------
// A package is a number of charts. Packages saved before 2026-12-28 may still hold a dept / level in the DB: ignored.

const LIVE = Object.freeze({ deletedAt: null });
const ON_SALE = Object.freeze({ ...LIVE, status: PACKAGE_STATUS.ACTIVE });
const PUBLIC_FIELDS = 'name badge chartCount price mrp description highlightNote features accessDays ctaLabel footnote featured';
const BY_PRICE = Object.freeze({ price: 1, chartCount: 1, _id: 1 });

const notFound = () => new ApiError(httpStatus.NOT_FOUND, 'Package not found');
const fieldError = (field, message) => new ApiError(httpStatus.BAD_REQUEST, message, [{ field, message }]);
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');


// Same shape for admin and public; `discountPercent` is derived, never stored.
const view = (p, admin = false) => {
  const out = {
    id: String(p._id),
    name: p.name,
    badge: p.badge,
    chartCount: p.chartCount,
    price: p.price,
    mrp: p.mrp,
    discountPercent: p.mrp > p.price ? Math.round(((p.mrp - p.price) / p.mrp) * 100) : 0,
    description: p.description,
    highlightNote: p.highlightNote,
    features: p.features || [],
    accessDays: p.accessDays,
    ctaLabel: p.ctaLabel,
    footnote: p.footnote,
    featured: !!p.featured,
  };
  if (admin) Object.assign(out, { status: p.status, createdAt: p.createdAt, updatedAt: p.updatedAt });
  return out;
};


const assertMrp = ({ price, mrp }) => {
  if (mrp != null && mrp <= price) throw fieldError('mrp', 'Original price must be higher than the selling price');
};

const findPackage = async (packageId) => {
  const p = await Package.findOne({ _id: packageId, ...LIVE }).lean();
  if (!p) throw notFound();
  return p;
};

// Options for the admin form, so nothing is hard-coded in React.
const getMeta = () => ({
  statuses: PACKAGE_STATUSES,
  filters: PACKAGE_FILTERS,
  sorts: PACKAGE_SORTS,
  limits: PACKAGE_LIMITS,
  currency: PACKAGE_CURRENCY,
  defaults: PACKAGE_DEFAULTS,
  badges: PACKAGE_BADGES,
});

// Admin list: filter tabs + statistics cover every package; status / search / sort / page change `results`.
const queryPackages = async ({ status = 'all', search, sortBy = 'price', order = 'asc', page = 1, limit = PACKAGE_LIMITS.defaultLimit }) => {
  const filter = { ...LIVE };
  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ name: rx }, { badge: rx }, { description: rx }];
  }
  const listFilter = status === 'all' ? filter : { ...filter, status };
  const dir = order === 'asc' ? 1 : -1;

  const [docs, totalResults, counts] = await Promise.all([
    Package.find(listFilter)
      .sort({ [sortBy]: dir, ...BY_PRICE, [sortBy]: dir }) // first by the chosen field, then price
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Package.countDocuments(listFilter),
    Package.aggregate([{ $match: LIVE }, { $group: { _id: '$status', n: { $sum: 1 }, charts: { $sum: '$chartCount' } } }]),
  ]);
  const byStatus = Object.fromEntries(counts.map((c) => [c._id, c]));
  const n = (s) => (byStatus[s] ? byStatus[s].n : 0);
  const total = counts.reduce((sum, c) => sum + c.n, 0);

  return {
    results: docs.map((p) => view(p, true)),
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(totalResults / limit)),
    totalResults,
    filters: PACKAGE_FILTERS.map((f) => ({ ...f, count: f.key === 'all' ? total : n(f.key) })),
    statistics: {
      packages: total,
      active: n(PACKAGE_STATUS.ACTIVE),
      disabled: n(PACKAGE_STATUS.DISABLED),
      activeCharts: byStatus[PACKAGE_STATUS.ACTIVE] ? byStatus[PACKAGE_STATUS.ACTIVE].charts : 0,
    },
  };
};

const getPackage = async (packageId) => view(await findPackage(packageId), true);

const createPackage = async (body, actor) => {
  assertMrp(body);
  const p = await Package.create({ ...body, createdBy: actor._id, updatedBy: actor._id });
  return view(p.toObject(), true);
};

const updatePackage = async (packageId, body, actor) => {
  const before = await findPackage(packageId);

  assertMrp({ price: body.price ?? before.price, mrp: body.mrp !== undefined ? body.mrp : before.mrp });
  const p = await Package.findOneAndUpdate({ _id: packageId, ...LIVE }, { ...body, updatedBy: actor._id }, { new: true, runValidators: true }).lean();
  if (!p) throw notFound();
  return { before: view(before, true), package: view(p, true) };
};

const setStatus = async (packageId, status, actor) => {
  const p = await Package.findOneAndUpdate({ _id: packageId, ...LIVE }, { status, updatedBy: actor._id }, { new: true }).lean();
  if (!p) throw notFound();
  return view(p, true);
};

// Soft delete: hidden everywhere, kept in the database.
const deletePackage = async (packageId, actor) => {
  const p = await Package.findOneAndUpdate({ _id: packageId, ...LIVE }, { deletedAt: new Date(), deletedBy: actor._id, updatedBy: actor._id }, { new: true }).lean();
  if (!p) throw notFound();
  return p;
};

// All active packages, cheapest first (home page and the Buy Charts page). Not paged: a handful of cards.
const getPublicPackages = async () => {
  const docs = await Package.find(ON_SALE).select(PUBLIC_FIELDS).sort(BY_PRICE).limit(PACKAGE_LIMITS.publicMax).lean();
  return { results: docs.map((p) => view(p)), totalResults: docs.length, currency: PACKAGE_CURRENCY };
};

module.exports = {
  getMeta,
  queryPackages,
  getPackage,
  createPackage,
  updatePackage,
  setStatus,
  deletePackage,
  getPublicPackages,
};
