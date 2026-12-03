const test = require('node:test');
const assert = require('node:assert');
const { gradeWork } = require('../src/utils/gradeWork');

const chart = {
  answerKey: [
    { type: 'PDx', code: 'S72.031A', poa: 'Y' },
    { type: 'DRG', code: '521' },
  ],
  keyMeta: { disp: '03 Skilled nursing facility' },
};
const sub = (disp) => ({ dx: [{ code: 'S72.031A', poa: 'Y', cls: 'principal' }], pcs: [], drg: '521 — Hip replacement', disp });
const dispCheck = (r) => r.checks.find((c) => c.kind === 'abs');

test('discharge disposition is matched by its UB-04 code, not the wording', () => {
  assert.equal(dispCheck(gradeWork(chart, sub('03 · SNF'))).ok, true);
  assert.equal(dispCheck(gradeWork(chart, sub('06 · Home health'))).ok, false);
  assert.equal(dispCheck(gradeWork(chart, sub(''))).ok, false);
  assert.equal(dispCheck(gradeWork({ ...chart, keyMeta: { disp: '3 SNF' } }, sub('03 · SNF'))).ok, true);
});

test('the MS-DRG is matched by its number', () => {
  assert.equal(gradeWork(chart, sub('03 · SNF')).drgOk, true);
});
