const { test } = require('node:test');
const assert = require('node:assert/strict');
const { AiReview, AuditAssignment, Chart, ChartResult, ChartWork } = require('../src/models');
const service = require('../src/services/aiReview.service');
const { AI_REVIEW, AI_REVIEW_TEXT } = require('../src/config/aiReview');
const { buildChartInput, parseOutput, parseServiceAccount, aiSetup, generate } = require('../src/ai');
const v = require('../src/validations/aiReview.validation');

// No database and no Google: models and the AI call are swapped for in-memory fakes.
const q = (value) => ({
  select() {
    return this;
  },
  sort() {
    return this;
  },
  limit() {
    return this;
  },
  lean: async () => value,
});

const STUDENT = { _id: '0123456789abcdef01234567', role: 'student' };
const CHART = {
  _id: 'EM-0001',
  dept: 'EM',
  deptName: 'Emergency',
  workType: 'code',
  encounterType: 'OP',
  patient: { age: 54, sex: 'F', name: 'Jane Secret' },
  record: 'Chest pain, ruled out MI. Hypertension.',
  documents: [{ title: 'ED note', date: '2026-01-01', body: 'Patient with chest pain.' }],
  answerKey: [{ code: 'R07.9', desc: 'Chest pain', type: 'PDx', why: 'secret key' }],
  keyMeta: { ip: { queryWhy: 'secret' } },
  cdiResponse: 'secret cdi',
};
const SUBMISSION = { dx: [{ code: 'R079' }, { code: 'I10' }], lines: [{ code: '99284', mods: ['25'] }], pcs: [], drg: '', draft: { noneSteps: ['hcpcs'], ui: { tab: 2 } } };

// In-memory AiReview with the unique slot rules of the real indexes: (chart, resultAt, slot) and (chart, limitKey, slot).
const fakeStore = () => {
  const rows = [];
  let n = 0;
  const match = (r, f) => Object.entries(f).every(([k, want]) => (want && typeof want === 'object' && !Array.isArray(want) ? true : String(r[k]) === String(want)));
  return {
    rows,
    model: {
      create: async (doc) => {
        const clash = (r) => r.slot === doc.slot && String(r.chart) === String(doc.chart) && (r.resultAt === doc.resultAt || (doc.limitKey && r.limitKey === doc.limitKey));
        if (doc.slot != null && rows.some(clash)) {
          throw Object.assign(new Error('dup'), { code: 11000 });
        }
        const row = { status: 'running', ...doc, _id: 'r' + ++n, createdAt: new Date(Date.now() + n) };
        rows.push(row);
        return row;
      },
      find: (f) => q(rows.filter((r) => match(r, f)).sort((a, b) => b.createdAt - a.createdAt)),
      updateMany: async () => ({}),
      updateOne: async ({ _id }, u) => {
        const r = rows.find((x) => x._id === _id);
        Object.assign(r, u.$set);
        Object.keys(u.$unset || {}).forEach((k) => delete r[k]);
      },
      findByIdAndUpdate: (id, u) => {
        const r = rows.find((x) => x._id === id);
        Object.assign(r, u.$set);
        return q(r);
      },
    },
  };
};

const setup = (t, { result = { at: 1000, attempt: 1, submission: SUBMISSION }, ai, prompt = 'Review the coding. Answer as JSON.', configured = true } = {}) => {
  const store = fakeStore();
  const calls = [];
  const saved = {
    AiReview: { ...pick(AiReview) },
    ChartResult: { findOne: ChartResult.findOne },
    ChartWork: { updateOne: ChartWork.updateOne },
    Chart: { findById: Chart.findById },
    AuditAssignment: { exists: AuditAssignment.exists },
    deps: { ...service.deps },
  };
  t.after(() => {
    Object.assign(AiReview, saved.AiReview);
    Object.assign(ChartResult, saved.ChartResult);
    Object.assign(ChartWork, saved.ChartWork);
    Object.assign(Chart, saved.Chart);
    Object.assign(AuditAssignment, saved.AuditAssignment);
    Object.assign(service.deps, saved.deps);
  });
  Object.assign(AiReview, store.model);
  ChartResult.findOne = () => q(result);
  ChartWork.updateOne = async () => ({});
  Chart.findById = () => q({ _id: CHART._id, dept: 'EM' });
  Object.assign(service.deps, {
    configured: () => configured,
    prompt: () => prompt,
    findChart: async () => CHART,
    generate: async (args) => {
      calls.push(args);
      if (ai) return ai(args, calls.length);
      return { text: '{"summary":"Good work","issues":[{"code":"I10","note":"supported"}]}', model: 'gemini-test', usage: { input: 10, output: 5 } };
    },
  });
  return { store, calls };
};
const pick = (m) => ({ create: m.create, find: m.find, updateMany: m.updateMany, updateOne: m.updateOne, findByIdAndUpdate: m.findByIdAndUpdate });

test('chart input has the documentation and the student coding, never the answer key or patient name', () => {
  const text = buildChartInput(CHART, SUBMISSION);
  assert.match(text, /Chest pain, ruled out MI/);
  assert.match(text, /ED note/);
  assert.match(text, /R079/);
  assert.match(text, /99284/);
  assert.match(text, /54 years, F/);
  for (const secret of ['secret key', 'secret cdi', 'queryWhy', 'Jane Secret', 'answerKey', '"ui"']) assert.ok(!text.includes(secret), secret + ' leaked');
});

test('chart text is cut to the configured length', () => {
  const text = buildChartInput({ ...CHART, record: 'x'.repeat(5000) }, SUBMISSION, { maxChars: 1000 });
  assert.match(text, /chart text cut for length/);
  assert.ok(text.length < 2000);
});

test('AI output: JSON (also fenced) is parsed, plain text is kept as text', () => {
  assert.deepEqual(parseOutput('{"a":1}'), { a: 1 });
  assert.deepEqual(parseOutput('```json\n{"a":[1,2]}\n```'), { a: [1, 2] });
  assert.equal(parseOutput('Looks good overall.'), null);
  assert.equal(parseOutput('{broken'), null);
});

test('service account key: one-line JSON or base64, escaped newlines fixed, bad JSON refused', () => {
  const key = { project_id: 'p1', client_email: 'a@p1.iam.gserviceaccount.com', private_key: '-----BEGIN PRIVATE KEY-----\\nABC\\n-----END PRIVATE KEY-----\\n' };
  const parsed = parseServiceAccount(JSON.stringify(key));
  assert.match(parsed.private_key, /\nABC\n/);
  assert.equal(parseServiceAccount(Buffer.from(JSON.stringify(key)).toString('base64')).client_email, key.client_email);
  assert.equal(parseServiceAccount(''), null);
  assert.throws(() => parseServiceAccount('{not json'), /not valid JSON/);
  const vertex = aiSetup({ GOOGLE_SERVICE_ACCOUNT_JSON: JSON.stringify(key), VERTEX_MODEL: 'm1', VERTEX_FALLBACK_MODELS: 'm2, m1' });
  assert.equal(vertex.provider, 'vertex');
  assert.deepEqual(vertex.models, ['m1', 'm2']);
  assert.equal(vertex.clientOptions.project, 'p1');
  assert.equal(vertex.clientOptions.location, 'global');
  assert.equal(aiSetup({ GEMINI_API_KEY: 'k', GEMINI_MODEL: 'g1' }).provider, 'gemini');
  assert.equal(aiSetup({}), null);
});

test('gemini client falls back to the next model when one fails', async () => {
  const seen = [];
  const client = {
    models: {
      generateContent: async ({ model, config }) => {
        seen.push(model);
        assert.equal(config.responseMimeType, 'application/json');
        if (model === 'main') throw Object.assign(new Error('overloaded'), { status: 503 });
        return { text: '{"ok":true}', usageMetadata: { promptTokenCount: 3, candidatesTokenCount: 2 } };
      },
    },
  };
  const out = await generate({ system: 's', prompt: 'p', json: true }, { setup: { models: ['main', 'backup'] }, client });
  assert.deepEqual(seen, ['main', 'backup']);
  assert.equal(out.model, 'backup');
  assert.deepEqual(out.usage, { input: 3, output: 2 });
  await assert.rejects(() => generate({ prompt: 'p' }, { setup: { models: ['a'] }, client: { models: { generateContent: async () => ({ text: '' }) } } }), /All AI models failed/);
});

test('a run sends the prompt + chart to the AI and saves it in the history', async (t) => {
  const { store, calls } = setup(t);
  const out = await service.runMyReview(STUDENT, 'EM', 'EM-0001');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].system, 'Review the coding. Answer as JSON.');
  assert.match(calls[0].prompt, /R079/);
  assert.ok(!calls[0].prompt.includes('secret key'));
  assert.equal(out.run.status, 'done');
  assert.deepEqual(out.run.data, { summary: 'Good work', issues: [{ code: 'I10', note: 'supported' }] });
  assert.equal(out.status.used, 1);
  assert.equal(out.status.left, AI_REVIEW.maxRuns - 1);
  assert.equal(store.rows.length, 1);
});

test('runs are limited per chart: a new submit or Redo gets no extra runs; history keeps every run', async (t) => {
  const result = { at: 1000, attempt: 1, submission: SUBMISSION };
  const { store } = setup(t, { result });
  for (let i = 0; i < AI_REVIEW.maxRuns; i += 1) await service.runMyReview(STUDENT, 'EM', 'EM-0001');
  await assert.rejects(() => service.runMyReview(STUDENT, 'EM', 'EM-0001'), (e) => e.statusCode === 409 || e.status === 409 || /used all/.test(e.message));
  const list = await service.getMyReviews(STUDENT, 'EM', 'EM-0001');
  assert.equal(list.results.length, AI_REVIEW.maxRuns);
  assert.equal(list.status.enabled, false);
  // Submit again (new ChartResult.at), then Redo (new attempt): still no runs left.
  result.at = 2000;
  await assert.rejects(() => service.runMyReview(STUDENT, 'EM', 'EM-0001'), /used all/);
  result.at = 3000;
  result.attempt = 2;
  await assert.rejects(() => service.runMyReview(STUDENT, 'EM', 'EM-0001'), /used all/);
  assert.equal((await service.getMyReviews(STUDENT, 'EM', 'EM-0001')).status.left, 0);
  assert.equal(store.rows.length, AI_REVIEW.maxRuns);
});

test('older runs without a limit key still count (no extra run after the change)', async (t) => {
  const { store } = setup(t);
  store.rows.push({ _id: 'old1', chart: 'EM-0001', student: STUDENT._id, status: 'done', slot: 1, resultAt: 1000, attempt: 1, createdAt: new Date(1) });
  await service.runMyReview(STUDENT, 'EM', 'EM-0001');
  assert.equal(store.rows.find((r) => r._id !== 'old1').slot, 2);
  await assert.rejects(() => service.runMyReview(STUDENT, 'EM', 'EM-0001'), /used all/);
});

test('two clicks at once cannot go past the limit', async (t) => {
  setup(t, { ai: async () => ({ text: 'ok', model: 'm', usage: {} }) });
  const tries = Array.from({ length: AI_REVIEW.maxRuns + 2 }, () => service.runMyReview(STUDENT, 'EM', 'EM-0001').then(() => 'ok', () => 'refused'));
  const outcome = await Promise.all(tries);
  assert.ok(outcome.filter((x) => x === 'ok').length <= AI_REVIEW.maxRuns);
});

test('a failed AI call is not counted and is kept in history as failed', async (t) => {
  const { store } = setup(t, {
    ai: async () => {
      throw new Error('quota');
    },
  });
  await assert.rejects(() => service.runMyReview(STUDENT, 'EM', 'EM-0001'), (e) => e.message === AI_REVIEW_TEXT.failed);
  assert.equal(store.rows[0].status, 'failed');
  assert.equal(store.rows[0].slot, undefined);
  const list = await service.getMyReviews(STUDENT, 'EM', 'EM-0001');
  assert.equal(list.status.left, AI_REVIEW.maxRuns);
  assert.equal(list.results[0].text, '');
});

test('button is off without a prompt, without keys, or before a submit', async (t) => {
  setup(t, { prompt: '' });
  assert.equal((await service.getMyReviews(STUDENT, 'EM', 'EM-0001')).status.reason, AI_REVIEW_TEXT.noPrompt);
  await assert.rejects(() => service.runMyReview(STUDENT, 'EM', 'EM-0001'), (e) => e.message === AI_REVIEW_TEXT.noPrompt);
  Object.assign(service.deps, { configured: () => false });
  assert.equal((await service.getMyReviews(STUDENT, 'EM', 'EM-0001')).status.reason, AI_REVIEW_TEXT.notConfigured);
  Object.assign(service.deps, { configured: () => true, prompt: () => 'p' });
  ChartResult.findOne = () => q(null);
  assert.equal((await service.getMyReviews(STUDENT, 'EM', 'EM-0001')).status.reason, AI_REVIEW_TEXT.notSubmitted);
});

test('the chart setting picks the prompt: OP charts use OP, IP facility charts use IP (empty = off)', async (t) => {
  const { calls } = setup(t);
  Object.assign(service.deps, { prompt: (setting) => ({ OP: 'OP prompt', IP: '' })[setting] });
  const done = await service.runMyReview(STUDENT, 'EM', 'EM-0001');
  assert.equal(calls[0].system, 'OP prompt');
  assert.equal(done.status.enabled, true); // status after a finished run still sees the prompt
  assert.notEqual(done.status.reason, AI_REVIEW_TEXT.noPrompt);
  // IP professional fee is coded like OP, so it gets the OP prompt too.
  Object.assign(service.deps, { findChart: async () => ({ ...CHART, encounterType: 'IP', billingType: 'professional' }) });
  assert.equal((await service.getMyReviews(STUDENT, 'EM', 'EM-0001')).status.enabled, true);
  Object.assign(service.deps, { findChart: async () => ({ ...CHART, encounterType: 'IP', billingType: 'facility' }) });
  assert.equal((await service.getMyReviews(STUDENT, 'EM', 'EM-0001')).status.reason, AI_REVIEW_TEXT.noPrompt);
  await assert.rejects(() => service.runMyReview(STUDENT, 'EM', 'EM-0001'), (e) => e.message === AI_REVIEW_TEXT.noPrompt);
});

test('auditor sees finished runs only for assigned students', async (t) => {
  setup(t);
  await service.runMyReview(STUDENT, 'EM', 'EM-0001');
  AuditAssignment.exists = async () => ({ _id: 'x' });
  const seen = await service.getReviewsForAuditor({ _id: 'aaaaaaaaaaaaaaaaaaaaaaaa' }, STUDENT._id, 'EM-0001');
  assert.equal(seen.results.length, 1);
  AuditAssignment.exists = async () => null;
  await assert.rejects(() => service.getReviewsForAuditor({ _id: 'aaaaaaaaaaaaaaaaaaaaaaaa' }, STUDENT._id, 'EM-0001'), /audit assignments/);
});

test('validation: chart ids and student ids are checked', () => {
  assert.ok(!v.runMyReview.params.validate({ deptKey: 'EM', chartId: 'EM-0001' }).error);
  assert.ok(v.runMyReview.params.validate({ deptKey: 'EM', chartId: '../x' }).error);
  assert.ok(v.getForAuditor.params.validate({ studentId: 'nope', chartId: 'EM-0001' }).error);
});
