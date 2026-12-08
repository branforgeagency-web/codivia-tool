const test = require('node:test');
const assert = require('node:assert');
const { stateOf } = require('../src/services/purchase.service');

const now = new Date('2026-12-08T00:00:00Z');

test('captured purchases are active until they expire; no expiry = always active', () => {
  assert.equal(stateOf({ status: 'captured', accessExpiresAt: null }, now), 'active');
  assert.equal(stateOf({ status: 'captured', accessExpiresAt: new Date('2027-01-01') }, now), 'active');
  assert.equal(stateOf({ status: 'captured', accessExpiresAt: new Date('2026-12-01') }, now), 'expired');
});

test('refunded wins over the expiry date', () => {
  assert.equal(stateOf({ status: 'refunded', accessExpiresAt: null }, now), 'refunded');
});
