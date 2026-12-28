// Purchases of packages, made on the website or on Buy Charts (Razorpay). The home app writes `home_payments`; we only read it.

const PAYMENT_STATUS = Object.freeze({ CAPTURED: 'captured', REFUNDED: 'refunded' });

// Rows shown as purchases: paid ones, plus refunded ones so the admin sees the refund.
const PURCHASE_STATUSES = Object.freeze([PAYMENT_STATUS.CAPTURED, PAYMENT_STATUS.REFUNDED]);

// Derived per row: refunded → refunded; captured + no expiry or future expiry → active; else expired.
const PURCHASE_STATE = Object.freeze({ ACTIVE: 'active', EXPIRED: 'expired', REFUNDED: 'refunded' });

const PURCHASE_STATES = Object.freeze([
  { key: PURCHASE_STATE.ACTIVE, label: 'Active', tone: 'ok' },
  { key: PURCHASE_STATE.EXPIRED, label: 'Expired', tone: 'muted' },
  { key: PURCHASE_STATE.REFUNDED, label: 'Refunded', tone: 'warn' },
]);

const PURCHASE_FILTERS = Object.freeze([{ key: 'all', label: 'All' }, ...PURCHASE_STATES.map(({ key, label }) => ({ key, label }))]);

const PURCHASE_LIMITS = Object.freeze({ defaultLimit: 20, maxLimit: 100, search: 100 });

// Payment method codes from Razorpay → readable labels (unknown codes are shown as sent).
const PAYMENT_METHODS = Object.freeze({ upi: 'UPI', card: 'Card', netbanking: 'Net banking', wallet: 'Wallet', emi: 'EMI', paylater: 'Pay later' });

const PURCHASE_TEXT = Object.freeze({
  title: 'Purchases',
  subtitle: 'Packages and charts bought on the website or in this software. Read-only: payments are recorded by the website.',
  myTitle: 'What you bought',
  mySubtitle: 'Your packages, here and on the website.',
  empty: 'No purchases yet.',
  neverExpires: 'No expiry',
  notUnlocked: 'Unlocks at next sign-in', // purchase not turned into charts yet (student hasn't opened their charts since)
  searchPlaceholder: 'Search by name or email',
});

module.exports = {
  PAYMENT_STATUS,
  PURCHASE_STATUSES,
  PURCHASE_STATE,
  PURCHASE_STATES,
  PURCHASE_FILTERS,
  PURCHASE_FILTER_KEYS: PURCHASE_FILTERS.map((f) => f.key),
  PURCHASE_LIMITS,
  PAYMENT_METHODS,
  PURCHASE_TEXT,
};
