const test = require('node:test');
const assert = require('node:assert');
const { planGrants, grantState, isGrantOpen, lockOf } = require('../src/services/purchaseGrant.service');
const { expiryOf } = require('../src/utils/purchaseExpiry');
const { stateOf } = require('../src/services/purchase.service');

const now = new Date('2026-12-08T10:30:00Z');
const pay = (id, extra = {}) => ({
  _id: id,
  status: 'captured',
  paidAt: new Date('2026-12-01T10:30:00Z'),
  packageSnapshot: { name: 'Starter', dept: 'cardio', chartCount: 50, level: 'beginner', accessDays: 30 },
  ...extra,
});

test('expiry = saved date, else paid date + access days, else never', () => {
  assert.equal(expiryOf(pay('a', { accessExpiresAt: new Date('2027-02-01') })).toISOString(), new Date('2027-02-01').toISOString());
  assert.equal(expiryOf(pay('a')).toISOString(), '2026-12-31T10:30:00.000Z');
  assert.equal(expiryOf(pay('a', { packageSnapshot: { dept: 'X', chartCount: 1 } })), null);
  assert.equal(stateOf(pay('a', { paidAt: new Date('2026-10-01') }), now), 'expired'); // 30 days passed, no saved date
});

test('a new pack takes the next charts of its level, after the admin allocation and earlier packs', () => {
  const { creates } = planGrants({
    student: 's1',
    payments: [pay('p2', { paidAt: new Date('2026-12-05') }), pay('p1')],
    grants: [],
    allocations: [{ dept: 'CARDIO', level: 'beginner', end: 20 }],
    now,
  });
  assert.deepEqual(creates.map((g) => [String(g.payment), g.dept, g.start, g.end]), [
    ['p1', 'CARDIO', 21, 70],
    ['p2', 'CARDIO', 71, 120],
  ]);
});

test('each level counts on its own; a payment is granted once; refunds revoke', () => {
  const grants = [{ _id: 'g1', payment: 'p1', dept: 'CARDIO', level: 'beginner', start: 1, end: 50, expiresAt: new Date('2026-12-31T10:30:00Z'), revokedAt: null }];
  const { creates, updates } = planGrants({
    student: 's1',
    payments: [
      pay('p1', { status: 'refunded', refundedAt: new Date('2026-12-07') }),
      pay('p3', { packageSnapshot: { name: 'Adv', dept: 'CARDIO', chartCount: 10, level: 'advanced', accessDays: 30 } }),
      pay('p4', { status: 'refunded' }), // refunded before it was granted: nothing
    ],
    grants,
    allocations: [],
    now,
  });
  assert.deepEqual(creates.map((g) => [String(g.payment), g.level, g.start, g.end]), [['p3', 'advanced', 1, 10]]);
  assert.equal(updates.length, 1);
  assert.equal(updates[0].revokedAt.toISOString(), new Date('2026-12-07').toISOString());
});

test('nothing changes when grants are already in step', () => {
  const p = pay('p1');
  const grants = [{ _id: 'g1', payment: 'p1', dept: 'CARDIO', level: 'beginner', start: 1, end: 50, expiresAt: expiryOf(p), revokedAt: null }];
  assert.deepEqual(planGrants({ student: 's1', payments: [p], grants, allocations: [], now }), { creates: [], updates: [] });
});

test('pack state and chart lock', () => {
  const g = { name: 'Starter', chartCount: 50, expiresAt: new Date('2026-12-01'), revokedAt: null };
  assert.equal(isGrantOpen(g, now), false);
  assert.equal(grantState(g, now, 50), 'expired');
  assert.equal(grantState({ ...g, expiresAt: null }, now, 30), 'waiting');
  assert.equal(grantState({ ...g, revokedAt: new Date() }, now, 50), 'refunded');
  const lock = lockOf([g]);
  assert.equal(lock.key, 'expired');
  assert.match(lock.hint, /Starter access ended on 01 Dec 2026/);
});

test('the set picked on the home page is unlocked as is; re-buying an expired set opens it again', () => {
  const set = (id, chartStart, chartEnd, paidAt) =>
    pay(id, { paidAt: new Date(paidAt), packageSnapshot: { name: '10 chart pack', dept: 'CARDIO', level: 'beginner', chartCount: 10, chartStart, chartEnd, accessDays: 30 } });
  const old = { _id: 'g1', payment: 'p1', dept: 'CARDIO', level: 'beginner', start: 1, end: 10, expiresAt: new Date('2026-11-01'), revokedAt: null };
  const { creates } = planGrants({
    student: 's1',
    payments: [set('p1', 1, 10, '2026-10-02'), set('p2', 1, 10, '2026-12-05'), set('p3', 11, 20, '2026-12-06')],
    grants: [{ ...old, expiresAt: expiryOf(set('p1', 1, 10, '2026-10-02')) }],
    allocations: [],
    now,
  });
  assert.deepEqual(creates.map((g) => [String(g.payment), g.start, g.end, g.chartCount]), [
    ['p2', 1, 10, 10], // same set again: 1–10 open again
    ['p3', 11, 20, 10], // other set: only 11–20
  ]);
});
