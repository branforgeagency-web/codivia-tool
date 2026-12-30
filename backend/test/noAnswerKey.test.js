const { test } = require('node:test');
const assert = require('node:assert/strict');
const { AiReview, Certificate, Chart, ChartResult, ChartWork } = require('../src/models');
const { gradeWork, toSaved } = require('../src/utils/gradeWork');
const { buildAuditItems } = require('../src/utils/auditItems');
const { attemptView } = require('../src/utils/auditHistory');
const { checkPublishable } = require('../src/services/chartUpload.service');
const certificateService = require('../src/services/certificate.service');
const aiReview = require('../src/services/aiReview.service');
const { CERT_THRESHOLD } = require('../src/config/certificates');

// Charts without an answer key: publishable, not graded on submit, scored by the first AI analysis.
const q = (value) => ({ select() { return this; }, sort() { return this; }, limit() { return this; }, lean: async () => value });
const UPLOAD = { encounterType: 'OP', workType: 'code', answerKey: [] };
const ROW = { code: 'I10', type: 'PDx', desc: 'Hypertension', why: 'documented' };

test('publishing: the key is optional, but a key that is there must be complete', () => {
  assert.doesNotThrow(() => checkPublishable(UPLOAD));
  assert.doesNotThrow(() => checkPublishable({ ...UPLOAD, answerKey: [ROW] }));
  assert.throws(() => checkPublishable({ ...UPLOAD, answerKey: [{ ...ROW, type: 'SDx' }] }), /marked PDx/);
  assert.throws(() => checkPublishable({ ...UPLOAD, answerKey: [{ ...ROW, why: '' }] }), /rationale/);
  const denial = { ...UPLOAD, workType: 'denial', original: { lines: [{ code: '99213', remit: 'CO-4' }] }, denial: { invoice: { num: '1' } } };
  assert.doesNotThrow(() => checkPublishable(denial));
  assert.throws(() => checkPublishable({ ...denial, answerKey: [ROW] }), /correct decision/);
});

test('models accept a chart without a key and a result without a score', () => {
  const chart = new Chart({ _id: 'EM-1', dept: 'EM', position: 1, difficulty: 'moderate', title: 't', patient: { name: 'n', sex: 'F', age: 3 }, record: 'r', answerKey: [] });
  assert.equal((chart.validateSync() || { errors: {} }).errors.answerKey, undefined);
  const row = new ChartResult({ student: '0123456789abcdef01234567', chart: 'EM-1', dept: 'EM', accuracy: null, total: 0, correct: 0, at: 1 });
  assert.equal(row.validateSync(), undefined);
  assert.equal(row.accuracy, null);
});

test('a submission without a key is not scored (not 0%), whatever was coded', () => {
  const r = gradeWork({ answerKey: [], profile: { facilityIP: true, encounterType: 'IP' } }, { dx: [{ code: 'I10' }], lines: [], pcs: [] });
  assert.equal(r.accuracy, null);
  assert.deepEqual(r.checks, []);
  assert.deepEqual(toSaved(r, 'EM', 5), { accuracy: null, total: 0, correct: 0, dept: 'EM', at: 5 });
});

test('auditor worksheet: rows are for review, not "extra"', () => {
  const s = buildAuditItems({ chart: { answerKey: [] }, sub: { dx: [{ code: 'I10' }], lines: [{ code: '99213' }] }, sheet: { noneSteps: ['hcpcs'] } });
  const states = s.flatMap((x) => x.items.map((i) => i.state));
  assert.ok(states.length >= 3);
  assert.ok(states.every((x) => x === 'info'), states.join());
});

test('an audited score is not mistaken for an automatic one', () => {
  assert.equal(attemptView({ result: { accuracy: 80, autoAccuracy: null } }).autoAccuracy, null);
  assert.equal(attemptView({ result: { accuracy: 80 } }).autoAccuracy, 80);
});

test('certificate: charts not scored yet do not count', async (t) => {
  const find = ChartResult.find;
  const exists = Certificate.exists;
  t.after(() => Object.assign(ChartResult, { find }) && Object.assign(Certificate, { exists }));
  let asked = 0;
  Certificate.exists = async () => (asked += 1);
  const rows = Array.from({ length: CERT_THRESHOLD }, () => ({ accuracy: 90 }));
  ChartResult.find = () => q([...rows.slice(1), { accuracy: null }]);
  assert.equal(await certificateService.issueIfEarned({ _id: 's' }, 'EM'), null);
  assert.equal(asked, 0); // stopped at the threshold
  ChartResult.find = () => q(rows);
  await certificateService.issueIfEarned({ _id: 's' }, 'EM');
  assert.equal(asked, 1);
});

const runAi = async (t, { accuracy, text, modifiedCount = 1 }) => {
  const saved = [[AiReview, ['create', 'find', 'updateMany', 'updateOne', 'findByIdAndUpdate']], [ChartResult, ['findOne', 'updateOne']], [ChartWork, ['updateOne']]].map(([m, keys]) => [m, Object.fromEntries(keys.map((k) => [k, m[k]]))]);
  const deps = { ...aiReview.deps };
  t.after(() => { saved.forEach(([m, old]) => Object.assign(m, old)); Object.assign(aiReview.deps, deps); });
  const writes = [];
  const certs = [];
  AiReview.updateMany = AiReview.updateOne = ChartWork.updateOne = async () => ({});
  AiReview.find = () => q([]);
  AiReview.create = async (d) => ({ ...d, _id: 'r1' });
  AiReview.findByIdAndUpdate = (id, u) => q({ _id: id, slot: 1, ...u.$set });
  ChartResult.findOne = () => q({ at: 7, attempt: 1, submission: {}, accuracy });
  ChartResult.updateOne = async (filter, u) => { writes.push({ filter, set: u.$set }); return { modifiedCount }; };
  Object.assign(aiReview.deps, { configured: () => true, prompt: () => 'p', chartSetting: async () => 'OP', findChart: async () => ({ _id: 'EM-1', dept: 'EM', record: 'r' }), generate: async () => ({ text, model: 'm' }), issueCertificate: async (...a) => certs.push(a) });
  const out = await aiReview.runMyReview({ _id: 's' }, 'EM', 'EM-1');
  return { out, writes, certs };
};
const answer = (n) => JSON.stringify({ scoring: { overall_accuracy: n } });

test('AI analysis scores an unscored submission once, and only that submission', async (t) => {
  const { out, writes, certs } = await runAi(t, { accuracy: null, text: answer(84.6) });
  assert.deepEqual(out.score, { accuracy: 85, scoredBy: 'ai' });
  assert.deepEqual(writes, [{ filter: { student: 's', chart: 'EM-1', at: 7, accuracy: null }, set: { accuracy: 85, scoredBy: 'ai' } }]);
  assert.equal(certs.length, 1);
});
test('AI analysis never changes a score that exists', async (t) => {
  const { out, writes } = await runAi(t, { accuracy: 0, text: answer(90) });
  assert.equal(out.score, null);
  assert.equal(writes.length, 0);
});
test('AI answer without a usable score leaves the chart unscored', async (t) => {
  for (const text of ['Looks fine.', answer(null), answer('n/a'), answer(140)]) {
    const { out, writes } = await runAi(t, { accuracy: null, text });
    assert.equal(out.score, null, text);
    assert.equal(writes.length, 0, text);
  }
});
test('scored or replaced meanwhile (auditor, resubmit): no certificate, no score returned', async (t) => {
  const { out, certs } = await runAi(t, { accuracy: null, text: answer(90), modifiedCount: 0 });
  assert.equal(out.score, null);
  assert.equal(certs.length, 0);
});
