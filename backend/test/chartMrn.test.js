const { test } = require('node:test');
const assert = require('node:assert/strict');
const { formatMrn, mrnLabel, mrnOf, mrnSearch, withMrn } = require('../src/utils/chartMrn');

test('numbers have a fixed length and count up', () => {
  assert.deepEqual([1, 2, 10, 12345678].map(formatMrn), ['MRN0000001', 'MRN0000002', 'MRN0000010', 'MRN12345678']);
});

test('the word MRN is never written twice', () => {
  assert.deepEqual(['MRN0000001', 'I621894'].map(mrnLabel), ['MRN0000001', 'MRN I621894']);
});

test('MRN of a chart: the banner first, then the record header', () => {
  assert.equal(mrnOf({ encounter: { mrn: '0000001' }, record: 'NOTE\nMRN: M99' }), '0000001');
  assert.equal(mrnOf({ record: 'NOTE\nMRN: I621894   Account #: V1' }), 'I621894');
  assert.equal(mrnOf({ record: 'NOTE' }), '');
});

test("the file's MRN is replaced everywhere in the chart; other numbers stay", () => {
  const out = withMrn(
    {
      record: 'NOTE\nMRN: M123   Account #: M123\nOutside hospital MRN: ZZ-9\nMRN: M1234',
      documents: [{ key: 'd1', title: 'Labs', body: 'Medical Record Number: M123' }],
      encounter: { mrn: 'M123', dos: '01/02/2026' },
    },
    'MRN0000007',
  );
  assert.deepEqual(out.encounter, { mrn: 'MRN0000007', dos: '01/02/2026' });
  assert.equal(out.record, 'NOTE\nMRN: MRN0000007   Account #: M123\nOutside hospital MRN: ZZ-9\nMRN: M1234');
  assert.equal(out.documents[0].body, 'Medical Record Number: MRN0000007');
  assert.ok(!('previousRecords' in out)); // left out = kept by the edit form
});

test('a typed MRN is never used, and a chart without one gets none from an edit', () => {
  assert.equal(withMrn({ encounter: { mrn: 'TYPED' } }, '0000002').encounter.mrn, '0000002');
  assert.equal(withMrn({ encounter: { mrn: 'TYPED' } }, '').encounter, undefined);
});

test('search finds part of the number and treats symbols as text', () => {
  const [banner, record] = mrnSearch('621');
  assert.ok(banner['encounter.mrn'].test('0062100'));
  assert.ok(record.record.test('NOTE\nMRN: I621894'));
  assert.ok(!record.record.test('NOTE\nMRN: I999 Account #: 621'));
  assert.ok(!mrnSearch('.*')[0]['encounter.mrn'].test('0000001'));
});
