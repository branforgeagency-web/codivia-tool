const { ChartGrant, Department, Order, User } = require('../models');
const { EVENT_SOURCE, GRANT_SOURCE, ORDER_STATUS, ORDER_STATUS_VIEW, RAZORPAY_PAYMENT, RAZORPAY_WEBHOOK_EVENTS, SHOP } = require('../config/payments');
const ApiError = require('../utils/ApiError');
const httpStatus = require('../utils/httpStatus');
const { escapeRegex } = require('../utils/codeText');
const counterService = require('./counter.service');
const razorpayService = require('./razorpay.service');
const shopService = require('./shop.service');

// ---------- Orders and payments ----------
// Flow: createOrder (server prices the cart, opens a Razorpay order) → browser Checkout →
// verifyPayment (signature + payment fetched from Razorpay and compared with our order) → fulfil
// (order paid + charts granted). The webhook runs the same settle() when the browser never
// reports back. Every step is idempotent: retries, double clicks and webhook + browser together
// can never charge twice or grant twice.

const DUPLICATE_KEY = 11000;
const notFound = () => new ApiError(httpStatus.NOT_FOUND, 'Order not found');
const event = (type, source, note = '', data) => ({ at: new Date(), type, source, note: String(note).slice(0, 300), ...(data ? { data } : {}) });
const pushEvent = (orderId, e) => Order.updateOne({ _id: orderId }, { $push: { events: e } });

// Created and past its expiry: shown as Expired (a payment that still arrives is honoured).
const statusOf = (o) => (o.status === ORDER_STATUS.CREATED && new Date(o.expiresAt) < new Date() ? 'expired' : o.status);

const orderView = (o, { admin = false } = {}) => {
  const status = statusOf(o);
  return {
    id: String(o._id),
    receipt: o.receipt,
    status,
    statusLabel: ORDER_STATUS_VIEW[status].label,
    tone: ORDER_STATUS_VIEW[status].tone,
    amount: o.amount,
    currency: o.currency,
    items: o.items,
    count: o.items.length,
    createdAt: o.createdAt,
    paidAt: o.paidAt || null,
    payment: o.razorpay && o.razorpay.paymentId ? { id: o.razorpay.paymentId, method: o.razorpay.method || '' } : null,
    failure: o.failure && o.failure.description ? o.failure : null,
    ...(admin
      ? {
          razorpayOrderId: o.razorpay.orderId,
          granted: Boolean(o.grantedAt),
          student: o.student && o.student._id ? { uid: String(o.student._id), name: o.student.name || o.student.email, email: o.student.email, studentId: o.student.studentId || '' } : { uid: String(o.student) },
          events: o.events || [],
        }
      : {}),
  };
};

const nextReceipt = async () => `${SHOP.receiptPrefix}-${String(await counterService.nextSequence(SHOP.counter)).padStart(SHOP.receiptDigits, '0')}`;

// What the browser needs to open Razorpay Checkout. Only the public key id: never a secret.
const checkoutOf = (order, student) => ({
  order: orderView(order),
  checkout: {
    key: razorpayService.publicKeyId(),
    orderId: order.razorpay.orderId,
    amount: order.amount,
    currency: order.currency,
    name: SHOP.checkout.name,
    description: SHOP.checkout.description,
    themeColor: SHOP.checkout.themeColor,
    scriptUrl: SHOP.checkout.scriptUrl,
    prefill: { name: student.name || '', email: student.email || '', contact: student.phone || '' },
    notes: { receipt: order.receipt },
  },
});

const sameItems = (order, ids) => {
  const a = order.items.map((i) => i.chart).sort();
  const b = [...ids].sort();
  return a.length === b.length && a.every((x, i) => x === b[i]);
};

// POST /orders — re-prices the cart on the server, then opens (or reuses) a Razorpay order.
const createOrder = async (student, chartIds) => {
  if (!razorpayService.isEnabled()) throw new ApiError(httpStatus.SERVICE_UNAVAILABLE, SHOP.messages.disabled);
  const ids = [...new Set(chartIds)];
  if (!ids.length) throw new ApiError(httpStatus.BAD_REQUEST, SHOP.messages.emptyCart);
  if (ids.length > SHOP.maxCartItems) throw new ApiError(httpStatus.BAD_REQUEST, SHOP.messages.tooMany.replace('{max}', SHOP.maxCartItems));

  const quote = await shopService.quoteCart(student, ids);
  if (quote.problems.length) {
    throw new ApiError(httpStatus.CONFLICT, 'Some charts in your cart cannot be bought', quote.problems.map((p) => ({ field: p.id, message: p.message })));
  }
  if (!quote.count) throw new ApiError(httpStatus.BAD_REQUEST, SHOP.messages.emptyCart);

  // A double click or a retry reuses the open order for the same charts and amount.
  const open = await Order.find({ student: student._id, status: ORDER_STATUS.CREATED, amount: quote.total, expiresAt: { $gt: new Date() } })
    .sort({ createdAt: -1 })
    .limit(5)
    .lean();
  const reuse = open.find((o) => sameItems(o, ids));
  if (reuse) return checkoutOf(reuse, student);

  const receipt = await nextReceipt();
  const rz = await razorpayService.createOrder({ amount: quote.total, currency: quote.currency, receipt, notes: { receipt, student: String(student._id) } });
  if (rz.amount !== quote.total || rz.currency !== quote.currency) throw new ApiError(httpStatus.BAD_GATEWAY, 'Payment gateway returned a different amount');

  const order = await Order.create({
    receipt,
    student: student._id,
    items: quote.items.map((i) => ({ chart: i.id, dept: i.dept, deptName: i.deptName, difficulty: i.difficulty, workType: i.workType, amount: i.amount })),
    amount: quote.total,
    currency: quote.currency,
    expiresAt: new Date(Date.now() + SHOP.orderExpiryMinutes * 60 * 1000),
    razorpay: { orderId: rz.id },
    events: [event('created', EVENT_SOURCE.SYSTEM, `${quote.count} chart(s)`)],
  });
  return checkoutOf(order.toObject(), student);
};

// Grants every chart of a paid order. Safe to run again: the (student, chart) unique index skips
// charts already granted, and a crash before grantedAt is repaired by the next settle / re-check.
const grantCharts = async (order) => {
  if (order.grantedAt) return;
  try {
    await ChartGrant.insertMany(
      order.items.map((i) => ({ student: order.student._id || order.student, chart: i.chart, dept: i.dept, source: GRANT_SOURCE.PURCHASE, order: order._id })),
      { ordered: false }
    );
  } catch (err) {
    const errors = err.writeErrors || [err];
    if (!errors.every((e) => (e.code ?? (e.err && e.err.code)) === DUPLICATE_KEY)) throw err;
  }
  await Order.updateOne({ _id: order._id, grantedAt: null }, { $set: { grantedAt: new Date() }, $push: { events: event('granted', EVENT_SOURCE.SYSTEM, `${order.items.length} chart(s)`) } });
};

// Paid: the status moves once (atomic), then the charts are granted.
const fulfil = async (order, payment, source) => {
  const paid = await Order.findOneAndUpdate(
    { _id: order._id, status: { $ne: ORDER_STATUS.PAID } },
    {
      $set: { status: ORDER_STATUS.PAID, paidAt: new Date(), 'razorpay.paymentId': payment.id, 'razorpay.method': payment.method || '' },
      $unset: { failure: 1 },
      $push: { events: event('paid', source, payment.method || '', { paymentId: payment.id }) },
    },
    { returnDocument: 'after' }
  ).lean();
  const current = paid || (await Order.findById(order._id).lean());
  // A second captured payment for an order already paid: flagged for the admin to refund.
  if (!paid && current.razorpay.paymentId && current.razorpay.paymentId !== payment.id) {
    await pushEvent(order._id, event('duplicate_payment', source, 'Another payment was captured for this paid order: refund it from the Razorpay dashboard', { paymentId: payment.id }));
  }
  await grantCharts(current);
  return Order.findById(order._id).lean();
};

const markFailed = async (order, payment, source) => {
  await Order.updateOne(
    { _id: order._id, status: { $ne: ORDER_STATUS.PAID } },
    {
      $set: { status: ORDER_STATUS.FAILED, failure: { code: payment.error_code || '', reason: payment.error_reason || '', description: payment.error_description || '' } },
      $push: { events: event('failed', source, payment.error_description || '', { paymentId: payment.id }) },
    }
  );
  return Order.findById(order._id).lean();
};

// Acts on a payment Razorpay reported (fetched by us, or from a signed webhook). The payment must
// belong to this order and match its amount and currency exactly, or nothing is granted.
const settle = async (order, payment, source) => {
  if (payment.order_id !== order.razorpay.orderId || payment.amount !== order.amount || payment.currency !== order.currency) {
    await pushEvent(order._id, event('mismatch', source, 'Payment does not match this order', { paymentId: payment.id, amount: payment.amount, currency: payment.currency }));
    throw new ApiError(httpStatus.BAD_REQUEST, SHOP.messages.verifyFailed);
  }
  let p = payment;
  if (p.status === RAZORPAY_PAYMENT.AUTHORIZED) p = await razorpayService.capturePayment(p.id, order.amount, order.currency);
  if (p.status === RAZORPAY_PAYMENT.CAPTURED) return fulfil(order, p, source);
  if (p.status === RAZORPAY_PAYMENT.FAILED) return markFailed(order, p, source);
  await pushEvent(order._id, event('pending', source, `Payment status: ${p.status}`, { paymentId: p.id }));
  return Order.findById(order._id).lean();
};

// The result the browser shows after checkout.
const resultOf = (order) => {
  const status = statusOf(order);
  const message = status === ORDER_STATUS.PAID ? SHOP.messages.paid : status === ORDER_STATUS.FAILED ? SHOP.messages.failed : SHOP.messages.pending;
  return { order: orderView(order), message };
};

const findMyOrder = async (student, orderId) => {
  const order = await Order.findOne({ _id: orderId, student: student._id }).lean();
  if (!order) throw notFound();
  return order;
};

// POST /orders/:orderId/verify — the browser's Checkout response. Trusted only after the signature
// matches AND Razorpay itself confirms the payment for this order and amount.
const verifyPayment = async (student, orderId, { razorpayOrderId, razorpayPaymentId, razorpaySignature }) => {
  const order = await findMyOrder(student, orderId);
  if (order.status === ORDER_STATUS.PAID) {
    await grantCharts(order); // repairs a grant interrupted earlier
    return resultOf(await Order.findById(order._id).lean());
  }
  if (razorpayOrderId !== order.razorpay.orderId || !razorpayService.verifyPaymentSignature({ razorpayOrderId, razorpayPaymentId, razorpaySignature })) {
    await pushEvent(order._id, event('signature_mismatch', EVENT_SOURCE.CLIENT, '', { paymentId: razorpayPaymentId }));
    throw new ApiError(httpStatus.BAD_REQUEST, SHOP.messages.verifyFailed);
  }
  const payment = await razorpayService.fetchPayment(razorpayPaymentId);
  return resultOf(await settle(order, payment, EVENT_SOURCE.CLIENT));
};

// POST /orders/:orderId/events — the browser reports a cancelled / failed attempt. Recorded only:
// it never changes the order's status (the student may retry inside Checkout; the webhook decides).
const reportClientEvent = async (student, orderId, { type, reason }) => {
  const order = await findMyOrder(student, orderId);
  await pushEvent(order._id, event(type, EVENT_SOURCE.CLIENT, reason));
  return resultOf(order);
};

// POST /payments/webhook — signed by Razorpay over the raw body. Unknown events are acknowledged.
const handleWebhook = async (rawBody, signature, eventId) => {
  if (!razorpayService.verifyWebhookSignature(rawBody, signature)) throw new ApiError(httpStatus.BAD_REQUEST, 'Invalid webhook signature');
  const body = JSON.parse(rawBody.toString('utf8'));
  const payment = body.payload && body.payload.payment && body.payload.payment.entity;
  if (!payment || !Object.values(RAZORPAY_WEBHOOK_EVENTS).includes(body.event)) return { received: true, ignored: true };

  const order = await Order.findOne({ 'razorpay.orderId': payment.order_id }).lean();
  if (!order) return { received: true, ignored: true }; // not one of ours
  // Razorpay retries deliveries: an event already handled is skipped.
  if (eventId && (order.events || []).some((e) => e.data && e.data.eventId === eventId)) return { received: true, duplicate: true };
  await pushEvent(order._id, event('webhook', EVENT_SOURCE.WEBHOOK, body.event, { eventId: eventId || '', paymentId: payment.id }));

  if (body.event === RAZORPAY_WEBHOOK_EVENTS.PAYMENT_FAILED) await markFailed(order, payment, EVENT_SOURCE.WEBHOOK);
  else await settle(order, payment, EVENT_SOURCE.WEBHOOK);
  return { received: true };
};

// Admin "Re-check with Razorpay": asks Razorpay for the order's payments and settles from the
// best one (captured, else authorized, else the latest failure). Fixes orders stuck as unpaid.
const recheckOrder = async (orderId) => {
  const order = await Order.findById(orderId).lean();
  if (!order) throw notFound();
  await pushEvent(order._id, event('recheck', EVENT_SOURCE.ADMIN));
  const payments = await razorpayService.fetchOrderPayments(order.razorpay.orderId);
  const pick =
    payments.find((p) => p.status === RAZORPAY_PAYMENT.CAPTURED) ||
    payments.find((p) => p.status === RAZORPAY_PAYMENT.AUTHORIZED) ||
    payments.find((p) => p.status === RAZORPAY_PAYMENT.FAILED);
  if (pick) await settle(order, pick, EVENT_SOURCE.ADMIN);
  else await pushEvent(order._id, event('pending', EVENT_SOURCE.ADMIN, 'No payment attempt found at Razorpay'));
  if (order.status === ORDER_STATUS.PAID) await grantCharts(order);
  return getOrder(orderId);
};

// ---------- Lists and dashboards ----------

const STATUS_FILTERS = ['all', ...Object.keys(ORDER_STATUS_VIEW)];
// A status filter as a query ('created' = still open, 'expired' = created and past expiry).
const statusMatch = (status) => {
  const now = new Date();
  if (status === 'created') return { status: ORDER_STATUS.CREATED, expiresAt: { $gte: now } };
  if (status === 'expired') return { status: ORDER_STATUS.CREATED, expiresAt: { $lt: now } };
  return status && status !== 'all' ? { status } : {};
};
const filterCounts = async (base) => {
  const counts = await Promise.all(STATUS_FILTERS.map((key) => Order.countDocuments({ ...base, ...statusMatch(key) })));
  return STATUS_FILTERS.map((key, i) => ({ key, label: key === 'all' ? 'All' : ORDER_STATUS_VIEW[key].label, count: counts[i] }));
};
const paged = (results, page, limit, totalResults) => ({ results, page, limit, totalPages: Math.max(1, Math.ceil(totalResults / limit)), totalResults });

const listMyOrders = async (student, { status = 'all', page = 1, limit = SHOP.orders.defaultLimit }) => {
  const base = { student: student._id };
  const match = { ...base, ...statusMatch(status) };
  const [rows, total, filters] = await Promise.all([
    Order.find(match).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).select('-events').lean(),
    Order.countDocuments(match),
    filterCounts(base),
  ]);
  return { ...paged(rows.map((o) => orderView(o)), page, limit, total), filters };
};

const getMyOrder = async (student, orderId) => orderView(await findMyOrder(student, orderId));

// Student dashboard: what they bought.
const mySummary = async (student) => {
  const [[totals], recent] = await Promise.all([
    Order.aggregate([
      { $match: { student: student._id, status: ORDER_STATUS.PAID } },
      { $group: { _id: null, orders: { $sum: 1 }, spent: { $sum: '$amount' }, charts: { $sum: { $size: '$items' } } } },
    ]),
    Order.find({ student: student._id }).sort({ createdAt: -1 }).limit(SHOP.recentOrders).select('-events').lean(),
  ]);
  return {
    currency: SHOP.currency,
    paidOrders: totals ? totals.orders : 0,
    chartsBought: totals ? totals.charts : 0,
    spent: totals ? totals.spent : 0,
    recent: recent.map((o) => orderView(o)),
  };
};

// Admin Orders page: search by receipt, Razorpay ids or student name / email / ID.
const listOrders = async ({ status = 'all', search, dept, page = 1, limit = SHOP.orders.defaultLimit }) => {
  const base = {};
  if (dept) base['items.dept'] = dept;
  if (search) {
    const re = new RegExp(escapeRegex(search), 'i');
    const students = await User.find({ $or: [{ name: re }, { email: re }, { studentId: re }] }).distinct('_id');
    base.$or = [{ receipt: re }, { 'razorpay.orderId': re }, { 'razorpay.paymentId': re }, { student: { $in: students } }];
  }
  const match = { ...base, ...statusMatch(status) };
  const [rows, total, filters] = await Promise.all([
    Order.find(match).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).select('-events').populate('student', 'name email studentId').lean(),
    Order.countDocuments(match),
    filterCounts(base),
  ]);
  return { ...paged(rows.map((o) => orderView(o, { admin: true })), page, limit, total), filters };
};

const getOrder = async (orderId) => {
  const order = await Order.findById(orderId).populate('student', 'name email studentId').lean();
  if (!order) throw notFound();
  return orderView(order, { admin: true });
};

// Admin dashboards: revenue, orders, charts sold, buyers, by department and by day.
const salesStats = async ({ days = 14 } = {}) => {
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const paid = { status: ORDER_STATUS.PAID };
  const [[totals], byDept, daily, open, failed, recent, departments] = await Promise.all([
    Order.aggregate([
      { $match: paid },
      { $group: { _id: null, revenue: { $sum: '$amount' }, orders: { $sum: 1 }, charts: { $sum: { $size: '$items' } }, buyers: { $addToSet: '$student' } } },
      { $project: { revenue: 1, orders: 1, charts: 1, buyers: { $size: '$buyers' } } },
    ]),
    Order.aggregate([{ $match: paid }, { $unwind: '$items' }, { $group: { _id: '$items.dept', revenue: { $sum: '$items.amount' }, charts: { $sum: 1 } } }, { $sort: { revenue: -1 } }]),
    Order.aggregate([
      { $match: { ...paid, paidAt: { $gte: since } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$paidAt' } }, revenue: { $sum: '$amount' }, orders: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
    Order.countDocuments(statusMatch('created')),
    Order.countDocuments({ status: ORDER_STATUS.FAILED }),
    Order.find(paid).sort({ paidAt: -1 }).limit(SHOP.recentOrders).select('-events').populate('student', 'name email studentId').lean(),
    Department.find().select('name').lean(),
  ]);
  const nameOf = new Map(departments.map((d) => [d._id, d.name]));
  const dayRows = new Map(daily.map((d) => [d._id, d]));
  const series = Array.from({ length: days }, (_, i) => {
    const date = new Date(Date.now() - (days - 1 - i) * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const d = dayRows.get(date);
    return { date, revenue: d ? d.revenue : 0, orders: d ? d.orders : 0 };
  });
  return {
    currency: SHOP.currency,
    minorUnits: SHOP.minorUnits,
    locale: SHOP.locale,
    revenue: totals ? totals.revenue : 0,
    paidOrders: totals ? totals.orders : 0,
    chartsSold: totals ? totals.charts : 0,
    buyers: totals ? totals.buyers : 0,
    openOrders: open,
    failedOrders: failed,
    byDept: byDept.map((d) => ({ dept: d._id, name: nameOf.get(d._id) || d._id, revenue: d.revenue, charts: d.charts })),
    daily: series,
    recent: recent.map((o) => orderView(o, { admin: true })),
  };
};

module.exports = {
  createOrder,
  verifyPayment,
  reportClientEvent,
  handleWebhook,
  recheckOrder,
  listMyOrders,
  getMyOrder,
  mySummary,
  listOrders,
  getOrder,
  salesStats,
  STATUS_FILTERS,
  // for tests
  settle,
  grantCharts,
};
