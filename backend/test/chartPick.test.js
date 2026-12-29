const test = require('node:test');
const assert = require('node:assert');
const { balanceOf, deptsOf, packView, planGrants } = require('../src/services/purchaseGrant.service');
const { grantScope } = require('../src/services/studentAccess.service');
const { spendable } = require('../src/services/chartPick.service');
const { GRANT_MODE } = require('../src/config/chartPicks');

const now = new Date('2026-12-28T00:00:00Z');
const day = (n) => new Date(now.getTime() + n * 86400000);
const charts = (...ids) => ids.map((id) => ({ chart: id, dept: id.split('-')[0], openedAt: null }));
const pack = (id, extra = {}) => ({ _id: id, payment: 'p' + id, mode: GRANT_MODE.PICKS, chartCount: 5, charts: [], expiresAt: day(30), revokedAt: null, ...extra });

test('a purchase without a department becomes a balance; one with a department keeps its range', () => {
  const pay = (id, snap) => ({ _id: id, status: 'captured', paidAt: now, packageSnapshot: { name: 'P', chartCount: 30, accessDays: 30, ...snap } });
  const { creates } = planGrants({ student: 's', payments: [pay('a', {}), pay('b', { dept: 'CARDIO', chartStart: 1, chartEnd: 30 })], grants: [], allocations: [], now });
  assert.deepEqual(creates.map((g) => [g.mode, g.chartCount, g.dept, g.start]), [['picks', 30, undefined, undefined], ['range', 30, 'CARDIO', 1]]);
});

test('balance counts open balance packs only', () => {
  const grants = [
    pack('1', { charts: charts('A-1', 'B-1') }),
    pack('2', { expiresAt: day(-1) }),
    pack('3', { revokedAt: day(-1) }),
    pack('4', { mode: GRANT_MODE.RANGE }),
  ];
  assert.deepEqual(balanceOf(grants, now), { total: 5, picked: 2, left: 3, free: 0 });
});

test('the pack that ends first is spent first; full and ended packs are skipped', () => {
  const grants = [pack('late', { expiresAt: day(60) }), pack('never', { expiresAt: null }), pack('soon', { expiresAt: day(5) }), pack('full', { chartCount: 1, charts: charts('A-1') }), pack('ended', { expiresAt: day(-1) })];
  assert.deepEqual(spendable(grants, now).map((g) => g._id), ['soon', 'late', 'never']);
});

test('one pack can reach into several departments', () => {
  const g = pack('1', { charts: charts('A-1', 'A-2', 'B-1') });
  assert.deepEqual(deptsOf(g), ['A', 'B']);
  assert.deepEqual(grantScope(g, 'A').match, { dept: 'A', _id: { $in: ['A-1', 'A-2'] } });
  assert.equal(grantScope(g, 'C'), null);
  const view = packView(g, now, 'A');
  assert.deepEqual([view.available, view.inDept, view.state, view.range], [3, 2, 'active', null]);
});

test('free charts: once per account, no expiry, used after packs that end', async (t) => {
  const { giveFreeCharts } = require('../src/services/purchaseGrant.service');
  const { FREE_CHARTS } = require('../src/config/chartPicks');
  const { PurchaseGrant, User } = require('../src/models');
  t.mock.method(User, 'find', (q) => ({ select: () => ({ lean: async () => (assert.equal(q.role, 'student'), [{ _id: 's1' }]) }) }));
  let rows;
  t.mock.method(PurchaseGrant, 'insertMany', async (r) => { rows = r; throw Object.assign(new Error('dup'), { code: 11000 }); });
  await giveFreeCharts({ _id: 's1' }); // given by another request: not an error
  assert.equal(rows[0].payment, 's1'); // unique index on payment = once per account
  assert.equal(rows[0].chartCount, FREE_CHARTS.count);
  assert.equal(rows[0].paidAt, undefined); // no purchase email
  const free = pack('f', { free: true, expiresAt: null });
  assert.deepEqual(balanceOf([free, pack('b')], now), { total: 10, picked: 0, left: 10, free: 5 });
});
