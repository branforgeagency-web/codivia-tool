const { Allocation, Chart, Department, PurchaseGrant } = require('../models');
const { OPEN_DEPARTMENT } = require('../config/departments');
const { ALL_LEVELS, ALLOCATION_LEVELS } = require('../config/allocations');
const { GRANT_MODE, PICK_ERRORS, PICK_FILTERS, PICK_LIMITS, PICK_STATE, PICK_STATES, PICK_TEXT, PICKS_REMOVABLE, UNLOCK_TEXT } = require('../config/chartPicks');
const { WORK_TYPES } = require('../config/workQueue');
const { encounterProfile } = require('../config/encounter');
const { choiceOf, diseaseChoices, diseaseMatch, diseaseNames, diseasesByDept } = require('./disease.service');
const { countLevels, levelPools } = require('./allocation.service');
const { buildAccess } = require('./studentAccess.service');
const { balanceOf, chartsOf, deptsOf, grantsOf, isGrantOpen, isPicks, packView, syncGrants } = require('./purchaseGrant.service');
const { idsByMrn, mrnsOf } = require('./chartMrn.service');
const { chartsAddedEmail } = require('../email');
const ApiError = require('../utils/ApiError');
const httpStatus = require('../utils/httpStatus');
const { fill } = require('../utils/text');

// ---------- Choose Charts: a student spends a bought balance on any chart ----------
// The charts are kept on the pack (PurchaseGrant.charts), so access, expiry and refunds follow the pack.

const conflict = (message) => new ApiError(httpStatus.CONFLICT, message);


// Packs that can still give charts, the one that ends first first, so nothing expires unused.
const spendable = (grants, now) =>
  grants
    .filter((g) => isPicks(g) && isGrantOpen(g, now) && chartsOf(g).length < g.chartCount)
    .sort((a, b) => (a.expiresAt ? +new Date(a.expiresAt) : Infinity) - (b.expiresAt ? +new Date(b.expiresAt) : Infinity) || 0);

// Everything the student already has in one department: open charts, ended ones, and the ones that can
// still be taken back.
const accessIn = async (student, dept, grants, levels, now) => {
  const allocation = await Allocation.findOne({ student: student._id, dept }).select('dept start end level disease').lean();
  const acc = await buildAccess({ dept, allocation, grants: grants.filter((g) => deptsOf(g).includes(dept)), levels, now });
  const removable = new Set(
    grants.filter((g) => isPicks(g) && isGrantOpen(g, now)).flatMap((g) => chartsOf(g).filter((c) => !c.openedAt).map((c) => c.chart))
  );
  const stateOf = (id) => (acc.open.has(id) ? PICK_STATE.MINE : acc.access(id) ? PICK_STATE.EXPIRED : PICK_STATE.AVAILABLE);
  return { stateOf, removable };
};

// Balance, packs and the departments to choose from.
const getOverview = async (student) => {
  await syncGrants(student);
  const now = new Date();
  const [grants, departments, levels, diseases] = await Promise.all([
    grantsOf(student._id),
    Department.find(OPEN_DEPARTMENT).select('name icon group order').sort({ order: 1, _id: 1 }).lean(),
    countLevels(),
    diseasesByDept(),
  ]);
  // Disease filter: only the ones with charts.
  const diseasesOf = (dept) => diseaseChoices((diseases[dept] || []).filter((d) => d.pools[ALL_LEVELS] > 0).map((d) => choiceOf(d)));
  return {
    balance: balanceOf(grants, now),
    packs: grants.filter(isPicks).map((g) => packView(g, now)),
    departments: departments
      .filter((d) => levels[d._id] && levels[d._id][ALL_LEVELS] > 0)
      .map((d) => ({ key: d._id, name: d.name, icon: d.icon, group: d.group, pools: levelPools(levels, d._id), diseases: diseasesOf(d._id) })),
    levels: ALLOCATION_LEVELS,
    states: PICK_STATES,
    limits: PICK_LIMITS,
    text: PICK_TEXT,
  };
};

const poolMatch = async ({ dept, disease, level }) => ({ dept, ...(await diseaseMatch(disease)), ...(level && level !== ALL_LEVELS && { difficulty: level }) });

const findOpenDepartment = async (dept) => {
  const department = await Department.findOne({ _id: dept, ...OPEN_DEPARTMENT }).select('name elements').lean();
  if (!department) throw new ApiError(httpStatus.NOT_FOUND, 'Department not found');
  return department;
};

// One department's charts with the student's state on each. Never the title, record or answer key:
// these charts are not unlocked yet.
const listCharts = async (student, { dept, disease, level = ALL_LEVELS, state = 'all', search, page = 1, limit = PICK_LIMITS.defaultLimit }) => {
  const now = new Date();
  const match = await poolMatch({ dept, disease, level });
  const [department, grants, levels, pool] = await Promise.all([
    findOpenDepartment(dept),
    grantsOf(student._id),
    countLevels([dept]),
    Chart.find(match).sort({ position: 1 }).select('_id').lean(),
  ]);
  const { stateOf, removable } = await accessIn(student, dept, grants, levels, now);
  const term = (search || '').toUpperCase();
  const byMrn = term ? await idsByMrn(term, match) : null;
  const all = pool.filter((c) => !term || c._id.toUpperCase().includes(term) || byMrn.has(c._id)).map((c) => ({ id: c._id, state: stateOf(c._id) }));
  const statesOf = (key) => PICK_FILTERS.find((f) => f.key === key).states;
  const matched = all.filter((c) => statesOf(state).includes(c.state));
  const shown = matched.slice((page - 1) * limit, page * limit);
  const shownIds = shown.map((c) => c.id);
  const [rows, mrns] = await Promise.all([
    Chart.find({ _id: { $in: shownIds } }).select('difficulty disease workType encounterType billingType patient.age patient.sex').lean(),
    mrnsOf(shownIds),
  ]);
  const byId = new Map(rows.map((c) => [c._id, c]));
  const names = await diseaseNames(rows.map((c) => c.disease));
  return {
    results: shown
      .filter((c) => byId.has(c.id))
      .map(({ id, state: s }) => {
        const c = byId.get(id);
        return {
          id,
          mrn: mrns.get(id) || '',
          state: s,
          difficulty: c.difficulty,
          disease: names.get(String(c.disease)) || '',
          workType: c.workType || WORK_TYPES.CODE,
          encounterType: encounterProfile(c, department.elements).encounterType,
          patient: { age: c.patient.age, sex: c.patient.sex },
          canRemove: PICKS_REMOVABLE && s === PICK_STATE.MINE && removable.has(id),
        };
      }),
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(matched.length / limit)),
    totalResults: matched.length,
    filters: PICK_FILTERS.map(({ key, label, states }) => ({ key, label, count: all.filter((c) => states.includes(c.state)).length })),
    newCount: all.filter((c) => c.state === PICK_STATE.AVAILABLE).length, // what "Add next" can take: never charts the student had before
  };
};

// Map: chart id → { id, dept, deptName, diseaseName, difficulty, state } for the charts on offer (active departments);
// an id that is missing is gone.
const resolveCharts = async (student, ids, grants, now) => {
  const charts = await Chart.find({ _id: { $in: ids } }).select('dept difficulty disease').lean();
  const depts = [...new Set(charts.map((c) => c.dept))];
  const [active, levels] = await Promise.all([Department.find({ _id: { $in: depts }, ...OPEN_DEPARTMENT }).select('name').lean(), countLevels(depts)]);
  const nameOf = new Map(active.map((d) => [d._id, d.name]));
  const diseases = await diseaseNames(charts.map((c) => c.disease));
  const accessOf = new Map(await Promise.all(active.map(async ({ _id }) => [_id, await accessIn(student, _id, grants, levels, now)])));
  return new Map(
    charts
      .filter((c) => nameOf.has(c.dept))
      .map((c) => [c._id, { id: c._id, dept: c.dept, deptName: nameOf.get(c.dept), diseaseName: diseases.get(String(c.disease)) || '', difficulty: c.difficulty, state: accessOf.get(c.dept).stateOf(c._id) }])
  );
};

// Adds these charts to the student's packs. Charts they can already open are skipped (never charged).
// left = the balance the student saw when they confirmed: if it is different now (another tab, or a first
// try whose answer was lost), nothing is added, because an added chart cannot be taken back.
const pickCharts = async (student, chartIds, seenLeft) => {
  await syncGrants(student);
  const now = new Date();
  const ids = [...new Set(chartIds)];
  const grants = await grantsOf(student._id);
  if (seenLeft !== undefined && seenLeft !== balanceOf(grants, now).left) throw conflict(PICK_ERRORS.changed);
  const charts = await resolveCharts(student, ids, grants, now);
  if (charts.size !== ids.length) throw conflict(PICK_ERRORS.notFound);

  const wanted = ids.filter((id) => charts.get(id).state !== PICK_STATE.MINE);
  if (!wanted.length) throw conflict(PICK_ERRORS.allMine);

  const { left } = balanceOf(grants, now);
  if (!left) throw conflict(PICK_ERRORS.noBalance);
  if (wanted.length > left) throw conflict(fill(PICK_ERRORS.notEnough, { n: wanted.length, left }));

  const queue = [...wanted];
  const added = []; // { …chart, expiresAt }
  for (const g of spendable(grants, now)) {
    if (!queue.length) break;
    const take = queue.splice(0, g.chartCount - chartsOf(g).length);
    // One atomic update per pack: refused when another request spent the balance (or added one of these) meanwhile.
    const { modifiedCount } = await PurchaseGrant.updateOne(
      {
        _id: g._id,
        revokedAt: null,
        [`charts.${g.chartCount - take.length}`]: { $exists: false },
        'charts.chart': { $nin: take },
      },
      { $push: { charts: { $each: take.map((id) => ({ chart: id, dept: charts.get(id).dept, pickedAt: now, openedAt: null })) } } }
    );
    if (!modifiedCount) {
      if (added.length) break; // keep what was added; the page shows the real balance
      throw conflict(PICK_ERRORS.changed);
    }
    added.push(...take.map((id) => ({ ...charts.get(id), expiresAt: g.expiresAt })));
  }
  const balance = balanceOf(await grantsOf(student._id));
  chartsAddedEmail(student._id, { charts: added, left: balance.left }); // not awaited, never throws
  return { added: added.length, skipped: ids.length - wanted.length, balance, message: fill(PICK_TEXT.added, { n: added.length }) };
};

// "Add the next N": the first available charts of a department + disease + level, in order.
const pickNext = async (student, { dept, disease, level = ALL_LEVELS, count, left }) => {
  await syncGrants(student);
  const now = new Date();
  const [, grants, levels, pool] = await Promise.all([
    findOpenDepartment(dept),
    grantsOf(student._id),
    countLevels([dept]),
    poolMatch({ dept, disease, level }).then((match) => Chart.find(match).sort({ position: 1 }).select('_id').lean()),
  ]);
  const { stateOf } = await accessIn(student, dept, grants, levels, now);
  const ids = pool.filter((c) => stateOf(c._id) === PICK_STATE.AVAILABLE).slice(0, count).map((c) => c._id);
  if (!ids.length) throw conflict(PICK_ERRORS.noneLeft);
  return pickCharts(student, ids, left);
};

// My Charts, Locked tab: every locked chart of a department at once (one chart = pickCharts). Costs 1 each.
const unlockCharts = async (student, { dept, left }) => {
  await syncGrants(student);
  const [grants, levels] = await Promise.all([grantsOf(student._id), countLevels([dept]), findOpenDepartment(dept)]);
  const allocation = await Allocation.findOne({ student: student._id, dept }).select('dept start end level disease').lean();
  const { locked } = await buildAccess({ dept, allocation, grants: grants.filter((g) => deptsOf(g).includes(dept)), levels });
  if (!locked.length) throw conflict(UNLOCK_TEXT.none);
  const r = await pickCharts(student, locked.map((c) => c._id), left);
  return { ...r, message: fill(UNLOCK_TEXT.done, { n: r.added }) };
};

// Take back a chart that was never opened: the balance gets it back. Off while PICKS_REMOVABLE is false.
const removePick = async (student, chartId) => {
  if (!PICKS_REMOVABLE) throw conflict(PICK_ERRORS.final);
  const { modifiedCount } = await PurchaseGrant.updateOne(
    {
      student: student._id,
      mode: GRANT_MODE.PICKS,
      revokedAt: null,
      $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
      charts: { $elemMatch: { chart: chartId, openedAt: null } },
    },
    { $pull: { charts: { chart: chartId, openedAt: null } } }
  );
  if (!modifiedCount) throw conflict(PICK_ERRORS.opened);
  return { balance: balanceOf(await grantsOf(student._id)), message: PICK_TEXT.removed };
};

// The student opened the chart: it now stays in the pack.
const markOpened = (studentId, chartId) =>
  PurchaseGrant.updateMany(
    { student: studentId, charts: { $elemMatch: { chart: chartId, openedAt: null } } },
    { $set: { 'charts.$[c].openedAt': new Date() } },
    { arrayFilters: [{ 'c.chart': chartId, 'c.openedAt': null }] }
  );

module.exports = { getOverview, listCharts, pickCharts, pickNext, unlockCharts, removePick, markOpened, spendable };
