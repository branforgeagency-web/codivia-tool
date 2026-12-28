const { test } = require('node:test');
const assert = require('node:assert/strict');
const { buildWelcomeEmail, buildPurchaseEmail, buildPaymentFailedEmail, buildChartsAddedEmail } = require('../src/email/account');
const { ACCOUNT_EMAILS: A } = require('../src/config/emails');

const user = { name: 'Ravi', email: 'ravi@example.com', password: 'stored-hash' };
const payment = { amount: 269, orderId: 'order_1', paymentId: 'pay_1', coupon: { code: 'WELCOME10', price: 299, discount: 30 } };
const pack = { name: '30 Charts Pack', chartCount: 30, charts: [], paidAt: new Date('2026-12-28T06:00:00Z'), expiresAt: new Date('2027-01-27T06:00:00Z') };

test('welcome email: login email and the password as typed, never the stored one', () => {
  const m = buildWelcomeEmail({ ...user, studentId: 'STU-1' }, 'Te<st&1234');
  assert.ok(m.html.includes('Te&lt;st&amp;1234')); // shown as typed, not read as HTML
  for (const s of ['Ravi', 'ravi@example.com', 'STU-1', 'Te<st&1234']) assert.ok(m.text.includes(s), s);
  for (const part of [m.subject, m.text, m.html]) assert.ok(!part.includes(user.password));
  assert.ok(buildWelcomeEmail(user).text.includes(A.welcome.passwordText)); // not passed on
});

test('purchase email: what was bought, the discount and what was paid', () => {
  const m = buildPurchaseEmail({ user, payment, grant: pack });
  assert.ok(m.subject.includes('30 Charts Pack'));
  for (const s of ['₹299', 'WELCOME10', '₹30', '₹269', 'order_1', 'pay_1', A.purchase.nextPicks]) assert.ok(m.text.includes(s), s);
});

test('purchase email: charts bought by name are ready, and no coupon means no discount row', () => {
  const m = buildPurchaseEmail({ user, payment: { ...payment, coupon: null }, grant: { ...pack, chartCount: 1, charts: [{ chart: 'A-1' }] } });
  assert.ok(m.text.includes(A.purchase.nextReady));
  assert.ok(!m.text.includes(A.purchase.labels.discount));
});

test('failed payment email: what was tried and why it failed', () => {
  const failureNotice = { paymentId: 'pay_9', method: 'card', reason: 'Domestic cards only.', at: new Date('2026-12-28T08:26:34Z') };
  const m = buildPaymentFailedEmail({ user, payment: { amount: 99, orderId: 'order_9', packageSnapshot: { name: '10 chart pack', chartCount: 10 }, failureNotice } });
  assert.ok(m.subject.includes('10 chart pack'));
  for (const s of ['Ravi', '₹99', 'Domestic cards only.', 'Card', 'order_9', 'pay_9', A.paymentFailed.next]) assert.ok(m.text.includes(s), s);
});

test('charts added email: every chart with its MRN and department, and the balance (also when it is 0)', () => {
  const charts = [
    { id: 'EM-0001', deptName: 'Emergency Medicine', difficulty: 'moderate', expiresAt: pack.expiresAt },
    { id: 'IM-0002', deptName: 'Internal Medicine', difficulty: 'beginner', expiresAt: pack.expiresAt },
  ];
  const m = buildChartsAddedEmail({ user, charts, left: 0, mrns: new Map([['EM-0001', 'MRN0000001'], ['IM-0002', 'I621894']]) });
  assert.ok(m.subject.includes('2'));
  for (const s of ['EM-0001 · MRN0000001 · Emergency Medicine', 'IM-0002 · MRN I621894 · Internal Medicine', 'Left to choose: 0']) assert.ok(m.text.includes(s), s);
  assert.equal(m.text.split('Access until').length, 2);
});
