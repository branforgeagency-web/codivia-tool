const test = require('node:test');
const assert = require('node:assert');
const { BillingAccount } = require('../src/models');
const { claimOf } = require('../src/utils/billingClaim');

const account = {
  _id: 'a1',
  accountNo: 'HAR-1',
  patient: { name: 'Test Patient', mrn: 'MRN-1', sex: 'Female', dob: '1984-03-11T12:00:00Z' },
  coverages: [{ rank: 1, payer: 'PAYER A', payerId: '335', planId: '612', plan: 'PLAN A', address: ['PO BOX 1', 'CITY ST 00000'], group: '7641 - METRO GROUP', subscriberId: 'SUB1' }],
  buckets: [
    { kind: 'insurance', tob: '131', fromDate: '2026-09-03T12:00:00Z', toDate: '2026-09-03T12:00:00Z', rows: [{ status: 'outstanding', form: 'E-UB', invoice: '111', payer: 'PAYER A' }],
      claim: { formName: 'FORM', formId: '9', clpId: '27', dx: ['M23.221'], claimErrors: [], events: [
        { at: '2026-09-10T21:45:00', type: 'created' }, { at: '2026-09-11T05:05:00', type: 'accepted' }, { at: '2026-09-10T22:00:00', type: 'bogus' } ] } },
    { kind: 'insurance', rows: [{ status: 'rejected', form: 'E-UB', invoice: '222', payer: 'PAYER A' }], claim: { events: [{ at: '2026-09-09T08:00:00', type: 'accepted' }] } },
  ],
  transactions: [
    { type: 'charge', revCode: '0360', revDesc: 'Operating room', hcpcs: '29881', svcDate: '2026-09-03T12:00:00Z', qty: 1, amount: 2417 },
    { type: 'charge', revCode: '0360', revDesc: 'Operating room', hcpcs: '29881', svcDate: '2026-09-03T12:00:00Z', qty: 1, amount: 2417 },
    { type: 'charge', revCode: '0300', revDesc: 'Lab', hcpcs: '89051', svcDate: '2026-09-03T12:00:00Z', qty: 1, amount: 404 },
    { type: 'payment', amount: -100 },
  ],
};

test('claim view: state, events, totals and UB-04 values', () => {
  const c = claimOf(account, '111');
  assert.strictEqual(c.stateKey, 'accepted');
  assert.deepStrictEqual(c.events.map((e) => e.type), ['accepted', 'created']);
  assert.strictEqual(c.totalCharges, 5238);
  assert.strictEqual(c.bucketType, 'Primary Claim');
  assert.strictEqual(c.system.plan, 'PLAN A [612]');
  assert.strictEqual(c.paper, false);
  assert.deepStrictEqual(c.ub.lines.map((l) => [l.revCode, l.units, l.charges]), [['0300', 1, 404], ['0360', 2, 4834]]);
  assert.strictEqual(c.ub.tob, '0131');
  assert.strictEqual(c.ub.from, '090326');
  assert.strictEqual(c.ub.birthdate, '03111984');
  assert.deepStrictEqual(c.ub.dx, ['M23221']);
  assert.strictEqual(c.ub.insured[0].groupNo, '7641');
  assert.strictEqual(c.ub.insured[0].groupName, 'METRO GROUP');
});

test('a rejected claim stays rejected; unknown invoice gives null', () => {
  assert.strictEqual(claimOf(account, '222').stateKey, 'rejected');
  assert.strictEqual(claimOf(account, '999'), null);
});

test('the account model keeps claim events with their type', () => {
  const doc = new BillingAccount({ accountNo: 'X', buckets: [{ kind: 'insurance', claim: { events: [{ at: new Date(), type: 'accepted', comment: 'ok' }], claimErrors: [{ code: 'A3', message: 'm' }] } }] });
  assert.strictEqual(doc.validateSync(), undefined);
  assert.strictEqual(doc.buckets[0].claim.events[0].type, 'accepted');
});
