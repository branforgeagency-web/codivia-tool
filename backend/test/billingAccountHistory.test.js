const test = require('node:test');
const assert = require('node:assert');
const { accountHistoryOf, isSystemUser } = require('../src/utils/billingAccountHistory');

const account = {
  history: [
    { _id: 'n1', type: 'accountNotes', at: '2026-09-03T09:04:00', noteType: 'Acct Sts', summary: 'Created', user: 'Background, User' },
    { _id: 'n2', type: 'guarantorNotes', at: '2026-10-01T08:00:00', noteType: 'Statement', summary: 'Run', user: 'Lee, Sam', priority: true, status: 'inactive' },
    { _id: 'bad', type: 'nope', at: '2026-10-01T08:00:00' },
  ],
  transactions: [
    { _id: 't1', type: 'charge', postDate: '2026-09-03' },
    { _id: 't2', type: 'payment', postDate: '2026-10-11', procCode: '4055', procDesc: 'INSURANCE PAYMENT', amount: -5, bucketKind: 'insurance', detail: { origin: 'era' } },
    { _id: 't3', type: 'adjustment', postDate: '2026-10-12', procCode: '2101', procDesc: 'ADMIN', amount: 5, reversalOf: 4, bucketKind: 'insurance' },
  ],
  buckets: [
    {
      kind: 'insurance',
      history: [
        { _id: 'h1', at: '2026-09-10T10:00:00', type: 'claimAccepted', user: 'Background, User' },
        { _id: 'h2', at: '2026-09-11T10:00:00', type: 'followUpNote', detail: 'Called', user: 'Lee, Sam' },
        { _id: 'h3', at: '2026-09-12T10:00:00', type: 'accountNote', detail: 'Note', user: 'Lee, Sam' },
      ],
    },
  ],
};

test('account history merges stored, posted and bucket entries, newest first', () => {
  const h = accountHistoryOf(account);
  assert.deepStrictEqual(h.map((e) => e._id), ['tx-t3', 'tx-t2', 'n2', 'bh-h3', 'bh-h2', 'bh-h1', 'n1']);
  const byId = Object.fromEntries(h.map((e) => [e._id, e]));
  assert.strictEqual(byId['tx-t2'].type, 'pmtAdj');
  assert.strictEqual(byId['tx-t2'].noteType, 'Payment');
  assert.strictEqual(byId['tx-t2'].user, 'Interface, Remittance');
  assert.strictEqual(byId['tx-t3'].noteType, 'Reversal');
  assert.strictEqual(byId['bh-h1'].type, 'bucketSysActs');
  assert.strictEqual(byId['bh-h2'].type, 'followUpActivities');
  assert.strictEqual(byId['bh-h3'].type, 'bucketActivities');
  assert.strictEqual(byId['bh-h3'].bucket, 'Insurance');
});

test('notes keep level, priority, status and system flag; activities do not get note fields', () => {
  const h = Object.fromEntries(accountHistoryOf(account).map((e) => [e._id, e]));
  assert.strictEqual(h.n1.level, 'Acct');
  assert.strictEqual(h.n1.system, true);
  assert.strictEqual(h.n1.statusLabel, 'Active');
  assert.strictEqual(h.n2.level, 'Guar');
  assert.strictEqual(h.n2.priority, true);
  assert.strictEqual(h.n2.status, 'inactive');
  assert.strictEqual(h['bh-h3'].status, '');
  assert.strictEqual(isSystemUser('Interface, Eligibility'), true);
  assert.strictEqual(isSystemUser('Backgrounder, Sam'), false);
});
