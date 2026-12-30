const { Allocation, Chart, ChartResult, ChartWork, Department, PurchaseGrant } = require('../models');
const { OPEN_DEPARTMENT } = require('../config/departments');
const { PRODUCTIVITY } = require('../config/productivity');
const { CERT_THRESHOLD } = require('../config/certificates');
const { deptsOf } = require('./purchaseGrant.service');

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'certified', label: 'Certified' },
  { key: 'in-progress', label: 'In progress' },
  { key: 'not-started', label: 'Not started' },
];

// scored: worked charts that have a score (null = not scored yet); only those count for the certificate.
const statusOf = (worked, scored) =>
  scored >= CERT_THRESHOLD ? 'certified' : worked > 0 ? 'in-progress' : 'not-started';

// Charts submitted, average minutes per chart, charts per hour and the last N days (config/productivity.js).
const productivityOf = async (studentId) => {
  const since = new Date(Date.now() - PRODUCTIVITY.recentDays * 24 * 60 * 60 * 1000);
  const [row] = await ChartWork.aggregate([
    { $match: { student: studentId, submittedAt: { $ne: null } } },
    {
      $group: {
        _id: null,
        submitted: { $sum: { $cond: [{ $gt: ['$timeSpent', 0] }, 1, 0] } },
        seconds: { $sum: { $cond: [{ $gt: ['$timeSpent', 0] }, '$timeSpent', 0] } },
        recent: { $sum: { $cond: [{ $gte: ['$submittedAt', since] }, 1, 0] } },
      },
    },
  ]);
  const r = row || { submitted: 0, seconds: 0, recent: 0 };
  const values = {
    submitted: String(r.submitted),
    avgMinutes: r.submitted ? (r.seconds / r.submitted / 60).toFixed(1) : '—',
    perHour: r.seconds ? ((r.submitted * 3600) / r.seconds).toFixed(1) : '—',
    recent: String(r.recent),
  };
  return {
    title: PRODUCTIVITY.title,
    tiles: PRODUCTIVITY.tiles.map((t) => ({ key: t.key, label: t.label.replace('{days}', PRODUCTIVITY.recentDays), value: values[t.key], sub: t.sub })),
  };
};

const getMyProgress = async (student, { status = 'all' } = {}) => {
  const [allocations, aggregates, productivity] = await Promise.all([
    Allocation.find({ student: student._id }).select('dept').lean().then(async (rows) => [...rows, ...(await PurchaseGrant.find({ student: student._id }).select('dept charts.dept').lean()).flatMap((g) => deptsOf(g).map((dept) => ({ dept })))]),
    ChartResult.aggregate([
      { $match: { student: student._id } },
      {
        $facet: {
          departments: [{ $group: { _id: '$dept', worked: { $sum: 1 }, scored: { $sum: { $cond: [{ $gte: ['$accuracy', 0] }, 1, 0] } }, avg: { $avg: '$accuracy' } } }],
          overall: [{ $group: { _id: null, totalWorked: { $sum: 1 }, avg: { $avg: '$accuracy' } } }],
        },
      },
    ]),
    productivityOf(student._id),
  ]);

  const keys = [...new Set(allocations.map((allocation) => allocation.dept))]; // allocated + bought departments
  const [departments, pools] = keys.length
    ? await Promise.all([
        Department.find({ _id: { $in: keys }, ...OPEN_DEPARTMENT })
          .select('name icon group elements order')
          .lean(),
        Chart.aggregate([{ $match: { dept: { $in: keys } } }, { $group: { _id: '$dept', count: { $sum: 1 } } }]),
      ])
    : [[], []];

  const scoreByDept = new Map((aggregates[0]?.departments || []).map((score) => [score._id, score]));
  const poolByDept = new Map(pools.map((pool) => [pool._id, pool.count]));
  const all = departments
    .filter((department) => poolByDept.get(department._id) > 0)
    .map((department) => {
      const score = scoreByDept.get(department._id);
      const worked = score?.worked || 0;
      const scored = score?.scored ?? worked;
      return {
        key: department._id,
        name: department.name,
        icon: department.icon,
        group: department.group,
        elements: department.elements,
        worked,
        avg: score ? Math.round(score.avg) : 0,
        certified: scored >= CERT_THRESHOLD,
        status: statusOf(worked, scored),
      };
    })
    .sort(
      (a, b) =>
        Number(b.certified) - Number(a.certified) ||
        b.worked - a.worked ||
        a.name.localeCompare(b.name)
    );

  const count = (key) => (key === 'all' ? all.length : all.filter((department) => department.status === key).length);
  const overall = aggregates[0]?.overall?.[0];
  const results = status === 'all' ? all : all.filter((department) => department.status === status);

  return {
    status,
    summary: {
      totalWorked: overall?.totalWorked || 0,
      overallAvg: overall ? Math.round(overall.avg) : 0,
      departments: all.length,
      started: all.filter((department) => department.worked > 0).length,
      certified: count('certified'),
    },
    productivity,
    filters: FILTERS.map((filter) => ({ ...filter, count: count(filter.key) })),
    results,
    totalResults: results.length,
  };
};

module.exports = { getMyProgress };
