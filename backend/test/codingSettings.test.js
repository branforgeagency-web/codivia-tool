const test = require('node:test');
const assert = require('node:assert');
const { settingOf, SETTING_INFO, CODING_SETTING_LIST } = require('../src/config/codingSettings');

test('inpatient facility charts are IP; outpatient and IP pro-fee charts are OP', () => {
  assert.equal(settingOf({ encounterType: 'IP', billingType: 'facility' }, []), 'IP');
  assert.equal(settingOf({ encounterType: 'IP' }, []), 'IP'); // facility is the IP default
  assert.equal(settingOf({ encounterType: 'IP', billingType: 'professional' }, []), 'OP');
  assert.equal(settingOf({ encounterType: 'OP' }, ['ICD10PCS', 'DRG']), 'OP');
});

test('legacy charts without an encounter type follow their department', () => {
  assert.equal(settingOf({}, ['ICD10CM', 'ICD10PCS', 'DRG']), 'IP');
  assert.equal(settingOf({}, ['ICD10CM', 'CPT']), 'OP');
});

test('every setting has a label, code sets and the shared mrn / status / action columns', () => {
  CODING_SETTING_LIST.forEach((k) => {
    const info = SETTING_INFO[k];
    assert.ok(info.label && info.codeSets.length && info.empty);
    const keys = info.columns.map((c) => c.key);
    ['mrn', 'status', 'action'].forEach((c) => assert.ok(keys.includes(c), `${k} has ${c}`));
  });
});
