// Submit lock, Continue audit (finished round kept) and Redo (attempt kept) with stubbed models.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const models = require('../src/models');
const work = require('../src/services/chartWork.service');
const sa = require('../src/services/studentAudit.service');
const q = (v) => ({ select() { return this; }, sort() { return this; }, lean: async () => v });
const stu = { _id: '0123456789abcdef01234567' };
const keep = {};
const stub = (name, fns) => { keep[name] = keep[name] || { ...models[name] }; Object.assign(models[name], fns); };
test.afterEach(() => Object.entries(keep).forEach(([n, f]) => Object.assign(models[n], f)));

const chartDoc = { _id: 'EM-0001', dept: 'EM', deptName: 'E/M', position: 1, answerKey: [{ type: 'PDx', code: 'I10' }], encounterType: 'OP' };
const base = (w, { prev, audit }) => {
  stub('Chart', { findById: () => q(chartDoc), findOne: () => q(chartDoc) });
  stub('Allocation', { find: () => q([{ dept: 'EM', start: 1, end: 10, level: 'all' }]), findOne: () => q({ dept: 'EM', start: 1, end: 10, level: 'all' }) });
  stub('Department', { findById: () => q({ _id: 'EM', elements: [] }) });
  stub('PurchaseGrant', { find: () => q([]) }); // no bought packs
  stub('ChartWork', { findOne: () => q(null), findOneAndUpdate: async () => ({}), updateOne: async () => ({}) });
  stub('ChartAttempt', { countDocuments: async () => 0, findOne: () => q(null), find: () => q([]), create: async (d) => (w.attempt = d) });
  stub('ChartResult', {
    find: () => q([]),
    findOne: () => q(prev),
    findOneAndReplace: async (f, d) => { w.replaced = { f, d }; return prev; },
    create: async (d) => (w.created = d),
    deleteOne: async (f) => (w.deleted = f),
    updateOne: async (f, u) => { w.result = { f, u }; return { modifiedCount: 1 }; },
  });
  stub('ChartAudit', { findOne: () => q(audit), updateOne: async (f, u) => { w.audit = { f, u }; return { modifiedCount: 1 }; }, deleteOne: async (f) => (w.auditDeleted = f) });
};
const sub = { dx: [{ code: 'I10' }], lines: [], draft: {} };

test('submit is refused while the chart is with the auditor', async () => {
  const w = {};
  base(w, { prev: { at: 1, auditRequestedAt: new Date() }, audit: null });
  await assert.rejects(work.submitWork(stu, 'EM-0001', sub), (e) => e.statusCode === 409);
  assert.equal(w.replaced, undefined, 'nothing replaced: audit data is safe');
});

test('continue audit keeps the finished round and sends the correction back', async () => {
  const w = {};
  const audit = { _id: 'a1', status: 'completed', resultAt: 1, autoAccuracy: 50, finalAccuracy: 60, findings: [{ code: 'E119', type: 'missing' }], feedback: 'Add DM', appeal: { status: 'answered' } };
  base(w, { prev: { at: 1, auditRequestedAt: new Date(), auditPausedAt: new Date(), audit: { auditorName: 'Asha' }, round: 1 }, audit });
  const out = await work.submitWork(stu, 'EM-0001', sub);
  assert.equal(out.continued, true);
  assert.ok(w.replaced.d.auditRequestedAt, 'straight back to the auditor');
  assert.equal(w.replaced.d.round, 2);
  assert.equal(w.replaced.f.at, 1, 'only the row that was checked');
  assert.equal(w.audit.u.$push.rounds.feedback, 'Add DM', 'round 1 kept');
  assert.equal(w.audit.u.$push.rounds.findings[0].label, 'Missing code');
});

test('redo copies the attempt to history before removing it', async () => {
  const w = {};
  const prev = { at: 1, accuracy: 60, auditRequestedAt: new Date(), audit: { verdict: 'agree', findings: [] } };
  base(w, { prev, audit: { status: 'completed', resultAt: 1, findings: [] } });
  const out = await sa.redoChart(stu, 'EM', 'EM-0001');
  assert.equal(out.attempt, 1);
  assert.equal(w.attempt.result.accuracy, 60);
  assert.ok(w.attempt.audit);
  assert.equal(w.deleted.at, 1);
});

test('redo is refused while the auditor is reviewing', async () => {
  const w = {};
  base(w, { prev: { at: 1, auditRequestedAt: new Date() }, audit: { status: 'draft', resultAt: 1 } });
  await assert.rejects(sa.redoChart(stu, 'EM', 'EM-0001'), (e) => e.statusCode === 409);
  assert.equal(w.attempt, undefined);
});
