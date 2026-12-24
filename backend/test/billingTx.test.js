const test = require('node:test');
const assert = require('node:assert');
const { txDetail, bucketTransactions } = require('../src/utils/billingTx');

const account = (writeOffFrom = 'expected') => ({
  accountNo: 'HAR-1',
  finClass: 'Contract',
  accountClass: 'Outpatient',
  coverages: [{ rank: 1, payer: 'PAYER A', payerId: '335', finClass: 'Commercial', plan: 'A PPO' }],
  buckets: [
    {
      kind: 'insurance',
      rows: [{ invoice: 'INV1' }],
      expected: { lines: [{ allowed: 700 }] },
      remit: { writeOffFrom },
      balances: { contractual: -300 },
    },
  ],
});

const payment = (lines, amounts = {}) => ({
  type: 'payment',
  payer: 'PAYER A',
  bucketKind: 'insurance',
  detail: { method: 'check', origin: 'era', amounts, lines },
});

test('payment: not allowed, remit codes and actions are worked out from the 835 lines', () => {
  const d = txDetail(
    payment([
      { billed: 600, allowed: 400, paid: 400, adjustments: [{ group: 'CO', code: '45', amount: 200 }] },
      { billed: 400, allowed: 200, paid: 150, adjustments: [{ group: 'CO', code: '45', amount: 200 }, { group: 'PR', code: '2', amount: 50 }] },
    ]),
    account()
  );
  assert.strictEqual(d.amounts.billed, 1000);
  assert.strictEqual(d.amounts.allowed, 600);
  assert.strictEqual(d.amounts.notAllowed, 400);
  assert.strictEqual(d.amounts.patResp, 50);
  assert.deepStrictEqual(
    d.remitCodes.map((r) => [r.group + r.code, r.amount, r.action, r.lines]),
    [
      ['CO45', 400, 1, [0, 1]],
      ['PR2', 50, 2, [1]],
    ]
  );
  // write-off already posted from expected → no new adjustment; 700 expected vs 600 allowed → underpayment
  assert.deepStrictEqual(
    d.actions.map((a) => a.code),
    [1, 2, 7]
  );
  assert.match(d.actions[0].result, /No new adjustment/);
  assert.match(d.actions[2].result, /Underpayment of 100\.00/);
  assert.strictEqual(d.contractual.newAdjustment, 0);
  assert.strictEqual(d.contractual.variance, 100);
  assert.strictEqual(d.subtitle, 'Check Payment posted from Electronic Remittance');
  assert.strictEqual(d.summary.postedTo, 'Primary Insurance - PAYER A [335]');
});

test('payment: write-off from the payer posts the not-allowed amount left after what is posted', () => {
  const d = txDetail(payment([{ billed: 1000, allowed: 600, paid: 600, adjustments: [{ group: 'CO', code: '45', amount: 400 }] }]), account('payer'));
  assert.strictEqual(d.contractual.newAdjustment, 100); // 400 not allowed - 300 already posted
  assert.match(d.actions[0].result, /Adjustment posted: 100\.00/);
});

test('financial class: from the payer on the payment, self-pay without one, bucket for an adjustment', () => {
  assert.strictEqual(txDetail(payment([]), account()).finClass.txFinClass, 'Commercial');
  assert.strictEqual(txDetail({ type: 'payment', bucketKind: 'insurance' }, account()).finClass.txFinClass, 'Self-pay');
  assert.strictEqual(txDetail({ type: 'adjustment', bucketKind: 'insurance' }, account()).finClass.txFinClass, 'Contract');
  assert.strictEqual(txDetail({ type: 'charge' }, account()), undefined);
});

test('bucketTransactions: the live bucket gets its transactions, without $0 charges; a rejected claim gets none', () => {
  const rejected = { kind: 'insurance', rows: [{ status: 'rejected' }] };
  const live = { kind: 'insurance', rows: [{ status: 'outstanding' }] };
  const prebilled = { kind: 'prebilled', rows: [{ status: 'closed' }] };
  const acct = {
    buckets: [prebilled, rejected, live],
    transactions: [
      { txNo: 1, type: 'charge', amount: 100, bucketKind: 'insurance' },
      { txNo: 2, type: 'charge', amount: 0, bucketKind: 'insurance' },
      { txNo: 3, type: 'payment', amount: -60, bucketKind: 'insurance' },
      { txNo: 4, type: 'payment', amount: -10, bucketKind: 'selfPay' },
      { txNo: 5, type: 'adjustment', system: true, amount: -100, bucketKind: 'prebilled' },
    ],
  };
  const nos = (b) => bucketTransactions(b, acct).map((t) => t.txNo);
  assert.deepStrictEqual(nos(live), [1, 3]);
  assert.deepStrictEqual(nos(rejected), []);
  assert.deepStrictEqual(nos(prebilled), [1, 5]);
});
