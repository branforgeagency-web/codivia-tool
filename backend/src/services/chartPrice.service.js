const { ChartPrice } = require('../models');
const { PRICE_LEVELS, CHART_PRICE_LIMITS, CHART_PRICE_DEFAULTS } = require('../config/chartPrices');
const { PACKAGE_CURRENCY } = require('../config/packages');

// ---------- Price of one chart per difficulty ----------

const ONLY = Object.freeze({ _id: 'default' });

const view = (doc) => ({
  prices: Object.fromEntries(PRICE_LEVELS.map((l) => [l.key, doc?.prices?.[l.key] ?? null])),
  accessDays: doc?.accessDays || CHART_PRICE_DEFAULTS.accessDays,
  levels: PRICE_LEVELS,
  limits: CHART_PRICE_LIMITS,
  currency: PACKAGE_CURRENCY,
});

const getChartPrices = async () => view(await ChartPrice.findOne(ONLY).lean());

const setChartPrices = async ({ prices, accessDays }, actor) => {
  const before = await getChartPrices();
  const doc = await ChartPrice.findOneAndUpdate(ONLY, { prices, accessDays, updatedBy: actor._id }, { new: true, upsert: true, runValidators: true }).lean();
  return { before, after: view(doc) };
};

module.exports = { getChartPrices, setChartPrices };
