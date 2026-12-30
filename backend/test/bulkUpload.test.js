const { test } = require('node:test');
const assert = require('node:assert/strict');
const { splitCharts } = require('../src/utils/splitCharts');
const { withMrn } = require('../src/utils/chartMrn');
const { BULK_UPLOAD } = require('../src/config/bulkUpload');
const { ChartUpload, Department } = require('../src/models');
const uploads = require('../src/services/chartUpload.service');
const bulk = require('../src/services/bulkUpload.service');
const validation = require('../src/validations/chartUpload.validation');

const NOTE = 'Patient seen and examined in the emergency department. '.repeat(6).trim();
const footer = (n, name) => `GENERAL MEDICAL CENTER\n${name}\nMRN: TR10${n} DOB: 01/02/1990 36 y.o. F\nArr: 11/08/2026 1910 ID: PT00${n}`;
// Two pages per patient; every page ends with the hospital's lines, as pdf.js returns them.
const patient = (n, name, dx) => [
  `Patient Demographics and Coverage\nPatient ${name} Patient ID PT00${n}\nMRN / Acct TR10${n} / 71${n} DOB / Age / Sex 01/02/1990 / 36 y / Female\nPrimary payer Northlake PPO Member ID NLM ${n}\nTriage GIBBS, CARL, RN\nStomach pain. Allergies: Cats, ragweed. ESI\n4.\n${NOTE}\nIMPRESSION: Normal chest film.\n${footer(n, name)}`,
  `Clinical Impression\n1. ${dx}\nDisposition\nAdmitted to ICU.\n${footer(n, name)}`,
];

test('one chart per patient, with the details of the face sheet and the notes', () => {
  const { charts, skipped } = splitCharts([...patient(1, 'DOE, JANE A', 'Acute gastritis'), ...patient(2, 'ROE, ANN', 'Asthma')]);
  assert.equal(charts.length, 2);
  assert.equal(skipped, '');
  const [a, b] = charts;
  a.warnings = a.warnings.filter((x) => x !== BULK_UPLOAD.warnings.visit); // tested below
  assert.deepEqual([a.fields.title, b.fields.title], ['Acute gastritis', 'Asthma']); // not the radiology impression
  assert.equal(a.fields.patient.name, 'DOE, JANE A');
  assert.deepEqual([a.fields.patient.age, a.fields.patient.sex], [36, 'F']);
  const e = a.fields.encounter;
  assert.deepEqual([e.mrn, e.acct, e.allergy, e.acuity, e.payer, e.disposition, e.dos], ['TR101', '711', 'Cats, ragweed', '4', 'Northlake PPO', 'Admitted to ICU.', '11/08/2026']);
  assert.equal(a.admitted, true);
  assert.deepEqual(a.warnings, []);
  assert.ok(!a.record.includes('ROE') && !b.record.includes('DOE'));
  assert.equal(a.record.match(/GENERAL MEDICAL CENTER/g).length, 1); // repeated page lines kept once
});

test('the chart gets its own MRN everywhere the file wrote the old one', () => {
  const [c] = splitCharts(patient(1, 'DOE, JANE A', 'x')).charts;
  assert.ok(!withMrn({ ...c.fields, record: c.record }, 'MRN0000009').record.includes('TR101'));
  assert.match(withMrn({ record: 'Patient ID / MRN P1 / TR7', encounter: { mrn: 'TR7' } }, 'M9').record, /P1 \/ M9/);
});

test('other layouts: numbered charts, the site format, a page header above the start, IDs only', () => {
  const numbered = splitCharts([`Cover page\nChart 1\nPatient Name: A\n${NOTE}\nCase 7 of the study\nChart 2\nPatient Name: B\n${NOTE}`]);
  assert.equal(numbered.charts.length, 2);
  assert.equal(numbered.skipped, 'Cover page');
  assert.match(numbered.charts[0].record, /Case 7 of the study/);
  const site = splitCharts([[1, 2].map((n) => `===== CHART SETUP =====\nTitle: T${n}\nEncounter Type: IP\nBilling Type: facility\n===== CHART =====\nPatient: P${n}\nAge: 40\nSex: M\n${NOTE}\n===== ANSWER KEY =====\nPDx | I10 | Hypertension | documented`).join('\n')]);
  assert.deepEqual(site.charts.map((c) => [c.fields.title, c.fields.encounterType, c.fields.answerKey.length]), [['T1', 'IP', 1], ['T2', 'IP', 1]]);
  const top = splitCharts(['HOSPITAL 1\nPatient Demographics\nx1', 'HOSPITAL 2\nPatient Demographics\nx2']);
  assert.match(top.charts[1].record, /^HOSPITAL 2/);
  assert.ok(!top.charts[0].record.includes('HOSPITAL 2'));
  assert.equal(splitCharts([`${NOTE}\nPatient ID: A1`, `more\nPatient ID: A1`, `${NOTE}\nPatient ID: B2`]).charts.length, 2);
});

test('one patient twice is one chart; nothing recognised is one chart with warnings', () => {
  assert.equal(splitCharts([...patient(1, 'DOE, JANE A', 'x'), ...patient(1, 'DOE, JANE A', 'x')]).charts.length, 1);
  const { charts } = splitCharts(['just a note']);
  assert.equal(charts.length, 1);
  const w = BULK_UPLOAD.warnings;
  assert.deepEqual(charts[0].warnings, [w.title, w.name, w.age, w.sex, w.short, w.visit]);
});

test('the encounter type comes from the chart', () => {
  const type = (...lines) => {
    const { fields, visitFrom } = splitCharts([[...lines, NOTE].join('\n')]).charts[0];
    return [fields.encounterType, fields.billingType, visitFrom];
  };
  assert.deepEqual(type('Emergency Department', 'Pt Class: Training record', 'Disposition', 'Admitted to ICU.'), ['OP', undefined, 'Emergency Department']);
  assert.equal(type('ED Provider Note TRAN, HENRY, DO Seen 0858')[0], 'OP');
  assert.equal(type('Office Visit')[0], 'OP');
  assert.deepEqual(type('Emergency Department', 'Discharge Summary'), ['IP', 'facility', 'Discharge Summary']);
  assert.equal(type('Admission Date: 01/02/2026')[0], 'IP');
  assert.equal(type('Patient Class: Inpatient', 'ED Provider Note')[0], 'IP');
  assert.equal(type('Patient Status: Observation', 'Admission Note')[0], 'OP');
  assert.equal(type('0903 Admit to inpatient, General Surgery Signed')[0], undefined); // an order is not a heading
});

test('saving: each chart on its own, repeats skipped, common fields cannot be overridden', async (t) => {
  const old = { findOne: ChartUpload.findOne, createUpload: uploads.createUpload, findById: Department.findById };
  t.after(() => { ChartUpload.findOne = old.findOne; uploads.createUpload = old.createUpload; Department.findById = old.findById; });
  const q = (v) => ({ select() { return this; }, lean: async () => v });
  Department.findById = () => q({ _id: 'ED', name: 'ED' });
  const saved = [];
  ChartUpload.findOne = ({ dept, importHash }) => q(saved.find((s) => s.dept === dept && s.importHash === importHash) || null);
  uploads.createUpload = async (b) => {
    if (b.title === 'boom') throw new Error('secret database detail');
    saved.push({ ...b, _id: 'u' + saved.length });
    return { id: 'u' + (saved.length - 1), chart: null, mrn: 'M', title: b.title };
  };
  const charts = [{ title: 'A', record: 'one', dept: 'XX', status: 'published' }, { title: '', record: 'two' }, { title: 'boom', record: 'three' }, { title: 'D', record: 'four', encounterType: 'IP', billingType: 'facility' }];
  const body = { dept: 'ED', encounterType: 'OP', difficulty: 'moderate', status: 'draft', charts };
  const out = await bulk.saveCharts(body, { _id: 'admin' });
  assert.deepEqual(out.results.map((r) => r.status), ['saved', 'failed', 'failed', 'saved']);
  assert.ok(!JSON.stringify(out).includes('secret'));
  assert.deepEqual(saved.map((s) => [s.dept, s.status, s.encounterType]), [['ED', 'draft', 'OP'], ['ED', 'draft', 'IP']]);
  assert.equal((await bulk.saveCharts(body, { _id: 'admin' })).skipped, 2);
  assert.equal(saved.length, 2);
});

test('request limits', () => {
  const body = (n) => ({ dept: 'ED', encounterType: 'OP', charts: Array.from({ length: n }, () => ({ title: 't' })) });
  assert.equal(validation.saveBulk.body.validate(body(BULK_UPLOAD.batch)).error, undefined);
  assert.ok(validation.saveBulk.body.validate(body(0)).error);
  assert.ok(validation.saveBulk.body.validate(body(BULK_UPLOAD.chartsPerRequest + 1)).error);
});
