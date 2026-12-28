const config = require('../config/config');
const { STORE_TEXT } = require('../config/store');
const ApiError = require('../utils/ApiError');
const httpStatus = require('../utils/httpStatus');

// ---------- The website's payment API (codivia-home /payment/integration), called for a signed-in student ----------
// The website owns Razorpay, the coupons rules and home_payments; nothing about a payment is decided here.

const isConfigured = () => Boolean(config.home.apiUrl && config.home.apiKey);
const unavailable = (message) => new ApiError(httpStatus.SERVICE_UNAVAILABLE, message);

const call = async (student, method, path, body) => {
  if (!isConfigured()) throw unavailable(STORE_TEXT.off);
  let res;
  let data;
  try {
    res = await fetch(`${config.home.apiUrl}/payment/integration${path}`, {
      method,
      headers: { 'x-api-key': config.home.apiKey, 'x-user-id': String(student._id), ...(body ? { 'content-type': 'application/json' } : {}) },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(config.home.timeoutMs),
    });
    data = await res.json();
  } catch (e) {
    console.error(`[store] ${method} ${path}: ${e.message}`);
    throw unavailable(STORE_TEXT.offline);
  }
  if (res.ok) return data;
  // A refused key is our setup, not the student's sign-in: never pass a 401 on, it would sign them out.
  if (res.status === httpStatus.UNAUTHORIZED || res.status === httpStatus.FORBIDDEN) {
    console.error(`[store] ${method} ${path}: the website refused the call (${data.message})`);
    throw unavailable(STORE_TEXT.off);
  }
  if (res.status >= 500) throw unavailable(data.errorCode && data.message ? data.message : STORE_TEXT.offline);
  throw new ApiError(res.status, data.message || STORE_TEXT.offline, data.details);
};

const order = (orderId) => `/orders/${encodeURIComponent(orderId)}`;

// item: { packageId, couponCode }
const quote = (student, item) => call(student, 'POST', '/quote', item);
const createOrder = (student, item) => call(student, 'POST', '/orders', item);
const getOrder = (student, orderId) => call(student, 'GET', order(orderId));
const recordAttempt = (student, orderId, body) => call(student, 'POST', `${order(orderId)}/attempts`, body);
const verify = (student, body) => call(student, 'POST', '/verify', body);

module.exports = { isConfigured, quote, createOrder, getOrder, recordAttempt, verify };
