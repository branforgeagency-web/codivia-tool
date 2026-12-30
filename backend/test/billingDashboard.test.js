const test = require('node:test');
const assert = require('node:assert');
const { dashboardOf } = require('../src/utils/billingDashboard');

const now = new Date('2026-12-30T00:00:00Z');
const bucket = (status, balance, followUps = [], payer = 'Payer A') => ({ kind: 'insurance', rows: [{ status, balance, payer }, { status: 'denied', balance: 999 }], followUps });
const accounts = [
  {
    _id: 'a1',
    accountNo: '100',
    patient: { name: 'Test, One' },
    balances: { insurance: 100.1, selfPay: 20.2 },
    buckets: [
      bucket('rejected', 500, [{ _id: 'old', status: 'created', amount: 500 }]),
      bucket('outstanding', 100.1, [
        { _id: 'f1', status: 'created', summary: { expectedAllowed: 300, payerAllowed: 200 } },
        { _id: 'f2', status: 'resolved', amount: 50 },
      ]),
      { kind: 'selfPay', rows: [{ status: 'outstanding', balance: 20.2 }] },
    ],
  },
  { _id: 'a2', accountNo: '200', balances: { insurance: 0 }, buckets: [bucket('closed', 0, [{ _id: 'f3', status: 'inProgress', kind: 'Denial', amount: -5, appealDeadline: new Date('2027-01-04T00:00:00Z') }], 'Payer B')] },
];

test('counts live insurance claims only, and open ones by status', () => {
  const { totals, statuses } = dashboardOf(accounts, now);
  assert.deepEqual(totals, { accounts: 2, claims: 2, openClaims: 1, balance: 120.3, openFollowUps: 2, underpaid: 100 });
  assert.deepEqual(statuses.map((s) => [s.key, s.count, s.balance]), [['outstanding', 1, 100.1], ['closed', 1, 0]]);
});

test('needs attention: open follow-ups, nearest appeal deadline first', () => {
  const { attention } = dashboardOf(accounts, now);
  assert.deepEqual(attention.map((f) => [f.id, f.kind, f.amount, f.appealDays]), [['f3', 'Denial', -5, 5], ['f1', 'Underpayment', 100, null]]);
});

test('no accounts gives zeros, not an error', () => {
  const d = dashboardOf([], now);
  assert.equal(d.totals.balance, 0);
  assert.deepEqual([d.statuses, d.payers, d.attention], [[], [], []]);
});
