const { test } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const config = require('../src/config/config');
const { ChartGrant, Order } = require('../src/models');
const razorpayService = require('../src/services/razorpay.service');
const orderService = require('../src/services/order.service');
const { priceOf } = require('../src/services/pricing.service');

const sign = (secret, data) => crypto.createHmac('sha256', secret).update(data).digest('hex');

// Temporarily set Razorpay secrets (config.razorpay is a plain nested object).
const withSecrets = (t) => {
  const before = { ...config.razorpay };
  Object.assign(config.razorpay, { keyId: 'rzp_test_key', keySecret: 'key_secret_for_tests', webhookSecret: 'webhook_secret_for_tests', enabled: true });
  t.after(() => Object.assign(config.razorpay, before));
};

// Stubs model methods for one test and restores them after.
const stub = (t, model, methods) => {
  const originals = Object.fromEntries(Object.keys(methods).map((k) => [k, model[k]]));
  Object.assign(model, methods);
  t.after(() => Object.assign(model, originals));
};
const lean = (value) => ({ lean: async () => value, select() { return this; } });

test('checkout signature: only the exact HMAC of order_id|payment_id passes', (t) => {
  withSecrets(t);
  const ids = { razorpayOrderId: 'order_ABC123def', razorpayPaymentId: 'pay_XYZ789ghi' };
  const good = sign(config.razorpay.keySecret, `${ids.razorpayOrderId}|${ids.razorpayPaymentId}`);
  assert.equal(razorpayService.verifyPaymentSignature({ ...ids, razorpaySignature: good }), true);
  // Tampered payment id, tampered signature, wrong length, not hex, missing.
  assert.equal(razorpayService.verifyPaymentSignature({ ...ids, razorpayPaymentId: 'pay_OTHER1234', razorpaySignature: good }), false);
  assert.equal(razorpayService.verifyPaymentSignature({ ...ids, razorpaySignature: good.replace(/.$/, good.endsWith('0') ? '1' : '0') }), false);
  assert.equal(razorpayService.verifyPaymentSignature({ ...ids, razorpaySignature: good.slice(0, 40) }), false);
  assert.equal(razorpayService.verifyPaymentSignature({ ...ids, razorpaySignature: 'z'.repeat(64) }), false);
  assert.equal(razorpayService.verifyPaymentSignature({ ...ids, razorpaySignature: undefined }), false);
});

test('webhook signature: computed over the raw body bytes with the webhook secret', (t) => {
  withSecrets(t);
  const raw = Buffer.from(JSON.stringify({ event: 'payment.captured', payload: {} }));
  const good = sign(config.razorpay.webhookSecret, raw);
  assert.equal(razorpayService.verifyWebhookSignature(raw, good), true);
  assert.equal(razorpayService.verifyWebhookSignature(Buffer.from(raw.toString() + ' '), good), false); // body changed
  assert.equal(razorpayService.verifyWebhookSignature(raw, sign(config.razorpay.keySecret, raw)), false); // wrong secret
  assert.equal(razorpayService.verifyWebhookSignature(raw.toString(), good), false); // parsed / not raw
});

test('a payment for another order, amount or currency is refused and grants nothing', async (t) => {
  const order = { _id: 'o1', student: 's1', amount: 9900, currency: 'INR', razorpay: { orderId: 'order_A' }, items: [{ chart: 'C-1', dept: 'EM' }] };
  const events = [];
  let granted = false;
  stub(t, Order, { updateOne: async (filter, update) => events.push(update.$push && update.$push.events.type) });
  stub(t, ChartGrant, { insertMany: async () => (granted = true) });

  for (const payment of [
    { id: 'pay_1', order_id: 'order_B', amount: 9900, currency: 'INR', status: 'captured' },
    { id: 'pay_2', order_id: 'order_A', amount: 100, currency: 'INR', status: 'captured' },
    { id: 'pay_3', order_id: 'order_A', amount: 9900, currency: 'USD', status: 'captured' },
  ]) {
    await assert.rejects(orderService.settle(order, payment, 'client'), (err) => err.statusCode === 400);
  }
  assert.equal(granted, false);
  assert.deepEqual(events, ['mismatch', 'mismatch', 'mismatch']);
});

test('fulfilment is idempotent: a second settle grants nothing twice and tolerates duplicates', async (t) => {
  const order = { _id: 'o1', student: 's1', amount: 9900, currency: 'INR', razorpay: { orderId: 'order_A' }, items: [{ chart: 'C-1', dept: 'EM' }, { chart: 'C-2', dept: 'EM' }] };
  const payment = { id: 'pay_1', order_id: 'order_A', amount: 9900, currency: 'INR', status: 'captured', method: 'upi' };
  let paidOnce = false;
  let state = { ...order };
  stub(t, Order, {
    // The status moves to paid only once (atomic filter status != paid).
    findOneAndUpdate: () => lean(paidOnce ? null : ((paidOnce = true), (state = { ...state, status: 'paid', razorpay: { ...state.razorpay, paymentId: 'pay_1' } }))),
    findById: () => lean(state),
    updateOne: async (filter, update) => {
      if (update.$set && update.$set.grantedAt) state = { ...state, grantedAt: update.$set.grantedAt };
    },
  });
  let inserts = 0;
  stub(t, ChartGrant, {
    insertMany: async () => {
      inserts += 1;
      if (inserts > 1) throw Object.assign(new Error('dup'), { writeErrors: [{ code: 11000 }, { code: 11000 }] });
    },
  });

  const first = await orderService.settle(order, payment, 'client');
  assert.equal(first.status, 'paid');
  assert.ok(first.grantedAt);
  // Webhook arrives after the browser already verified: no second grant (grantedAt set).
  await orderService.settle(order, payment, 'webhook');
  assert.equal(inserts, 1);
  // A crash after paid but before grantedAt: the retry inserts again and duplicate keys are fine.
  state = { ...state, grantedAt: undefined };
  await orderService.settle(order, payment, 'webhook');
  assert.equal(inserts, 2);
});

test('verify refuses another student’s order and a bad signature before calling Razorpay', async (t) => {
  withSecrets(t);
  let fetched = false;
  const originalFetch = razorpayService.fetchPayment;
  razorpayService.fetchPayment = async () => ((fetched = true), {});
  t.after(() => (razorpayService.fetchPayment = originalFetch));
  const body = { razorpayOrderId: 'order_A', razorpayPaymentId: 'pay_1', razorpaySignature: 'a'.repeat(64) };

  stub(t, Order, { findOne: () => lean(null), updateOne: async () => {} });
  await assert.rejects(orderService.verifyPayment({ _id: 's2' }, 'o1', body), (err) => err.statusCode === 404);

  stub(t, Order, { findOne: () => lean({ _id: 'o1', status: 'created', razorpay: { orderId: 'order_A' } }) });
  await assert.rejects(orderService.verifyPayment({ _id: 's1' }, 'o1', body), (err) => err.statusCode === 400);
  assert.equal(fetched, false);
});

test('price: a department override wins, else the default, else not for sale', () => {
  const table = { defaults: { beginner: 4900, moderate: 6900 }, overrides: { CARDIO: { moderate: 9900, advanced: 0 } } };
  assert.equal(priceOf(table, 'CARDIO', 'moderate'), 9900);
  assert.equal(priceOf(table, 'CARDIO', 'beginner'), 4900);
  assert.equal(priceOf(table, 'CARDIO', 'advanced'), 0); // free is a valid price
  assert.equal(priceOf(table, 'EM', 'advanced'), null);
});
