// Diseases group a department's charts: department → disease → difficulty → charts (2026-12-29).
// An admin creates them and picks one for every new chart; nothing is read from the chart file.
// Charts from before were moved into a real disease called "General" of their department (2026-12-29, user;
// scripts/moveChartsToGeneral.js). A chart that still has none is listed as GENERAL too (key NO_DISEASE).
const ALL_DISEASES = 'all';
const NO_DISEASE = 'none'; // filter key for charts without a disease
// An allocation can also be for one disease (Allocation.disease); ALL_DISEASES = every chart, as before.
const GENERAL = Object.freeze({ key: NO_DISEASE, name: 'General' });

const ALL_DISEASES_CHOICE = Object.freeze({ key: ALL_DISEASES, name: 'All diseases' }); // first choice of every disease filter

const DISEASE_LIMITS = Object.freeze({ name: 80 });

const DISEASE_ERRORS = Object.freeze({
  notFound: 'Disease not found',
  wrongDept: 'Choose a disease of this department',
  required: 'Choose the disease of this chart',
  exists: '{dept} already has a disease called "{name}"',
  inUse: '{name} has {n} chart(s), drafts included, so it cannot be deleted. You can rename it.',
});

module.exports = { ALL_DISEASES, ALL_DISEASES_CHOICE, NO_DISEASE, GENERAL, DISEASE_LIMITS, DISEASE_ERRORS };
