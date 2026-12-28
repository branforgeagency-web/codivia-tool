const { ALL_LEVELS, ALLOCATION_LEVELS } = require('./allocations');
const { PACKAGE_DEFAULTS, PACKAGE_LIMITS } = require('./packages');

// Price of one chart per difficulty, for the cart on Buy Charts. Set by the admin on the Packages page.
// A level without a price is not sold one by one.
const PRICE_LEVELS = Object.freeze(ALLOCATION_LEVELS.filter((l) => l.key !== ALL_LEVELS));
const PRICE_LEVEL_KEYS = Object.freeze(PRICE_LEVELS.map((l) => l.key));

const CHART_PRICE_LIMITS = Object.freeze({ price: 100000, accessDays: PACKAGE_LIMITS.accessDays });
const CHART_PRICE_DEFAULTS = Object.freeze({ accessDays: PACKAGE_DEFAULTS.accessDays });

module.exports = { PRICE_LEVELS, PRICE_LEVEL_KEYS, CHART_PRICE_LIMITS, CHART_PRICE_DEFAULTS };
