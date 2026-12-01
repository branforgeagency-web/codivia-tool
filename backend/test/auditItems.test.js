const { test } = require('node:test');
const assert = require('node:assert/strict');
const { buildAuditItems, unreviewedItems } = require('../src/utils/auditItems');

const OP = { encounterType: 'OP', facilityIP: false, firstListed: 'primary' };
const IP = { encounterType: 'IP', facilityIP: true, firstListed: 'principal' };
const section = (sections, key) => sections.find((s) => s.key === key);
const byKey = (sections, key) => sections.flatMap((s) => s.items).find((i) => i.key === key);

test('outpatient worksheet follows the workspace steps and splits E/M, CPT and HCPCS', () => {
  const chart = {
    answerKey: [
      { type: 'CPT', code: '99214', desc: 'Office visit' },
      { type: 'CPT', code: '93000', desc: 'ECG', mods: ['59'] },
      { type: 'PDx', code: 'I10' },
      { type: 'SDx', code: 'E11.9' },
    ],
  };
  const sub = {
    dx: [{ code: 'E11.9', cls: 'primary' }, { code: 'I10', cls: 'secondary' }],
    lines: [{ code: '99213', mods: ['25'], units: 1, ptrs: ['I10'] }, { code: '93000', mods: [], units: 1, ptrs: ['I10'] }, { code: 'J1885', units: 2, ptrs: [] }],
    pcs: [],
  };
  const sheet = { noneSteps: [], acks: ['lines|Modifier 25|Check the note'], notes: 'Coded from the progress note', ptGrid: 'est', emTime: '30', lines: [{ code: '99213', desc: 'Office visit, est, low' }] };
  const sections = buildAuditItems({ chart, profile: OP, sub, sheet });

  assert.deepEqual(sections.map((s) => s.key), ['em', 'cpt', 'hcpcs', 'dx', 'mods', 'claim']);
  assert.equal(byKey(sections, 'em:99213').state, 'extra');
  assert.equal(byKey(sections, 'em:99213').student.desc, 'Office visit, est, low');
  assert.equal(byKey(sections, 'em:99214').state, 'missed');
  assert.equal(byKey(sections, 'cpt:93000').state, 'ok');
  assert.equal(byKey(sections, 'hcpcs:J1885').state, 'extra');
  assert.equal(byKey(sections, 'dx:E119').state, 'diff'); // secondary in the key, sequenced first
  assert.equal(byKey(sections, 'dx:I10').state, 'diff'); // primary in the key, sequenced second
  assert.equal(byKey(sections, 'mods:93000').state, 'diff'); // 59 expected
  assert.equal(byKey(sections, 'mods:99213').state, 'info'); // key has no line rule for it
  assert.equal(section(sections, 'claim').items.length, 4); // patient type, time, accepted edit, notes
});

test('"None at this visit" ticks are listed and flagged when the key has codes there', () => {
  const chart = { answerKey: [{ type: 'CPT', code: '99213' }, { type: 'PDx', code: 'R51.9' }] };
  const sections = buildAuditItems({ chart, profile: OP, sub: { dx: [{ code: 'R51.9' }], lines: [] }, sheet: { noneSteps: ['em', 'hcpcs'] } });
  assert.equal(section(sections, 'em').none, true);
  assert.equal(byKey(sections, 'em:NONE').state, 'diff');
  assert.equal(byKey(sections, 'hcpcs:NONE').state, 'none');
});

test('inpatient facility worksheet has POA, PCS, abstract and MS-DRG, and no charge-line steps', () => {
  const chart = {
    answerKey: [{ type: 'PDx', code: 'I50.21', poa: 'Y' }, { type: 'PCS', code: '02HV33Z' }, { type: 'DRG', code: '291', desc: 'Heart failure w MCC' }],
    keyMeta: { disp: '01' },
  };
  const sub = { dx: [{ code: 'I50.21', cls: 'principal', poa: 'N' }], lines: [], pcs: ['02HV33Z'], drg: '292 — Heart failure w CC', disp: '06' };
  const sections = buildAuditItems({ chart, profile: IP, sub, sheet: { abs: { admitType: '1' } } });
  assert.deepEqual(sections.map((s) => s.key), ['dx', 'pcs', 'abs', 'drg', 'claim']);
  assert.equal(byKey(sections, 'dx:I5021').state, 'diff');
  assert.equal(byKey(sections, 'pcs:02HV33Z').state, 'ok');
  assert.equal(byKey(sections, 'abs:DISP').state, 'diff');
  assert.equal(byKey(sections, 'abs:ADMITTYPE').state, 'info');
  assert.equal(byKey(sections, 'drg:DRG').state, 'diff');
});

test('every row needs Agree or a finding before the audit can be completed', () => {
  const sections = buildAuditItems({ chart: { answerKey: [{ type: 'PDx', code: 'I10' }] }, profile: OP, sub: { dx: [{ code: 'I10' }, { code: 'E78.5' }] }, sheet: {} });
  assert.deepEqual(unreviewedItems(sections, [], []), ['dx:I10', 'dx:E785']);
  assert.deepEqual(unreviewedItems(sections, ['dx:I10'], [{ item: 'dx:E785', type: 'unsupported' }]), []);
});
