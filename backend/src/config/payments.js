// Chart store + Razorpay payments. Everything the store shows or limits comes from here (or the
// ChartPrice collection for prices), and is sent to the frontend by GET /shop/catalog.
// Money is always an integer in the currency's smallest unit (paise for INR): never floats.

const ORDER_STATUS = Object.freeze({ CREATED: 'created', PAID: 'paid', FAILED: 'failed' });
const ORDER_STATUS_LIST = Object.freeze(Object.values(ORDER_STATUS));

// Shown on order lists (an unpaid order past `orderExpiryMinutes` displays as Expired; a payment
// that still arrives for it is honoured).
const ORDER_STATUS_VIEW = Object.freeze({
  created: { label: 'Awaiting payment', tone: 'warn' },
  expired: { label: 'Expired', tone: 'muted' },
  paid: { label: 'Paid', tone: 'ok' },
  failed: { label: 'Payment failed', tone: 'err' },
});

// Who wrote an order event (order.events[].source).
const EVENT_SOURCE = Object.freeze({ CLIENT: 'client', WEBHOOK: 'webhook', ADMIN: 'admin', SYSTEM: 'system' });

// Razorpay payment states we act on (https://razorpay.com/docs/payments/payments/#payment-life-cycle).
const RAZORPAY_PAYMENT = Object.freeze({ CAPTURED: 'captured', AUTHORIZED: 'authorized', FAILED: 'failed' });
// Webhook events handled; others are acknowledged and ignored.
const RAZORPAY_WEBHOOK_EVENTS = Object.freeze({ PAYMENT_CAPTURED: 'payment.captured', ORDER_PAID: 'order.paid', PAYMENT_FAILED: 'payment.failed' });

// How a student came to have a chart besides an allocation range (ChartGrant.source).
const GRANT_SOURCE = Object.freeze({ PURCHASE: 'purchase' });

const SHOP = Object.freeze({
  currency: 'INR',
  minorUnits: 100, // 1 INR = 100 paise
  locale: 'en-IN',
  maxCartItems: 100,
  maxPrice: 10000000, // 1,00,000 INR in paise: a typo guard on the admin pricing form
  orderExpiryMinutes: 30,
  receiptPrefix: 'CDV',
  receiptDigits: 6,
  counter: 'orders', // Counter document that numbers receipts
  catalog: { defaultLimit: 12, maxLimit: 48 },
  orders: { defaultLimit: 10, maxLimit: 50 },
  recentOrders: 5, // dashboards
  // Abuse guards: per signed-in student (create / verify), per IP (webhook).
  rateLimits: {
    createOrder: { windowMinutes: 10, max: 20 },
    verify: { windowMinutes: 10, max: 40 },
    webhook: { windowMinutes: 1, max: 300 },
  },
  webhookBodyLimit: '100kb',
  // Razorpay Checkout (browser). The script URL is Razorpay's official one.
  checkout: {
    scriptUrl: 'https://checkout.razorpay.com/v1/checkout.js',
    name: 'CODIVIA',
    description: 'Medical coding practice charts',
    themeColor: '#f26722',
  },
  // What a student sees about a chart before buying (never the record, title or answer key).
  previewFields: ['id', 'dept', 'deptName', 'difficulty', 'workType', 'encounterType'],
  messages: {
    disabled: 'Online payments are not set up yet. Please contact your trainer.',
    owned: 'You already have this chart.',
    allocated: 'This chart is already assigned to you.',
    unavailable: 'This chart is no longer available.',
    noPrice: 'This chart is not for sale yet.',
    emptyCart: 'Your cart is empty.',
    tooMany: 'You can buy at most {max} charts in one order.',
    paid: 'Payment received. Your charts are now in My Charts.',
    pending: 'We are confirming your payment with the bank. Your charts will appear as soon as it is confirmed.',
    failed: 'The payment did not go through. No money was taken, or it will be refunded automatically by your bank.',
    cancelled: 'Payment cancelled. Your cart is still here.',
    verifyFailed: 'We could not verify this payment. If money was taken, it will be confirmed automatically or refunded.',
  },
});

// Admin-side refusals that protect what students paid for.
const PAID_CHART_LOCK = 'Students have bought this chart, so it must stay published.';

// Admin pricing grid: rows = the default plus each department, columns = difficulties.
const PRICING = Object.freeze({ defaultRowLabel: 'All departments (default)' });

module.exports = {
  ORDER_STATUS,
  ORDER_STATUS_LIST,
  ORDER_STATUS_VIEW,
  EVENT_SOURCE,
  RAZORPAY_PAYMENT,
  RAZORPAY_WEBHOOK_EVENTS,
  GRANT_SOURCE,
  SHOP,
  PRICING,
  PAID_CHART_LOCK,
};
