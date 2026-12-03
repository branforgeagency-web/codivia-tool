// CODIVIA Grouper against cases whose MS-DRG v44 assignment is known.
const test = require('node:test');
const assert = require('node:assert');
const { group } = require('../src/utils/msdrgGrouper');

const hip = {
  pdx: 'S72.031A',
  sdx: [
    { code: 'I13.0', poa: 'Y' },
    { code: 'I50.33', poa: 'N' },
    { code: 'E87.1', poa: 'Y' },
    { code: 'D62', poa: 'N' },
    { code: 'W01.0XXA', poa: '1' },
  ],
  pcs: ['0SRR019', '30233N1'],
  disp: '03 · SNF',
  age: 81,
  discharge: '2026-03-19',
};
const drg = (input) => group(input).drg;

test('surgical: hip replacement with a hip fracture PDX groups to 521 / 522 by MCC', () => {
  const r = group(hip);
  assert.equal(r.drg, '521');
  assert.equal(r.mdc, '08');
  assert.equal(r.type, 'Surgical');
  assert.ok(r.weight > 2);
  assert.deepEqual(r.family.map((f) => f.drg), ['521', '522']);
  assert.equal(r.impact.find((x) => x.code === 'I5033').without, '522');
  assert.equal(drg({ ...hip, sdx: hip.sdx.filter((x) => x.code !== 'I50.33') }), '522');
  assert.ok(r.warnings.some((w) => /post-acute/i.test(w))); // SNF discharge on a post-acute DRG
});

test('medical: the same fracture without surgery groups to the fracture DRGs', () => {
  assert.equal(drg({ ...hip, pcs: [] }), '535');
});

test('three-level medical family follows the highest CC / MCC', () => {
  const pn = (sdx) => drg({ pdx: 'J18.9', sdx, pcs: [], age: 70 });
  assert.equal(pn([{ code: 'I10', poa: 'Y' }]), '195');
  assert.equal(pn([{ code: 'E87.1', poa: 'Y' }]), '194');
  assert.equal(pn([{ code: 'J96.01', poa: 'Y' }]), '193');
});

test('sepsis: MCC, no MCC and mechanical ventilation >96 hours', () => {
  const s = (sdx, pcs = []) => drg({ pdx: 'A41.51', sdx, pcs, age: 74 });
  assert.equal(s([{ code: 'G93.41', poa: 'Y' }, { code: 'N17.9', poa: 'Y' }]), '871');
  assert.equal(s([{ code: 'N17.9', poa: 'Y' }]), '872');
  assert.equal(s([], ['5A1955Z']), '870');
});

test('a CC / MCC is ignored when it is excluded by the principal diagnosis', () => {
  // I50.23 as a secondary to a heart failure PDX of the same family does not count.
  const r = group({ pdx: 'I50.23', sdx: [{ code: 'I50.33', poa: 'Y' }], pcs: [], age: 72 });
  const x = r.codes.find((c) => c.code === 'I5033');
  assert.equal(x.counted, false);
  assert.match(x.reason, /principal diagnosis/i);
});

test('expired disposition picks the expired AMI family; an invalid PDX is ungroupable', () => {
  assert.equal(drg({ pdx: 'I21.4', sdx: [], pcs: [], disp: '20', age: 80 }), '285');
  assert.equal(drg({ pdx: 'W01.0XXA', sdx: [], pcs: [] }), '999');
});

test('surgical DRGs from other MDCs', () => {
  assert.equal(drg({ pdx: 'K80.00', sdx: [], pcs: ['0FT44ZZ'], age: 52 }), '419');
  assert.equal(drg({ pdx: 'K35.80', sdx: [], pcs: ['0DTJ4ZZ'], age: 30 }), '399');
});
