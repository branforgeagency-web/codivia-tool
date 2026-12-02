const { ChartPrice, Department } = require('../models');
const { DIFFICULTIES } = require('../models/chart.model');
const { ALLOCATION_LEVELS } = require('../config/allocations');
const { PRICING, SHOP } = require('../config/payments');
const ApiError = require('../utils/ApiError');
const httpStatus = require('../utils/httpStatus');

// ---------- Chart prices ----------
// One price per difficulty (the default row, dept = null), optionally overridden per department.
// Amounts are integers in paise. A chart with no price (no default and no override) is not for sale.

const labelOf = (difficulty) => (ALLOCATION_LEVELS.find((l) => l.key === difficulty) || { label: difficulty }).label;

// { defaults: { beginner: 4900, ... }, overrides: { CARDIO: { advanced: 9900 } } }
const getPriceTable = async () => {
  const rows = await ChartPrice.find().select('dept difficulty amount').lean();
  const table = { defaults: {}, overrides: {} };
  rows.forEach((r) => {
    if (r.dept) (table.overrides[r.dept] ||= {})[r.difficulty] = r.amount;
    else table.defaults[r.difficulty] = r.amount;
  });
  return table;
};

// The price of a chart of this department + difficulty, or null when it is not for sale.
const priceOf = (table, dept, difficulty) => {
  const override = (table.overrides[dept] || {})[difficulty];
  if (Number.isInteger(override)) return override;
  const base = table.defaults[difficulty];
  return Number.isInteger(base) ? base : null;
};

// Admin Pricing page: the default row + one row per department, a cell per difficulty
// ({ amount, inherited }), plus the currency settings to format them.
const getPricingGrid = async () => {
  const [table, departments] = await Promise.all([getPriceTable(), Department.find().select('name order isActive').sort({ order: 1, _id: 1 }).lean()]);
  const cell = (dept, difficulty) => {
    const own = dept ? (table.overrides[dept] || {})[difficulty] : table.defaults[difficulty];
    return { amount: Number.isInteger(own) ? own : null, effective: dept ? priceOf(table, dept, difficulty) : own ?? null, inherited: Boolean(dept) && !Number.isInteger(own) };
  };
  return {
    currency: SHOP.currency,
    minorUnits: SHOP.minorUnits,
    locale: SHOP.locale,
    maxPrice: SHOP.maxPrice,
    difficulties: DIFFICULTIES.map((key) => ({ key, label: labelOf(key) })),
    rows: [
      { dept: null, name: PRICING.defaultRowLabel, isActive: true, prices: Object.fromEntries(DIFFICULTIES.map((d) => [d, cell(null, d)])) },
      ...departments.map((d) => ({ dept: d._id, name: d.name, isActive: d.isActive, prices: Object.fromEntries(DIFFICULTIES.map((x) => [x, cell(d._id, x)])) })),
    ],
  };
};

// Save the grid: each { dept (null = default), difficulty, amount } — amount null removes that price
// (a department then falls back to the default). Returns the changes for the audit log.
const savePrices = async (prices) => {
  const depts = [...new Set(prices.map((p) => p.dept).filter(Boolean))];
  if (depts.length) {
    const found = await Department.find({ _id: { $in: depts } }).distinct('_id');
    const missing = depts.filter((d) => !found.includes(d));
    if (missing.length) throw new ApiError(httpStatus.BAD_REQUEST, `Unknown department ${missing.join(', ')}`);
  }
  const before = await getPriceTable();
  const old = (p) => (p.dept ? (before.overrides[p.dept] || {})[p.difficulty] : before.defaults[p.difficulty]) ?? null;
  const changed = prices.filter((p) => old(p) !== p.amount);
  if (changed.length) {
    await ChartPrice.bulkWrite(
      changed.map((p) =>
        p.amount === null
          ? { deleteOne: { filter: { dept: p.dept, difficulty: p.difficulty } } }
          : { updateOne: { filter: { dept: p.dept, difficulty: p.difficulty }, update: { $set: { amount: p.amount } }, upsert: true } }
      ),
      { ordered: false }
    );
  }
  return { grid: await getPricingGrid(), changes: changed.map((p) => ({ ...p, from: old(p) })) };
};

module.exports = { getPriceTable, priceOf, getPricingGrid, savePrices, labelOf };
