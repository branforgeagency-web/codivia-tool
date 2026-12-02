const crypto = require('crypto');
const Razorpay = require('razorpay');
const config = require('../config/config');
const ApiError = require('../utils/ApiError');
const httpStatus = require('../utils/httpStatus');
const { SHOP } = require('../config/payments');

// ---------- Razorpay gateway ----------
// The only file that talks to Razorpay or touches the key secret / webhook secret. Everything
// else calls these functions, so the gateway could be swapped without touching the order flow.

let client = null;
const getClient = () => {
  if (!config.razorpay.enabled) throw new ApiError(httpStatus.SERVICE_UNAVAILABLE, SHOP.messages.disabled);
  if (!client) client = new Razorpay({ key_id: config.razorpay.keyId, key_secret: config.razorpay.keySecret });
  return client;
};

const isEnabled = () => config.razorpay.enabled;
const publicKeyId = () => config.razorpay.keyId; // safe to send to the browser

// Gateway errors carry { statusCode, error: { description } }: shown as a 502 without internals.
const gatewayError = (err) => {
  const detail = (err && err.error && err.error.description) || (err && err.message) || 'Payment gateway error';
  return new ApiError(httpStatus.BAD_GATEWAY, `Payment gateway: ${detail}`);
};
const call = async (fn) => {
  try {
    return await fn(getClient());
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw gatewayError(err);
  }
};

// Constant-time comparison of two hex signatures (a plain === leaks timing).
const safeEqualHex = (expected, received) => {
  if (typeof received !== 'string' || !/^[a-f0-9]+$/i.test(received)) return false;
  const a = Buffer.from(expected, 'hex');
  const b = Buffer.from(received, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};
const hmac = (secret, data) => crypto.createHmac('sha256', secret).update(data).digest('hex');

// Checkout success: Razorpay signs "order_id|payment_id" with the key secret.
const verifyPaymentSignature = ({ razorpayOrderId, razorpayPaymentId, razorpaySignature }) =>
  Boolean(config.razorpay.keySecret) && safeEqualHex(hmac(config.razorpay.keySecret, `${razorpayOrderId}|${razorpayPaymentId}`), razorpaySignature);

// Webhook: Razorpay signs the exact raw request body with the webhook secret.
const verifyWebhookSignature = (rawBody, signature) =>
  Boolean(config.razorpay.webhookSecret) && Buffer.isBuffer(rawBody) && safeEqualHex(hmac(config.razorpay.webhookSecret, rawBody), signature);

const createOrder = ({ amount, currency, receipt, notes }) => call((rz) => rz.orders.create({ amount, currency, receipt, notes, payment_capture: true }));
const fetchPayment = (paymentId) => call((rz) => rz.payments.fetch(paymentId));
const fetchOrderPayments = (orderId) => call((rz) => rz.orders.fetchPayments(orderId).then((r) => r.items || []));
// An authorized (not yet captured) payment is captured for exactly the order amount.
const capturePayment = (paymentId, amount, currency) => call((rz) => rz.payments.capture(paymentId, amount, currency));

module.exports = {
  isEnabled,
  publicKeyId,
  verifyPaymentSignature,
  verifyWebhookSignature,
  createOrder,
  fetchPayment,
  fetchOrderPayments,
  capturePayment,
  safeEqualHex, // exported for tests
};
