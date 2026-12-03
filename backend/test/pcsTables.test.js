// Guided ICD-10-PCS builder against the CMS FY2027 tables.
const test = require('node:test');
const assert = require('node:assert');
const { pcsStep } = require('../src/utils/pcsTables');

test('each step offers only the values valid with the characters already chosen', () => {
  assert.equal(pcsStep('').axis, 'Section');
  assert.equal(pcsStep('0S').axis, 'Operation');
  const approach = pcsStep('0SRR');
  assert.equal(approach.axis, 'Approach');
  assert.deepEqual(approach.options.map((o) => o.code), ['0']); // hip replacement: open only
  assert.ok(approach.options[0].def); // definition from the PCS definitions file
  assert.deepEqual(pcsStep('0SRR01').options.map((o) => o.code), ['9', 'A', 'Z']);
});

test('a full code returns its description; an invalid combination is flagged', () => {
  const r = pcsStep('0SRR019');
  assert.equal(r.code, '0SRR019');
  assert.match(r.desc, /Replacement of Hip Joint, Femoral Surface, Right, Open Approach/);
  assert.equal(pcsStep('0SRR01X').invalid, true);
});
