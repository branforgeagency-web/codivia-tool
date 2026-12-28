const { PACKAGE_CURRENCY, PACKAGE_LIMITS } = require('./packages');

// Coupon codes (admin /admin/coupons): entered when buying a package or charts, on the website and on
// Buy Charts. This app only creates them; the website's server checks and applies them at checkout
// (codivia-home server/services/couponService.js), so both places follow the same rules.

const COUPON_TYPE = Object.freeze({ PERCENT: 'percent', AMOUNT: 'amount' });
const COUPON_TYPES = Object.freeze([
  { key: COUPON_TYPE.PERCENT, label: 'Percent off', unit: '%', max: 100 },
  { key: COUPON_TYPE.AMOUNT, label: 'Amount off', unit: PACKAGE_CURRENCY.symbol, max: PACKAGE_LIMITS.price },
]);

// Worked out from isActive and the dates, never stored.
const COUPON_STATE = Object.freeze({ ACTIVE: 'active', SCHEDULED: 'scheduled', EXPIRED: 'expired', DISABLED: 'disabled' });
const COUPON_STATES = Object.freeze([
  { key: COUPON_STATE.ACTIVE, label: 'Active', tone: 'ok' },
  { key: COUPON_STATE.SCHEDULED, label: 'Not started', tone: 'warn' },
  { key: COUPON_STATE.EXPIRED, label: 'Expired', tone: 'muted' },
  { key: COUPON_STATE.DISABLED, label: 'Disabled', tone: 'muted' },
]);
const COUPON_FILTERS = Object.freeze([{ key: 'all', label: 'All coupons' }, ...COUPON_STATES.map(({ key, label }) => ({ key, label }))]);

const COUPON_CODE_PATTERN = /^[A-Z0-9_-]{3,30}$/; // the website uses the same pattern

const COUPON_LIMITS = Object.freeze({ code: 30, note: 120, amount: PACKAGE_LIMITS.price, uses: 1000000, search: 60, defaultLimit: 20, maxLimit: 100 });

const COUPON_DEFAULTS = Object.freeze({ type: COUPON_TYPE.PERCENT, maxUsesPerStudent: 1 });

const COUPON_TEXT = Object.freeze({
  title: 'Coupons',
  subtitle: 'Discount codes for packages and charts, on the website and in My Purchases.',
  empty: 'No coupons yet. Create the first one.',
  codeHint: 'Letters, numbers, - and _ (3 to 30). Students can type it in small letters too.',
  minimumNote: `The payment company cannot take less than ${PACKAGE_CURRENCY.symbol}1, so a 100% coupon still charges ${PACKAGE_CURRENCY.symbol}1.`,
  duplicate: 'This code is already used by another coupon.',
});

module.exports = {
  COUPON_TYPE,
  COUPON_TYPES,
  COUPON_TYPE_KEYS: COUPON_TYPES.map((t) => t.key),
  COUPON_STATE,
  COUPON_STATES,
  COUPON_FILTERS,
  COUPON_FILTER_KEYS: COUPON_FILTERS.map((f) => f.key),
  COUPON_CODE_PATTERN,
  COUPON_LIMITS,
  COUPON_DEFAULTS,
  COUPON_TEXT,
};
