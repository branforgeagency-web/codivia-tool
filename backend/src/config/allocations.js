// Allocation by difficulty level. An allocation's range (start..end) counts the department's charts in
// pool order; with a level it counts only the charts of that difficulty (charts 1-20 = the first 20
// beginner charts). 'all' = every chart (allocations made before levels existed). Keys other than
// 'all' must match the chart difficulties (models/chart.model.js DIFFICULTIES).
const ALL_LEVELS = 'all';

const ALLOCATION_LEVELS = Object.freeze([
  { key: ALL_LEVELS, label: 'All levels' },
  { key: 'beginner', label: 'Beginner' },
  { key: 'moderate', label: 'Moderate' },
  { key: 'advanced', label: 'Advanced' },
]);
const ALLOCATION_LEVEL_KEYS = Object.freeze(ALLOCATION_LEVELS.map((l) => l.key));

// The difficulties a chart can have, for the pages (sent with GET /reference/work-queue).
const CHART_LEVELS = Object.freeze(ALLOCATION_LEVELS.filter((l) => l.key !== ALL_LEVELS));
// The difficulty of a new upload until the admin picks another one.
const DEFAULT_CHART_LEVEL = 'moderate';

module.exports = { ALL_LEVELS, CHART_LEVELS, DEFAULT_CHART_LEVEL, ALLOCATION_LEVELS, ALLOCATION_LEVEL_KEYS };
