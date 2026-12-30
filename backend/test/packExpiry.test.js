const test = require('node:test');
const assert = require('node:assert/strict');
const { Allocation, Chart, ChartAudit, ChartResult, ChartWork, Department, Disease, PurchaseGrant } = require('../src/models');
const { GRANT_MODE, PICK_FILTERS } = require('../src/config/chartPicks');
const { ACCOUNT_EMAILS: A } = require('../src/config/emails');
const { buildAccess } = require('../src/services/studentAccess.service');
const { reminderDue } = require('../src/services/packReminder.service');
const { findChart } = require('../src/services/chartWork.service');
const { buildPackEndingEmail } = require('../src/email/account');

const now = new Date('2026-12-30T06:00:00Z');
const day = (n, from = now) => new Date(+from + n * 86400000);
const charts = (...ids) => ids.map((id) => ({ chart: id, dept: 'CARDIO', openedAt: null }));
const pack = (id, extra = {}) => ({ _id: id, student: 's', payment: 'p' + id, name: 'Pack ' + id, mode: GRANT_MODE.PICKS, chartCount: 10, charts: [], paidAt: day(-30), expiresAt: day(30), revokedAt: null, ...extra });

// A chainable query that answers `rows`.
const query = (rows) => {
  const q = { then: (ok, no) => Promise.resolve(rows).then(ok, no) };
  ['select', 'sort', 'skip', 'limit', 'lean'].forEach((k) => (q[k] = () => q));
  return q;
};
const idsIn = (filter) => (filter.$or ? filter.$or.flatMap(idsIn) : filter._id.$in);
const stubCharts = (t) => t.mock.method(Chart, 'find', (f) => query([...new Set(idsIn(f))].map((id, i) => ({ _id: id, position: i + 1 }))));
const access = (grants, at = now) => buildAccess({ dept: 'CARDIO', allocation: null, grants, levels: { CARDIO: { all: 50, diseases: {} } }, now: at });
const ids = (rows) => rows.map((c) => c._id);

test('only the ended pack locks: the same package bought again keeps its own charts open', async (t) => {
  stubCharts(t);
  const acc = await access([pack('1', { expiresAt: day(-1), charts: charts('A-1', 'A-2') }), pack('2', { charts: charts('B-1') })]);
  assert.deepEqual(ids(acc.charts), ['B-1']);
  assert.deepEqual(ids(acc.locked), ['A-1', 'A-2']);
  assert.equal(acc.access('A-1').key, 'expired');
  assert.equal(acc.access('B-1'), null);
  assert.deepEqual(acc.match._id.$in, ['B-1']); // locked charts never reach the workspace filter
});

test('a locked chart chosen again with a new pack is open', async (t) => {
  stubCharts(t);
  const acc = await access([pack('1', { expiresAt: day(-1), charts: charts('A-1', 'A-2') }), pack('2', { charts: charts('A-1') })]);
  assert.deepEqual([ids(acc.charts), ids(acc.locked)], [['A-1'], ['A-2']]);
});

test('Choose Charts: a chart the student had before counts as available', () => {
  assert.deepEqual(PICK_FILTERS.find((f) => f.key === 'available').states, ['available', 'expired']);
});

test('a locked chart is refused for work, but its result can be read', async (t) => {
  t.mock.method(Chart, 'findOne', () => query({ _id: 'A-1', dept: 'CARDIO', position: 1 }));
  t.mock.method(Allocation, 'findOne', () => query(null));
  t.mock.method(PurchaseGrant, 'find', () => query([pack('1', { expiresAt: new Date(Date.now() - 1000), charts: charts('A-1') })]));
  await assert.rejects(() => findChart({ _id: 's' }, 'CARDIO', 'A-1'), (e) => e.statusCode === 403);
  assert.equal((await findChart({ _id: 's' }, 'CARDIO', 'A-1', undefined, { allowLocked: true }))._id, 'A-1');
});

test('queue: locked charts are only in the Locked tab and in no count', async (t) => {
  const { getMyQueue } = require('../src/services/myChart.service');
  const grants = [pack('1', { expiresAt: new Date(Date.now() - 1000), charts: charts('A-1', 'A-2') }), pack('2', { expiresAt: new Date(Date.now() + 1e9), charts: charts('B-1') }), pack('f', { free: true, expiresAt: null, chartCount: 1 })];
  const { Payment } = require('../src/models');
  t.mock.method(Payment, 'find', () => query([]));
  t.mock.method(PurchaseGrant, 'find', () => query(grants));
  t.mock.method(Allocation, 'find', () => query([]));
  t.mock.method(Allocation, 'findOne', () => query(null));
  t.mock.method(Department, 'findOne', () => query({ _id: 'CARDIO', name: 'Cardiology', elements: ['icd'] }));
  t.mock.method(Disease, 'find', () => query([]));
  t.mock.method(Chart, 'aggregate', async () => []);
  t.mock.method(Chart, 'countDocuments', async (f) => f._id.$in.length);
  stubCharts(t);
  t.mock.method(ChartResult, 'find', () => query([{ chart: 'A-1', accuracy: 92, at: 1 }]));
  t.mock.method(ChartWork, 'find', () => query([]));
  t.mock.method(ChartAudit, 'find', () => query([]));

  const todo = await getMyQueue({ _id: 's' }, 'CARDIO');
  assert.deepEqual(todo.results.map((c) => [c.id, c.access]), [['B-1', null]]);
  assert.deepEqual([todo.summary.assigned, todo.summary.worked, todo.summary.locked], [1, 0, 2]);
  assert.deepEqual(todo.filters.map((f) => [f.key, f.count]), [['todo', 1], ['deferred', 0], ['done', 0], ['locked', 2]]);
  assert.deepEqual([todo.unlock.count, todo.unlock.left], [2, 10]); // 9 of pack 2 + 1 free

  const locked = await getMyQueue({ _id: 's' }, 'CARDIO', { status: 'locked' });
  assert.deepEqual(locked.results.map((c) => [c.id, c.access.key, c.accuracy]), [['A-1', 'expired', 92], ['A-2', 'expired', null]]);
});

test('reminders: 7 days and 1 day before, each once', () => {
  const at = (n, extra) => reminderDue(pack('1', { expiresAt: day(n), ...extra }), now);
  assert.equal(at(8), null);
  assert.equal(at(7), 7);
  assert.equal(at(3), 7); // a missed check is made up
  assert.equal(at(1), 1);
  assert.equal(at(-1), null);
  assert.equal(at(3, { reminded: { days: 7, expiresAt: day(3) } }), null);
  assert.equal(at(0.5, { reminded: { days: 7, expiresAt: day(0.5) } }), 1);
  assert.equal(at(0.5, { reminded: { days: 1, expiresAt: day(0.5) } }), null);
  assert.equal(at(3, { reminded: { days: 1, expiresAt: day(-20) } }), 7); // the end date moved
  assert.equal(at(6.9, { paidAt: day(-0.1) }), null); // 7-day pack: nothing on the day it is bought
  assert.equal(at(3, { revokedAt: now }), null);
  assert.equal(at(3, { free: true }), null);
});

test('reminder email: the charts that lock and the balance that is lost', () => {
  const list = Array.from({ length: A.packEnding.listMax + 2 }, (_, i) => ({ id: `C-${i}`, deptName: 'Cardiology', diseaseName: '', difficulty: 'beginner' }));
  const data = { user: { name: 'Ravi' }, pack: { name: '60 Charts', expiresAt: day(7) }, mrns: new Map() };
  const m = buildPackEndingEmail({ ...data, charts: list, unchosen: 4 });
  for (const s of ['Ravi', '60 Charts', 'C-0', 'and 2 more', A.packEnding.nextUnchosen, A.packEnding.nextLock]) assert.ok(m.text.includes(s), s);
  const none = buildPackEndingEmail({ ...data, charts: list.slice(0, 1), unchosen: 0 });
  assert.ok(!none.text.includes(A.packEnding.nextUnchosen));
});

test('packs A and B both ended, C bought: charts of A and B are listed as available and can be chosen again with C', async (t) => {
  const { listCharts, pickCharts, pickNext, unlockCharts } = require('../src/services/chartPick.service');
  const { Payment } = require('../src/models');
  t.mock.method(require('../src/models').User, 'findById', () => query(null)); // no "charts added" email
  const past = new Date(Date.now() - 1000);
  const fresh = () => [
    pack('A', { expiresAt: past, charts: charts('A-1', 'X-1') }),
    pack('B', { expiresAt: past, charts: charts('B-1', 'X-1') }), // X-1 was bought in both
    pack('C', { expiresAt: new Date(Date.now() + 1e9), chartCount: 3 }),
    pack('f', { free: true, expiresAt: null, chartCount: 1, charts: charts('F-1') }),
  ];
  let grants = fresh();
  const pool = ['A-1', 'B-1', 'X-1', 'F-1', 'N-1'];
  t.mock.method(Payment, 'find', () => query([]));
  t.mock.method(PurchaseGrant, 'find', () => query(grants));
  t.mock.method(PurchaseGrant, 'updateOne', async (f, u) => {
    grants = grants.map((g) => (g._id === f._id ? { ...g, charts: [...g.charts, ...u.$push.charts.$each] } : g));
    return { modifiedCount: 1 };
  });
  t.mock.method(Allocation, 'find', () => query([]));
  t.mock.method(Allocation, 'findOne', () => query(null));
  t.mock.method(Department, 'findOne', () => query({ _id: 'CARDIO', name: 'Cardiology', elements: ['icd'] }));
  t.mock.method(Department, 'find', () => query([{ _id: 'CARDIO', name: 'Cardiology' }]));
  t.mock.method(Disease, 'find', () => query([]));
  t.mock.method(Chart, 'aggregate', async () => []);
  t.mock.method(Chart, 'find', (f) => query((f._id || f.$or ? [...new Set(idsIn(f))] : pool).map((id, i) => ({ _id: id, dept: 'CARDIO', position: i + 1, difficulty: 'beginner', patient: {} }))));
  const me = { _id: 's' };
  const states = async (state) => (await listCharts(me, { dept: 'CARDIO', state })).results.map((c) => c.id).sort();

  assert.deepEqual(await states('available'), ['A-1', 'B-1', 'N-1', 'X-1']);
  assert.deepEqual(await states('expired'), ['A-1', 'B-1', 'X-1']);

  const one = await pickCharts(me, ['A-1'], 3);
  assert.deepEqual([one.added, one.balance.left], [1, 2]);
  assert.deepEqual(await states('mine'), ['A-1', 'F-1']);
  assert.deepEqual(await states('expired'), ['B-1', 'X-1']); // still listed, still available

  const rest = await unlockCharts(me, { dept: 'CARDIO', left: 2 }); // X-1 costs 1, not 2
  assert.deepEqual([rest.added, rest.balance.left], [2, 0]);
  assert.deepEqual(await states('expired'), []);

  grants = fresh();
  await pickNext(me, { dept: 'CARDIO', count: 3, left: 3 });
  assert.deepEqual(await states('mine'), ['F-1', 'N-1']); // "Add next" takes new charts only
});
