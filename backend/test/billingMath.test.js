const test = require('node:test');
const assert = require('node:assert');
const { linesAllowed, varianceOf, varianceKind, daysLeft } = require('../src/utils/billingMath');

const KINDS = { under: 'Underpayment', over: 'Overpayment' };

test('expected allowed is the sum of the lines that have one', () => {
  assert.strictEqual(linesAllowed([{ allowed: 270.68 }, { allowed: 191.62 }, { allowed: 5970.37 }, { allowed: null }]), 6432.67);
  assert.strictEqual(linesAllowed([{ allowed: null }]), null);
});

test('variance = expected allowed - payer allowed, kind from its sign', () => {
  const v = varianceOf({ expectedAllowed: 6432.67, payerAllowed: 5035.64 });
  assert.strictEqual(v, 1397.03);
  assert.strictEqual(varianceKind(v, KINDS), 'Underpayment');
  assert.strictEqual(varianceKind(-12, KINDS), 'Overpayment');
  assert.strictEqual(varianceKind(0, KINDS), '');
  assert.strictEqual(varianceOf({ expectedAllowed: 10 }), null);
});

test('appeal days count down to the deadline and stop at 0', () => {
  const now = new Date('2026-01-01T00:00:00Z');
  assert.strictEqual(daysLeft(new Date('2026-01-11T00:00:00Z'), now), 10);
  assert.strictEqual(daysLeft(new Date('2025-12-01T00:00:00Z'), now), 0);
  assert.strictEqual(daysLeft(null, now), null);
});

test('reimbursement summary: expected from lines, payer from the 835, posted from balances', () => {
  const { reimbursementOf } = require('../src/utils/billingMath');
  const r = reimbursementOf({
    expected: { billed: 9893.17, lines: [{ allowed: 6000 }, { allowed: 432.67 }] },
    remit: { billed: 9893.17, allowed: 5035.64, writeOffFrom: 'expected' },
    balances: { payments: -5035.64, contractual: -3460.5 },
  });
  assert.deepStrictEqual(r.expected, { billed: 9893.17, allowed: 6432.67, notAllowed: 3460.5 });
  assert.strictEqual(r.payer.notAllowed, 4857.53);
  assert.strictEqual(r.payer.denied, null);
  assert.deepStrictEqual(r.posted, { paid: 5035.64, writeOff: 3460.5 });
  assert.strictEqual(r.writeOffFrom, 'expected');
});
