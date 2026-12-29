const test = require('node:test');
const assert = require('node:assert');
const { Allocation, Chart, ChartUpload, Department, Disease, System } = require('../src/models');
const { diseaseMatch, groupDiseases, createDisease, deleteDisease, assertInDepartment } = require('../src/services/disease.service');
const { checkPublishable, chartFields, applyUploadEdits } = require('../src/services/chartUpload.service');
const { diseaseFilter } = require('../src/validations/disease.validation');
const { createUpload } = require('../src/validations/chartUpload.validation');

const HF = '6b334c6cb8a2724b10a36e01';
const AF = '6b334c6cb8a2724b10a36e02';
const actor = { _id: '6b334c6cb8a2724b10a36e09' };
Disease.find = () => ({ select: () => ({ lean: async () => [] }) }); // nothing is in a system, unless a test says so
System.find = Disease.find;
const lean = (v) => ({ select: () => ({ lean: async () => v }), lean: async () => v });
const upload = (extra) => ({ encounterType: 'OP', workType: 'code', difficulty: 'moderate', title: 'T', record: 'R', answerKey: [{ code: 'I50.9', type: 'PDx', desc: 'd', why: 'w' }], ...extra });

test('charts are counted by disease and level; charts without a disease are listed last as General', () => {
  const rows = [
    { _id: { dept: 'CARDIO', disease: null, level: 'beginner' }, n: 5 },
    { _id: { dept: 'CARDIO', disease: HF, level: 'beginner' }, n: 2 },
    { _id: { dept: 'CARDIO', disease: HF, level: 'advanced' }, n: 1 },
    { _id: { dept: 'EM', disease: null, level: 'moderate' }, n: 3 },
  ];
  const out = groupDiseases([{ _id: HF, dept: 'CARDIO', name: 'Heart failure' }, { _id: AF, dept: 'CARDIO', name: 'Atrial fibrillation' }], rows);
  assert.deepEqual(out.CARDIO.filter((d) => !d.isSystem).map((d) => [d.name, d.pools.all, d.pools.beginner, d.pools.advanced]), [['Atrial fibrillation', 0, 0, 0], ['Heart failure', 3, 2, 1], ['General', 5, 5, 0]]);
  assert.deepEqual(out.EM.map((d) => [d.key, d.pools.all]), [['sys:none', 3], ['none', 3]]);
});

test('disease filter: all, none and an id', async () => {
  assert.deepEqual(await diseaseMatch('all'), {});
  assert.deepEqual(await diseaseMatch('none'), { disease: null });
  assert.equal(String((await diseaseMatch(HF)).disease), HF);
  assert.equal(diseaseFilter.validate(undefined).value, 'all');
  assert.ok(diseaseFilter.validate('x').error);
  assert.ok(diseaseFilter.validate({ $ne: null }).error);
});

test('a new upload needs a disease to be published; one from before does not', () => {
  assert.throws(() => checkPublishable(upload({ diseaseRequired: true })), /Choose the disease/);
  assert.doesNotThrow(() => checkPublishable(upload({ diseaseRequired: true, disease: HF })));
  assert.doesNotThrow(() => checkPublishable(upload({})));
  assert.equal(chartFields(upload({ disease: HF })).disease, HF);
  assert.equal(chartFields(upload({})).disease, undefined);
});

test('an edit without the disease field keeps it; an empty one clears it', () => {
  const u = new ChartUpload({ ...upload({ disease: HF }), dept: 'CARDIO' });
  applyUploadEdits(u, { title: 'New' });
  assert.equal(String(u.disease), HF);
  applyUploadEdits(u, { disease: '' });
  assert.equal(u.disease, undefined);
});

test('the client cannot set diseaseRequired', () => {
  assert.ok(createUpload.body.validate({ dept: 'CARDIO', title: 'T', record: 'R', encounterType: 'OP', diseaseRequired: false }).error);
  assert.ok(!createUpload.body.validate({ dept: 'CARDIO', title: 'T', record: 'R', encounterType: 'OP', disease: HF }).error);
});

test('names: spaces cleaned, a duplicate is a clear 409', async (t) => {
  t.mock.method(Department, 'findById', () => lean({ _id: 'CARDIO', name: 'Cardiology' }));
  const save = t.mock.method(Disease.prototype, 'save', async function () { return this; });
  const out = await createDisease({ dept: 'CARDIO', name: '  Heart   failure ' }, actor);
  assert.deepEqual([out.name, save.mock.calls[0].this.nameKey], ['Heart failure', 'heart failure']);
  save.mock.mockImplementation(async () => { throw Object.assign(new Error('dup'), { code: 11000 }); });
  await assert.rejects(createDisease({ dept: 'CARDIO', name: 'Heart failure' }, actor), { statusCode: 409, message: 'Cardiology already has a disease called "Heart failure"' });
});

test('a disease with charts or drafts is not deleted, and must belong to the department', async (t) => {
  t.mock.method(Disease, 'findById', () => lean({ _id: HF, dept: 'CARDIO', name: 'Heart failure' }));
  const del = t.mock.method(Disease, 'deleteOne', async () => ({}));
  t.mock.method(Allocation, 'deleteMany', async () => ({}));
  const charts = t.mock.method(Chart, 'countDocuments', async () => 0);
  const drafts = t.mock.method(ChartUpload, 'countDocuments', async () => 1);
  await assert.rejects(deleteDisease(HF), { statusCode: 409 });
  charts.mock.mockImplementation(async () => 2);
  drafts.mock.mockImplementation(async () => 0);
  await assert.rejects(deleteDisease(HF), { statusCode: 409 });
  assert.equal(del.mock.callCount(), 0);
  charts.mock.mockImplementation(async () => 0);
  await deleteDisease(HF);
  assert.equal(del.mock.callCount(), 1);
  t.mock.method(Disease, 'exists', async () => null);
  await assert.rejects(assertInDepartment(HF, 'EM'), { statusCode: 400 });
  await assertInDepartment(undefined, 'EM');
});

// ---- allocation by disease ----
const allocation = require('../src/services/allocation.service');
const { planGrants } = require('../src/services/purchaseGrant.service');

test('an allocation counts in its disease and level; one without a disease still counts every chart', async () => {
  Chart.aggregate = async () => [
    { _id: { dept: 'CARDIO', disease: null, level: 'beginner' }, n: 5 },
    { _id: { dept: 'CARDIO', disease: HF, level: 'beginner' }, n: 2 },
    { _id: { dept: 'CARDIO', disease: HF, level: 'advanced' }, n: 1 },
  ];
  const levels = await allocation.countLevels();
  const pool = (extra) => allocation.poolOf(levels, { dept: 'CARDIO', ...extra });
  assert.equal(pool({}), 8);
  assert.equal(pool({ level: 'beginner' }), 7);
  assert.equal(pool({ disease: 'none' }), 5);
  assert.equal(pool({ disease: HF }), 3);
  assert.equal(pool({ disease: HF, level: 'advanced' }), 1);
  assert.equal(pool({ disease: AF }), 0, 'a disease of another department has no charts here');
  assert.deepEqual(allocation.levelPools(levels, 'CARDIO'), { all: 8, beginner: 7, moderate: 0, advanced: 1 });
});

test('a chart is inside a disease allocation only by its number within that disease', async () => {
  const filters = [];
  Chart.countDocuments = async (f) => filters.push(f) && 1; // one earlier chart of the disease
  const a = { dept: 'CARDIO', start: 2, end: 3, disease: HF };
  const chart = { dept: 'CARDIO', position: 90, difficulty: 'beginner' };
  assert.equal(await allocation.inAllocation(a, { ...chart, disease: HF }), true);
  assert.equal(String(filters[0].disease), HF);
  assert.equal(await allocation.inAllocation(a, { ...chart, disease: AF }), false);
  assert.equal(await allocation.inAllocation(a, chart), false);
  assert.equal(await allocation.inAllocation({ dept: 'CARDIO', start: 80, end: 90 }, chart), true, 'old allocation: by position');
  assert.equal(filters.length, 1);
});

test('a disease allocation does not move where an older pack starts', () => {
  const payment = { _id: 'p1', status: 'captured', packageSnapshot: { dept: 'CARDIO', chartCount: 5 } };
  const start = (allocations) => planGrants({ student: 's', payments: [payment], grants: [], allocations }).creates[0].start;
  assert.equal(start([{ dept: 'CARDIO', end: 10 }]), 11);
  assert.equal(start([{ dept: 'CARDIO', end: 10, disease: HF }]), 1);
});

test('deleting an empty disease also removes the allocations made for it', async () => {
  let removed;
  Disease.findById = () => lean({ _id: HF, dept: 'CARDIO', name: 'Heart Failure' });
  Chart.countDocuments = async () => 0;
  ChartUpload.countDocuments = async () => 0;
  Disease.deleteOne = async () => ({});
  Allocation.deleteMany = async (f) => (removed = f);
  await deleteDisease(HF);
  assert.deepEqual(removed, { dept: 'CARDIO', disease: HF });
});

// ---- systems: department → system → disease ----
const SYS = '6b334c6cb8a2724b10a36f01';
const { countedChoices, diseaseNames, diseaseTest } = require('../src/services/disease.service');
const { deleteSystem, createSystem } = require('../src/services/system.service');

test('systems come first with the charts of their diseases; the rest is in General', () => {
  const out = groupDiseases(
    [{ _id: HF, dept: 'CARDIO', name: 'Heart failure', system: SYS }, { _id: AF, dept: 'CARDIO', name: 'AF' }],
    [{ _id: { dept: 'CARDIO', disease: HF, level: 'beginner' }, n: 2 }, { _id: { dept: 'CARDIO', disease: AF, level: 'beginner' }, n: 1 }, { _id: { dept: 'CARDIO', disease: null, level: 'moderate' }, n: 4 }],
    [{ _id: SYS, dept: 'CARDIO', name: 'Pump' }]
  );
  assert.deepEqual(out.CARDIO.map((d) => [d.key, d.system, d.pools.all]), [['sys:' + SYS, undefined, 2], ['sys:none', undefined, 5], [AF, 'sys:none', 1], [HF, 'sys:' + SYS, 2], ['none', 'sys:none', 4]]);
});

test('a whole system as filter, allocation, name and choices', async () => {
  const find = Disease.find;
  const findSystem = System.find;
  Disease.find = () => lean([{ _id: HF, name: 'Heart failure', system: SYS }]);
  System.find = () => lean([{ _id: SYS, name: 'Pump' }]);
  try {
    assert.deepEqual(await diseaseMatch('sys:' + SYS), { disease: { $in: [HF] } });
    assert.deepEqual(await diseaseMatch('sys:none'), { disease: { $nin: [HF] } });
    const [inPump, inGeneral] = await Promise.all([diseaseTest('sys:' + SYS), diseaseTest('sys:none')]);
    assert.deepEqual([{ disease: HF }, { disease: AF }, {}].map((c) => [inPump(c), inGeneral(c)]), [[true, false], [false, true], [false, true]]);
    const names = await diseaseNames([HF, 'sys:' + SYS, 'sys:none']);
    assert.deepEqual([HF, 'sys:' + SYS, 'sys:none'].map((k) => names.get(k)), ['Pump › Heart failure', 'Pump', 'General']);
    assert.deepEqual((await countedChoices([[HF, 3], ['none', 1]])).map((d) => [d.name, d.count]), [['All diseases', 4], ['Pump', 3], ['General', 1], ['Heart failure', 3], ['General', 1]]);
    Chart.aggregate = async () => [{ _id: { dept: 'CARDIO', disease: HF, level: 'beginner' }, n: 3 }, { _id: { dept: 'CARDIO', disease: null, level: 'beginner' }, n: 5 }];
    const levels = await allocation.countLevels();
    assert.equal(allocation.poolOf(levels, { dept: 'CARDIO', disease: 'sys:' + SYS }), 3);
    assert.equal(allocation.poolOf(levels, { dept: 'CARDIO', disease: 'sys:none', level: 'beginner' }), 5);
    assert.equal(diseaseFilter.validate('sys:' + SYS).error, undefined);
    assert.ok(diseaseFilter.validate('sys:x').error);
  } finally {
    Disease.find = find;
    System.find = findSystem;
  }
});

test('a system with diseases stays; the name General is taken', async (t) => {
  t.mock.method(System, 'findById', async () => ({ _id: SYS, dept: 'CARDIO', name: 'Pump' }));
  t.mock.method(Disease, 'countDocuments', async () => 2);
  await assert.rejects(deleteSystem(SYS), { statusCode: 409 });
  t.mock.method(Department, 'findById', () => lean({ name: 'Cardiology' }));
  await assert.rejects(createSystem({ dept: 'CARDIO', name: ' general ' }, actor), { statusCode: 400 });
});
