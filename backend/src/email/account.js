const { Payment, PurchaseGrant, User } = require('../models');
const { ACCOUNT_EMAILS: A, EMAIL_FORMATS: F, EMAIL_LABELS } = require('../config/emails');
const { PACKAGE_CURRENCY: C } = require('../config/packages');
const { ALLOCATION_LEVELS } = require('../config/allocations');
const { mrnsOf } = require('../services/chartMrn.service');
const { mrnLabel } = require('../utils/chartMrn');
const { renderEmail, fill } = require('./render');
const { emailEnabled } = require('./sender');
const { sendToUser, appLink } = require('./notify');

// Emails about the account itself: welcome (sign-up on the website or here), purchase confirmation, charts added, package ending and failed payment.
// Several places may ask for the same email (the website's call, the student's next visit), so each one
// is claimed in the database first and goes out once.

const DAY = 24 * 60 * 60 * 1000;
const since = () => new Date(Date.now() - A.recentDays * DAY);
const date = (at) => (at ? new Date(at).toLocaleString(F.date.locale, F.date.options) : '');
const money = (n) => C.symbol + Number(n || 0).toLocaleString(C.locale);
const nameOf = (user) => user.name || EMAIL_LABELS.studentFallback;
const rowsOf = (t, values) => t.rows.filter((k) => values[k]).map((k) => [t.labels[k], values[k]]);

// Pure. password: as typed at sign-up. Only passed through: never stored or logged.
const buildWelcomeEmail = (user, password) => {
  const t = A.welcome;
  return {
    subject: t.subject,
    ...renderEmail({
      heading: t.heading,
      intro: fill(t.intro, { student: nameOf(user) }),
      rows: rowsOf(t, { signInEmail: user.email, password: password || t.passwordText, studentId: user.studentId }),
      next: t.next,
      link: { href: appLink(t.path), label: t.labels.button },
    }),
  };
};

// Pure. ready = every chart is already in place (bought by name, or an older fixed pack).
const buildPurchaseEmail = ({ user, payment, grant }) => {
  const t = A.purchase;
  const ready = (grant.charts || []).length >= grant.chartCount || Boolean(grant.start);
  const { coupon } = payment;
  const discounted = coupon && coupon.discount > 0;
  const values = {
    item: grant.name,
    charts: String(grant.chartCount),
    price: discounted ? money(coupon.price) : '',
    discount: discounted ? fill(t.discountText, { code: coupon.code, discount: money(coupon.discount) }) : '',
    amount: money(payment.amount),
    paidAt: date(grant.paidAt),
    expiresAt: date(grant.expiresAt),
    orderId: payment.orderId,
    paymentId: payment.paymentId,
  };
  return {
    subject: fill(t.subject, { item: grant.name }),
    ...renderEmail({
      heading: t.heading,
      intro: fill(t.intro, { student: nameOf(user) }),
      rows: rowsOf(t, values),
      next: ready ? t.nextReady : t.nextPicks,
      link: { href: appLink(ready ? t.pathReady : t.pathPicks), label: t.labels.button },
    }),
  };
};

// Pure. payment.failureNotice = the failed try, written by the website's server.
const buildPaymentFailedEmail = ({ user, payment }) => {
  const t = A.paymentFailed;
  const { name, chartCount } = payment.packageSnapshot || {};
  const f = payment.failureNotice;
  const values = {
    item: name,
    charts: chartCount ? String(chartCount) : '',
    amount: money(payment.amount),
    reason: f.reason,
    method: t.methods[f.method] || f.method,
    failedAt: date(f.at),
    orderId: payment.orderId,
    paymentId: f.paymentId,
  };
  return {
    subject: fill(t.subject, { item: name || payment.orderId }),
    ...renderEmail({
      heading: t.heading,
      intro: fill(t.intro, { student: nameOf(user) }),
      rows: rowsOf(t, values),
      next: t.next,
      link: { href: appLink(t.path), label: t.labels.button },
    }),
  };
};

// One chart in a list; mrns: Map chart id → MRN.
const chartLine = (c, mrns) => {
  const level = (ALLOCATION_LEVELS.find((l) => l.key === c.difficulty) || { label: c.difficulty }).label;
  return [c.id, mrns.get(c.id) && mrnLabel(mrns.get(c.id)), c.deptName, c.diseaseName, level].filter(Boolean).join(' · ');
};

// Pure. charts: [{ id, deptName, diseaseName, difficulty, expiresAt }]; mrns: Map chart id → MRN.
const buildChartsAddedEmail = ({ user, charts, left, mrns }) => {
  const t = A.chartsAdded;
  const values = {
    count: String(charts.length),
    left: String(left),
    expiresAt: [...new Set(charts.map((c) => date(c.expiresAt)).filter(Boolean))].join(' / '), // charts can come from two packs
  };
  return {
    subject: fill(t.subject, values),
    ...renderEmail({
      heading: t.heading,
      intro: fill(t.intro, { student: nameOf(user) }),
      rows: rowsOf(t, values),
      blocks: [{ title: t.labels.list, list: charts.map((c) => chartLine(c, mrns)) }],
      next: t.next,
      link: { href: appLink(t.path), label: t.labels.button },
    }),
  };
};

// Pure. charts = the ones that lock when the pack ends; unchosen = the balance that is lost then.
const buildPackEndingEmail = ({ user, pack, charts, unchosen, mrns }) => {
  const t = A.packEnding;
  const values = {
    student: nameOf(user),
    item: pack.name || 'your package',
    expiresAt: date(pack.expiresAt),
    locking: charts.length ? String(charts.length) : '',
    unchosen: unchosen ? String(unchosen) : '',
  };
  const list = charts.slice(0, t.listMax).map((c) => chartLine(c, mrns));
  if (charts.length > t.listMax) list.push(fill(t.more, { n: charts.length - t.listMax }));
  return {
    subject: fill(t.subject, values),
    ...renderEmail({
      heading: t.heading,
      intro: fill(t.intro, values),
      rows: rowsOf(t, values),
      blocks: list.length ? [{ title: t.labels.list, list }] : [],
      next: [unchosen > 0 && t.nextUnchosen, charts.length > 0 && t.nextLock].filter(Boolean).join(' '),
      link: { href: appLink(unchosen > 0 ? t.pathChoose : t.path), label: unchosen > 0 ? t.labels.choose : t.labels.button },
    }),
  };
};

const quietly = async (what, fn) => {
  if (!emailEnabled()) return { skipped: 'off' };
  try {
    return await fn();
  } catch (e) {
    console.warn(`[email] ${what}: ${e.message}`);
    return { failed: e.message };
  }
};

const welcomeEmail = (userId, password) =>
  quietly('welcome', async () => {
    if (!A.welcome.enabled) return { skipped: 'off' };
    const user = await User.findOneAndUpdate({ _id: userId, deletedAt: null, welcomeEmailedAt: null, createdAt: { $gte: since() } }, { welcomeEmailedAt: new Date() })
      .select('studentId')
      .lean();
    return user ? sendToUser(userId, (u) => buildWelcomeEmail({ ...u, studentId: user.studentId }, password)) : { skipped: 'sent before' };
  });

const purchaseEmails = (userId) =>
  quietly('purchase', async () => {
    if (!A.purchase.enabled) return { skipped: 'off' };
    const due = { student: userId, emailedAt: null, revokedAt: null, paidAt: { $gte: since() } };
    let sent = 0;
    for (const { _id } of await PurchaseGrant.find(due).select('_id').lean()) {
      const grant = await PurchaseGrant.findOneAndUpdate({ _id, emailedAt: null }, { emailedAt: new Date() }).lean();
      if (!grant) continue; // another request is sending it
      const payment = await Payment.findById(grant.payment).lean();
      if (payment) await sendToUser(userId, (user) => buildPurchaseEmail({ user, payment, grant }));
      sent += 1;
    }
    return { sent };
  });

// The website's server asks once per order (it keeps the record: this backend never writes home_payments).
const paymentFailedEmail = (userId, orderId) =>
  quietly('payment failed', async () => {
    const t = A.paymentFailed;
    if (!t.enabled) return { skipped: 'off' };
    const payment = await Payment.findOne({ orderId, user: userId, status: { $in: t.statuses }, 'failureNotice.at': { $gte: since() } }).lean();
    return payment ? sendToUser(userId, (user) => buildPaymentFailedEmail({ user, payment })) : { skipped: 'paid or too old' };
  });

const chartsAddedEmail = (userId, { charts, left }) =>
  quietly('charts added', async () => {
    if (!A.chartsAdded.enabled || !charts.length) return { skipped: 'off' };
    const mrns = await mrnsOf(charts.map((c) => c.id));
    return sendToUser(userId, (user) => buildChartsAddedEmail({ user, charts, left, mrns }));
  });

// The caller has claimed it (packReminder.service.js).
const packEndingEmail = (userId, data) => quietly('package ending', () => sendToUser(userId, (user) => buildPackEndingEmail({ user, ...data })));

module.exports = { buildWelcomeEmail, buildPurchaseEmail, buildPaymentFailedEmail, buildChartsAddedEmail, buildPackEndingEmail, chartsAddedEmail, packEndingEmail, welcomeEmail, purchaseEmails, paymentFailedEmail };
