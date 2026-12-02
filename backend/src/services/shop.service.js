const { Chart, ChartGrant, Department } = require('../models');
const { DIFFICULTIES } = require('../models/chart.model');
const { SHOP } = require('../config/payments');
const { WORK_TYPES } = require('../config/workQueue');
const { encounterProfile } = require('../config/encounter');
const { deptScope, studentScopes } = require('./chartAccess.service');
const pricingService = require('./pricing.service');
const razorpayService = require('./razorpay.service');

// ---------- Chart store (student) ----------
// Browse charts by department and difficulty, and price a cart. A student only ever sees the
// preview fields (config SHOP.previewFields): never the record, title, patient or answer key.
// Prices always come from the server; a cart is re-priced here before every order.

const PREVIEW_SELECT = '_id dept deptName difficulty workType encounterType billingType position';

// Why a chart can't go in this student's cart, or null when it can.
const PROBLEM = Object.freeze({ OWNED: 'owned', ALLOCATED: 'allocated', UNAVAILABLE: 'unavailable', NO_PRICE: 'noPrice' });

const activeDepartments = async (keys) =>
  Department.find({ isActive: true, ...(keys ? { _id: { $in: keys } } : {}) })
    .select('name icon group elements order')
    .sort({ order: 1, _id: 1 })
    .lean();

// The store's settings for the frontend (formatting, limits, wording, whether checkout works).
const storeSettings = () => ({
  enabled: razorpayService.isEnabled(),
  currency: SHOP.currency,
  minorUnits: SHOP.minorUnits,
  locale: SHOP.locale,
  maxCartItems: SHOP.maxCartItems,
  messages: SHOP.messages,
});

// One chart as the store shows it, with its price and whether this student can buy it.
const previewOf = (c, department, price, problem) => ({
  id: c._id,
  dept: c.dept,
  deptName: c.deptName || department.name,
  difficulty: c.difficulty,
  workType: c.workType || WORK_TYPES.CODE,
  encounterType: encounterProfile(c, department.elements).encounterType,
  amount: price,
  problem,
  message: problem ? SHOP.messages[problem] : '',
});

// For charts on one page: which ones this student owns or already has in a range.
const ownershipOf = async (student, charts) => {
  const ids = charts.map((c) => c._id);
  const depts = [...new Set(charts.map((c) => c.dept))];
  const [owned, scopes] = await Promise.all([
    ChartGrant.find({ student: student._id, chart: { $in: ids } }).distinct('chart'),
    Promise.all(depts.map(async (d) => [d, await deptScope(student, d)])),
  ]);
  const ownedSet = new Set(owned);
  const scopeOf = new Map(scopes);
  return (c) => {
    if (ownedSet.has(c._id)) return PROBLEM.OWNED;
    const s = scopeOf.get(c.dept);
    return s && s.has(c) ? PROBLEM.ALLOCATED : null;
  };
};

// GET /shop/catalog — departments with charts for sale: counts and price per difficulty.
const getCatalog = async () => {
  const [departments, counts, table] = await Promise.all([
    activeDepartments(),
    Chart.aggregate([{ $group: { _id: { dept: '$dept', difficulty: '$difficulty' }, n: { $sum: 1 } } }]),
    pricingService.getPriceTable(),
  ]);
  const countOf = new Map(counts.map((c) => [`${c._id.dept}|${c._id.difficulty}`, c.n]));
  return {
    settings: storeSettings(),
    difficulties: DIFFICULTIES.map((key) => ({ key, label: pricingService.labelOf(key) })),
    departments: departments
      .map((d) => {
        const levels = DIFFICULTIES.map((difficulty) => ({ difficulty, count: countOf.get(`${d._id}|${difficulty}`) || 0, amount: pricingService.priceOf(table, d._id, difficulty) }));
        return { key: d._id, name: d.name, icon: d.icon, group: d.group, total: levels.reduce((n, l) => n + l.count, 0), levels };
      })
      .filter((d) => d.total > 0),
  };
};

// GET /shop/charts — one page of charts (filters: dept, difficulty, workType; `available` hides
// charts the student already has).
const listCharts = async (student, { dept, difficulty, workType, available, page = 1, limit = SHOP.catalog.defaultLimit }) => {
  const departments = await activeDepartments(dept ? [dept] : undefined);
  const deptOf = new Map(departments.map((d) => [d._id, d]));
  const match = { dept: { $in: [...deptOf.keys()] } };
  if (difficulty) match.difficulty = difficulty;
  if (workType) match.workType = workType === WORK_TYPES.CODE ? { $in: [null, WORK_TYPES.CODE] } : workType;
  if (available) {
    const scopes = dept ? [{ scope: await deptScope(student, dept) }].filter((s) => s.scope) : await studentScopes(student);
    if (scopes.length) match.$nor = scopes.map((s) => s.scope.match);
  }

  const [rows, totalResults, table] = await Promise.all([
    Chart.find(match)
      .sort({ dept: 1, position: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .select(PREVIEW_SELECT)
      .lean(),
    Chart.countDocuments(match),
    pricingService.getPriceTable(),
  ]);
  const problemOf = await ownershipOf(student, rows);
  return {
    results: rows.map((c) => {
      const price = pricingService.priceOf(table, c.dept, c.difficulty);
      return previewOf(c, deptOf.get(c.dept), price, problemOf(c) || (price === null ? PROBLEM.NO_PRICE : null));
    }),
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(totalResults / limit)),
    totalResults,
  };
};

// Prices a cart for this student: { items, total, currency, problems }. Used by the cart page and,
// again, by order creation (the browser's own prices are never trusted).
const quoteCart = async (student, chartIds) => {
  const ids = [...new Set(chartIds)];
  const charts = await Chart.find({ _id: { $in: ids } }).select(PREVIEW_SELECT).lean();
  const departments = await activeDepartments([...new Set(charts.map((c) => c.dept))]);
  const deptOf = new Map(departments.map((d) => [d._id, d]));
  const [table, problemOf] = await Promise.all([pricingService.getPriceTable(), ownershipOf(student, charts)]);
  const byId = new Map(charts.map((c) => [c._id, c]));

  const items = ids.map((id) => {
    const c = byId.get(id);
    const department = c && deptOf.get(c.dept);
    if (!c || !department) return { id, problem: PROBLEM.UNAVAILABLE, message: SHOP.messages.unavailable, amount: null };
    const price = pricingService.priceOf(table, c.dept, c.difficulty);
    return previewOf(c, department, price, problemOf(c) || (price === null ? PROBLEM.NO_PRICE : null));
  });
  const ok = items.filter((i) => !i.problem);
  return {
    items,
    total: ok.reduce((n, i) => n + i.amount, 0),
    count: ok.length,
    currency: SHOP.currency,
    problems: items.filter((i) => i.problem).map((i) => ({ id: i.id, problem: i.problem, message: i.message })),
  };
};

module.exports = { getCatalog, listCharts, quoteCart, storeSettings, PROBLEM };
