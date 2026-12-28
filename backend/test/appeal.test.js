const { test } = require('node:test');
const assert = require('node:assert/strict');
const { AuditAssignment, Chart, ChartAttempt, ChartAudit, ChartResult, ChartWork, Department, User } = require('../src/models');
const service = require('../src/services/chartAudit.service');
const { toStudentResult } = require('../src/utils/studentResult');
const v = require('../src/validations/myChart.validation');

const q = (value) => ({
  select() {
    return this;
  },
  sort() {
    return this;
  },
  lean: async () => value,
  distinct: async () => value,
});

const auditor = { _id: 'aaaaaaaaaaaaaaaaaaaaaaaa', name: 'Asha Auditor', role: 'auditor' };
const STUDENT = '0123456789abcdef01234567';
const CHART = 'EM-0001';

const stub = (t, overrides) => {
  const models = { AuditAssignment, Chart, ChartAttempt, ChartAudit, ChartResult, ChartWork, Department, User };
  const keys = ['find', 'findOne', 'findById', 'exists', 'findOneAndUpdate', 'updateOne', 'distinct'];
  const saved = Object.fromEntries(Object.entries(models).map(([n, m]) => [n, Object.fromEntries(keys.map((k) => [k, m[k]]))]));
  t.after(() => Object.entries(models).forEach(([n, m]) => Object.assign(m, saved[n])));
  Object.entries(overrides).forEach(([name, fns]) => Object.assign(models[name], fns));
};

const openAppeal = {
  status: 'open',
  at: new Date(),
  items: [
    { finding: 0, code: 'I10', type: 'unsupported', reason: 'HTN is documented in the A/P' },
    { finding: 1, code: 'E119', type: 'missing', reason: 'Diabetes was not addressed at this visit' },
  ],
};

const appealStubs = (w, audit, { modified = 1 } = {}) => ({
  Chart: { findById: () => q({ _id: CHART, dept: 'EM' }) },
  AuditAssignment: { exists: async () => ({ _id: 'x' }) },
  ChartResult: {
    findOne: () => q({ at: 1000, accuracy: 60 }),
    updateOne: async (filter, update) => (w.result = { filter, update }),
  },
  ChartAudit: {
    findOne: () => q(audit),
    updateOne: async (filter, update) => {
      w.audit = { filter, update };
      return { modifiedCount: modified };
    },
  },
  ChartWork: { updateOne: async (filter, update) => (w.work = { filter, update }) },
});

test('the student result keeps the score and hides the grading detail', () => {
  const r = toStudentResult({ accuracy: 80, total: 5, correct: 4, at: 1, checks: [{ ok: false }], miss: ['I10'], wrong: [['A', 'B']], ip: {}, drgKey: { code: '193' }, submission: {}, audit: { findings: [] } });
  assert.deepEqual(Object.keys(r).sort(), ['accuracy', 'at', 'audit', 'correct', 'total']);
  assert.equal(toStudentResult(null), null);
});

test('an appeal needs a reason per finding and each finding once', () => {
  const body = (items) => v.sendAppeal.body.validate({ items });
  assert.ok(body([{ finding: 0, reason: 'The note documents it clearly' }]).error == null);
  assert.ok(body([]).error, 'at least one finding');
  assert.ok(body([{ finding: 0, reason: 'ok' }]).error == null, 'any length of reason');
  assert.ok(body([{ finding: 0, reason: '   ' }]).error, 'reason required');
  assert.ok(body([{ finding: 0, reason: 'The note documents it' }, { finding: 0, reason: 'The note documents it' }]).error, 'duplicate finding');
});

test('answering an appeal records each decision and moves the score', async (t) => {
  const w = {};
  stub(t, appealStubs(w, { _id: 'audit1', resultAt: 1000, verdict: 'adjusted', autoAccuracy: 70, finalAccuracy: 60, appeal: openAppeal }));
  const out = await service.answerAppeal(auditor, STUDENT, CHART, {
    decisions: [
      { finding: 0, decision: 'accepted', reply: '' },
      { finding: 1, decision: 'upheld', reply: 'E11.9 was monitored (A1c ordered).' },
    ],
    finalAccuracy: 70,
  });
  assert.equal(out.accepted, 1);
  assert.equal(out.before, 60);
  assert.equal(out.after, 70);
  assert.equal(w.audit.update.$set.appeal.status, 'answered');
  assert.equal(w.audit.update.$set.verdict, 'agree', 'back to the automatic score');
  assert.equal(w.result.update.$set.accuracy, 70);
  assert.equal(w.result.filter.at, 1000);
  assert.equal(w.result.update.$set['audit.appeal'].items[1].reply, 'E11.9 was monitored (A1c ordered).');
});

test('an upheld finding needs a reply, and every appealed finding needs a decision', async (t) => {
  const w = {};
  stub(t, appealStubs(w, { _id: 'audit1', resultAt: 1000, verdict: 'agree', autoAccuracy: 70, finalAccuracy: 70, appeal: openAppeal }));
  await assert.rejects(
    service.answerAppeal(auditor, STUDENT, CHART, { decisions: [{ finding: 0, decision: 'accepted' }, { finding: 1, decision: 'upheld', reply: '' }] }),
    /reply/i
  );
  await assert.rejects(service.answerAppeal(auditor, STUDENT, CHART, { decisions: [{ finding: 0, decision: 'accepted' }] }), /every appealed finding/);
  assert.equal(w.audit, undefined);
});

test('an answered appeal cannot be answered again', async (t) => {
  stub(t, appealStubs({}, { _id: 'audit1', resultAt: 1000, finalAccuracy: 70, appeal: { ...openAppeal, status: 'answered' } }));
  await assert.rejects(service.answerAppeal(auditor, STUDENT, CHART, { decisions: [{ finding: 0, decision: 'accepted' }] }), { statusCode: 409 });
});

test('the audit cannot be updated while an appeal is open', async (t) => {
  stub(t, {
    ...appealStubs({}, { status: 'completed', resultAt: 1000, appeal: openAppeal }),
    Chart: { findById: () => q({ _id: CHART, dept: 'EM', answerKey: [] }) },
    ChartResult: { findOne: () => q({ at: 1000, accuracy: 60 }) },
  });
  await assert.rejects(service.saveAudit(auditor, STUDENT, CHART, { resultAt: 1000, verdict: 'agree', complete: true }), /appeal/);
});

test('the queue lists only charts sent to audit (and older results), with an Appeals tab', async (t) => {
  stub(t, {
    AuditAssignment: { find: () => q([{ student: STUDENT, dept: 'EM' }]) },
    User: { find: (filter) => (filter.role ? q([STUDENT]) : q([{ _id: STUDENT, name: 'Sam' }])) },
    ChartResult: {
      find: () =>
        q([
          { student: STUDENT, chart: 'EM-0001', dept: 'EM', accuracy: 90, at: 1, auditRequestedAt: null }, // not sent
          { student: STUDENT, chart: 'EM-0002', dept: 'EM', accuracy: 90, at: 2, auditRequestedAt: new Date() }, // sent
          { student: STUDENT, chart: 'EM-0003', dept: 'EM', accuracy: 90, at: 3 }, // before the step existed
        ]),
    },
    ChartAudit: { find: () => q([{ student: STUDENT, chart: 'EM-0003', status: 'completed', resultAt: 3, appeal: { status: 'open' } }]) },
    Department: { find: () => q([{ _id: 'EM', name: 'E/M' }]) },
    Chart: { find: () => q([]), aggregate: async () => [] },
    ChartAttempt: { find: () => q([]) },
  });
  const all = await service.getQueue(auditor, { status: 'all' });
  assert.deepEqual(all.results.map((r) => r.chart).sort(), ['EM-0002', 'EM-0003']);
  const appeals = await service.getQueue(auditor, { status: 'appeals' });
  assert.deepEqual(appeals.results.map((r) => r.chart), ['EM-0003']);
  assert.equal(all.filters.find((f) => f.key === 'appeals').count, 1);
});

test('a redone audited attempt stays in its tab (and Redone / All), tagged', async (t) => {
  stub(t, {
    AuditAssignment: { find: () => q([{ student: STUDENT, dept: 'EM' }]) },
    User: { find: (filter) => (filter.role ? q([STUDENT]) : q([{ _id: STUDENT, name: 'Sam' }])) },
    ChartResult: { find: () => q([{ student: STUDENT, chart: 'EM-0001', dept: 'EM', accuracy: 80, at: 5, auditRequestedAt: new Date(), attempt: 2 }]) }, // the new attempt
    ChartAudit: { find: () => q([]) },
    ChartAttempt: {
      find: () => q([{ student: STUDENT, chart: 'EM-0001', dept: 'EM', attempt: 1, endedAt: new Date(), result: { at: 1, accuracy: 60 }, audit: { status: 'completed', verdict: 'agree', finalAccuracy: 60 } }]),
    },
    Department: { find: () => q([{ _id: 'EM', name: 'E/M' }]) },
    Chart: { find: () => q([]), aggregate: async () => [] },
  });
  const redone = await service.getQueue(auditor, { status: 'redone' });
  assert.deepEqual(redone.results.map((r) => [r.attempt, Boolean(r.redone)]).sort(), [[1, true], [2, false]], 'old attempt (read only) and the new one');
  const pending = await service.getQueue(auditor, { status: 'pending' });
  assert.deepEqual(pending.results.map((r) => [r.chart, Boolean(r.redone)]), [['EM-0001', false]], 'the new attempt is a normal row');
  const count = (k) => pending.filters.find((f) => f.key === k).count;
  assert.equal(count('completed'), 1, 'the old audit stays under Audited');
  const audited = await service.getQueue(auditor, { status: 'completed' });
  assert.deepEqual(audited.results.map((r) => [r.chart, r.redone, r.attempt]), [['EM-0001', true, 1]]);
  assert.equal(count('redone'), 2);
  assert.equal(count('all'), 2);
});

test('two answers at once: only the first one is saved', async (t) => {
  const w = {};
  stub(t, appealStubs(w, { _id: 'audit1', resultAt: 1000, verdict: 'agree', autoAccuracy: 70, finalAccuracy: 70, appeal: openAppeal }, { modified: 0 }));
  await assert.rejects(
    service.answerAppeal(auditor, STUDENT, CHART, { decisions: [{ finding: 0, decision: 'accepted' }, { finding: 1, decision: 'accepted' }] }),
    { statusCode: 409 }
  );
  assert.equal(w.audit.filter['appeal.status'], 'open', 'the write only matches an open appeal');
  assert.equal(w.result, undefined, 'the score is not touched');
});

test('the student chart list shows where each submission stands in the audit', () => {
  const { studentAuditState } = require('../src/services/studentAudit.service');
  const key = (r, a) => (studentAuditState(r, a) || {}).key;
  assert.equal(studentAuditState(null), null, 'not submitted');
  assert.equal(key({ at: 1, auditRequestedAt: null }), 'notSent');
  assert.equal(key({ at: 1, auditRequestedAt: new Date() }), 'sent');
  assert.equal(key({ at: 1 }), 'sent', 'results from before Submit to Audit are already queued');
  assert.equal(key({ at: 2, auditRequestedAt: new Date() }, { status: 'draft', resultAt: 2 }), 'inReview');
  assert.equal(key({ at: 3, auditRequestedAt: new Date() }, { status: 'draft', resultAt: 2 }), 'sent', 'a draft of an older submission');
  assert.equal(key({ at: 2, audit: { verdict: 'agree' } }), 'audited');
  assert.equal(key({ at: 2, audit: { appeal: { status: 'open' } } }), 'appealOpen');
  assert.equal(key({ at: 2, audit: { appeal: { status: 'answered' } } }), 'appealAnswered');
  assert.ok(studentAuditState({ at: 1, auditRequestedAt: null }).label, 'label comes from config');
});

test('what the student may do in each audit state', () => {
  const { studentAuditActions } = require('../src/utils/auditState');
  const can = (r, a) => studentAuditActions(r, a);
  const sentAt = new Date();
  // never submitted: Submit is open
  assert.equal(can(null).canSubmit, true);
  // scored, not sent: resubmit or redo
  assert.deepEqual(pick(can({ at: 1, auditRequestedAt: null })), { canSubmit: true, continueAudit: false, canPause: false, canRedo: true, canAppeal: false });
  // with the auditor: locked, may take it back (pause) or redo
  const sent = can({ at: 1, auditRequestedAt: sentAt });
  assert.deepEqual(pick(sent), { canSubmit: false, continueAudit: false, canPause: true, canRedo: true, canAppeal: false });
  assert.ok(sent.lockReason);
  // auditor reviewing: nothing
  assert.deepEqual(pick(can({ at: 1, auditRequestedAt: sentAt }, { status: 'draft', resultAt: 1 })), { canSubmit: false, continueAudit: false, canPause: false, canRedo: false, canAppeal: false });
  // audited: appeal, correct, redo
  assert.deepEqual(pick(can({ at: 1, auditRequestedAt: sentAt, audit: { verdict: 'agree' } })), { canSubmit: false, continueAudit: false, canPause: true, canRedo: true, canAppeal: true });
  // appeal waiting: nothing until answered
  assert.equal(can({ at: 1, audit: { appeal: { status: 'open' } } }).canRedo, false);
  // appeal answered: may appeal again
  assert.equal(can({ at: 1, audit: { appeal: { status: 'answered' } } }).canAppeal, true);
  // correcting: Submit becomes Continue audit, and the student may still appeal
  assert.deepEqual(pick(can({ at: 1, auditRequestedAt: sentAt, auditPausedAt: new Date(), audit: {} })), { canSubmit: true, continueAudit: true, canPause: false, canRedo: true, canAppeal: true });
  // correcting with an appeal waiting: no second appeal, Continue audit waits for the answer
  const waiting = can({ at: 1, auditRequestedAt: sentAt, auditPausedAt: new Date(), audit: { appeal: { status: 'open' } } });
  assert.deepEqual(pick(waiting), { canSubmit: false, continueAudit: false, canPause: false, canRedo: true, canAppeal: false });
  assert.ok(waiting.lockReason);
  // completed: only redo
  assert.deepEqual(pick(can({ at: 1, audit: { finalizedAt: new Date() } })), { canSubmit: false, continueAudit: false, canPause: false, canRedo: true, canAppeal: false });
  assert.equal(can({ at: 1, audit: {} }, { resultAt: 1, finalizedAt: new Date() }).state, 'completed');
});

function pick(a) {
  return { canSubmit: a.canSubmit, continueAudit: a.continueAudit, canPause: a.canPause, canRedo: a.canRedo, canAppeal: a.canAppeal };
}

const finalizeStubs = (w, { audit, result = { at: 1000 } }) => ({
  Chart: { findById: () => q({ _id: CHART, dept: 'EM' }) },
  AuditAssignment: { exists: async () => ({ _id: 'x' }) },
  ChartResult: {
    findOne: () => q(result),
    updateOne: async (filter, update) => (w.result = { filter, update }),
  },
  ChartAudit: {
    findOne: () => q(audit),
    updateOne: async (filter, update) => {
      w.audit = { filter, update };
      return { modifiedCount: 1 };
    },
  },
  ChartWork: { updateOne: async (filter, update) => (w.work = { filter, update }) },
});

test('Verify & complete closes an audited chart and tells the student', async (t) => {
  const w = {};
  stub(t, finalizeStubs(w, { audit: { _id: 'a1', resultAt: 1000, status: 'completed', finalAccuracy: 82, finalizedAt: null, appeal: { status: 'answered' } } }));
  const out = await service.finalizeAudit(auditor, STUDENT, CHART);
  assert.equal(out.finalAccuracy, 82);
  assert.ok(w.audit.update.$set.finalizedAt);
  assert.equal(w.audit.filter.finalizedAt, null, 'only once');
  assert.ok(w.result.update.$set['audit.finalizedAt']);
});

test('Verify & complete waits for the audit and the appeal, and ends a student correction', async (t) => {
  stub(t, finalizeStubs({}, { audit: { _id: 'a1', resultAt: 1000, status: 'draft' } }));
  await assert.rejects(service.finalizeAudit(auditor, STUDENT, CHART), /Complete the audit first/);
  stub(t, finalizeStubs({}, { audit: { _id: 'a1', resultAt: 1000, status: 'completed', appeal: { status: 'open' } } }));
  await assert.rejects(service.finalizeAudit(auditor, STUDENT, CHART), /appeal/);
  stub(t, finalizeStubs({}, { audit: { _id: 'a1', resultAt: 1000, status: 'completed' }, result: { at: 1000, auditPausedAt: new Date() } }));
  const r = await service.finalizeAudit(auditor, STUDENT, CHART); // a student who stopped correcting cannot block it
  assert.ok(r.finalizedAt);
  stub(t, finalizeStubs({}, { audit: { _id: 'a1', resultAt: 1000, status: 'completed', finalizedAt: new Date() } }));
  await assert.rejects(service.finalizeAudit(auditor, STUDENT, CHART), /already completed/);
});

test('the auditor cannot save an audit while the student is correcting the chart', async (t) => {
  stub(t, {
    ...finalizeStubs({}, { audit: null, result: { at: 1000, accuracy: 70, auditPausedAt: new Date() } }),
    Chart: { findById: () => q({ _id: CHART, dept: 'EM', answerKey: [] }) },
  });
  await assert.rejects(service.saveAudit(auditor, STUDENT, CHART, { resultAt: 1000, complete: false }), /correcting/);
});

test('the round snapshot keeps the findings with labels, the feedback and the appeals', () => {
  const { roundOf } = require('../src/utils/auditHistory');
  const r = roundOf(
    { resultAt: 5, autoAccuracy: 60, finalAccuracy: 70, verdict: 'adjusted', findings: [{ code: 'I10', type: 'missing' }], feedback: 'Fix HTN', appeal: { status: 'answered' }, appeals: [], completedAt: new Date() },
    { at: 5, round: 1, audit: { auditorName: 'Asha' } }
  );
  assert.equal(r.round, 1);
  assert.equal(r.findings[0].label, 'Missing code');
  assert.equal(r.feedback, 'Fix HTN');
  assert.equal(r.appeal.status, 'answered');
  assert.equal(r.auditorName, 'Asha');
});
