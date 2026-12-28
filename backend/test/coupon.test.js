const { test } = require('node:test');
const assert = require('node:assert/strict');
const { stateOf } = require('../src/services/coupon.service');
const { createCoupon } = require('../src/validations/coupon.validation');
const { COUPON_STATE: S } = require('../src/config/coupons');
const { fill } = require('../src/utils/text');

const now = new Date('2026-12-28T00:00:00Z');
const day = (n) => new Date(now.getTime() + n * 86400000);

test('coupon state follows the switch first, then the dates', () => {
  const state = (c) => stateOf({ isActive: true, ...c }, now);
  assert.equal(state({}), S.ACTIVE);
  assert.equal(state({ startsAt: day(-1), endsAt: day(1) }), S.ACTIVE);
  assert.equal(state({ startsAt: day(1) }), S.SCHEDULED);
  assert.equal(state({ endsAt: now }), S.EXPIRED);
  assert.equal(state({ isActive: false, endsAt: day(-1) }), S.DISABLED);
});

test('coupon form: the code is saved in capitals; bad codes and values are refused', () => {
  const check = (body) => createCoupon.body.validate({ type: 'percent', value: 10, ...body });
  assert.equal(check({ code: 'welcome10' }).value.code, 'WELCOME10');
  for (const bad of [{ code: 'a b' }, { code: 'AB' }, { code: 'OK10', value: 0 }, { code: 'OK10', type: 'free' }]) {
    assert.ok(check(bad).error, JSON.stringify(bad));
  }
});

test('text templates: values and plurals', () => {
  assert.equal(fill('{n} chart(s) for {who}', { n: 1, who: 'Asha' }), '1 chart for Asha');
  assert.equal(fill('{n} chart(s), {unknown}', { n: 3 }), '3 charts, {unknown}');
});
