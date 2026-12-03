// Inpatient (IPDRG) weighted score: DRG with partial credit, CC / MCC capture, abstract, query.
const test = require('node:test');
const assert = require('node:assert');
const { gradeWork } = require('../src/utils/gradeWork');

const chart = {
  answerKey: [
    { type: 'PDx', code: 'S72.031A', poa: 'Y' },
    { type: 'SDx', code: 'I50.33', poa: 'N' }, // MCC
    { type: 'SDx', code: 'E87.1', poa: 'Y' }, // CC
    { type: 'SDx', code: 'W01.0XXA', poa: '1' },
    { type: 'PCS', code: '0SRR019' },
    { type: 'DRG', code: '521' },
  ],
  keyMeta: { disp: '03 SNF', ip: { admitType: '1 · Emergency', queryExpected: 'no' } },
  patient: { age: 81 },
  encounter: { admit: '2026-03-14', discharge: '2026-03-19' },
};
const dx = (codes) => codes.map(([code, poa], i) => ({ code, poa, cls: i ? 'secondary' : 'principal' }));
const perfect = {
  dx: dx([['S72.031A', 'Y'], ['I50.33', 'N'], ['E87.1', 'Y'], ['W01.0XXA', '1']]),
  pcs: ['0SRR019'],
  drg: '521 — Hip Replacement with Principal Diagnosis of Hip Fracture with MCC',
  disp: '03 · SNF',
  draft: { abs: { admitType: '1 · Emergency', admitSrc: '' } },
};
const part = (r, k) => r.ip.rubric.find((p) => p.key === k);

test('a fully correct inpatient chart scores 100 with the DRG weights stored', () => {
  const r = gradeWork(chart, perfect);
  assert.equal(r.accuracy, 100);
  assert.equal(r.ip.drg.mine, '521');
  assert.equal(r.ip.drg.grouped, '521');
  assert.ok(r.ip.drg.keyWeight > 0);
});

test('missing the MCC drops the DRG one severity level: partial DRG credit and CC / MCC loss', () => {
  const r = gradeWork(chart, {
    ...perfect,
    dx: dx([['S72.031A', 'Y'], ['E87.1', 'Y'], ['W01.0XXA', '1']]),
    drg: '522 — Hip Replacement with Principal Diagnosis of Hip Fracture without MCC',
  });
  assert.equal(part(r, 'drg').earned, 10);
  assert.ok(r.ip.drg.partial);
  assert.ok(part(r, 'ccmcc').earned < 15);
  assert.equal(part(r, 'sdx').earned, 10); // W01.0XXA is not a CC
  assert.ok(r.accuracy < 100);
});

test('a query sent when none was needed loses the query points; parts without a key are left out', () => {
  const r = gradeWork({ ...chart, queried: true }, perfect);
  assert.equal(part(r, 'query').earned, 0);
  const noQuery = gradeWork({ ...chart, keyMeta: { disp: '03 SNF' } }, perfect);
  assert.equal(part(noQuery, 'query').earned, null);
  assert.equal(noQuery.accuracy, 100);
});
