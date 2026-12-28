// The MRN every uploaded chart gets: MRN0000001, MRN0000002 … given once, when the chart is first saved.
// Rules (user, 2026-12-28): never the same number twice, never a skipped number, and a deleted chart's
// number is not used again; the other charts keep theirs. See services/chartMrn.service.js.
const CHART_MRN = Object.freeze({ counter: 'chartMrn', prefix: 'MRN', digits: 7 });

// How a record writes the number; the value after one of these is replaced by the chart's own MRN.
const MRN_LABELS = Object.freeze(['MRN', 'Med Rec Num', 'Medical Record Number']);

module.exports = { CHART_MRN, MRN_LABELS };
