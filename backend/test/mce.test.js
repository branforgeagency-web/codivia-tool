// Medicare Code Editor edits against the CMS v44 lists.
const test = require('node:test');
const assert = require('node:assert');
const { mceEdits } = require('../src/utils/mce');

const titles = (input) => mceEdits({ discharge: '2026-11-01', age: 70, sdx: [], pcs: [], ...input }).map((e) => e.title);

test('principal diagnosis edits: unacceptable, manifestation, requires secondary', () => {
  assert.ok(titles({ pdx: 'Z95.1' }).includes('Unacceptable principal diagnosis'));
  assert.ok(titles({ pdx: 'D63.1', sdx: ['N18.4'] }).includes('Manifestation code as principal diagnosis'));
  assert.ok(titles({ pdx: 'Z51.89' }).includes('Requires secondary diagnosis'));
  assert.ok(!titles({ pdx: 'Z51.89', sdx: ['C50.911'] }).includes('Requires secondary diagnosis'));
  assert.deepEqual(titles({ pdx: 'S72.031A', sdx: ['I50.33'] }), []);
});

test('age conflict, ventilation vs length of stay, unspecified laterality; codes shown as typed', () => {
  const e = mceEdits({ discharge: '2026-11-01', age: 70, pdx: 'S72.031A', sdx: ['Z00.110', 'H20.019'], pcs: ['5A1955Z'], los: 2 });
  const age = e.find((x) => x.title === 'Age conflict');
  assert.ok(age && /Z00\.110/.test(age.msg));
  assert.ok(e.some((x) => x.title === 'Procedure inconsistent with length of stay'));
  assert.ok(e.some((x) => x.title === 'Unspecified laterality'));
});
