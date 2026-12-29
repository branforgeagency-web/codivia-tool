// Systems and diseases group a department's charts: department → system → disease → difficulty → charts (2026-12-29).
// A disease belongs to one system (Disease.system); diseases without one are in the system "General".
// An admin creates them and picks one for every new chart; nothing is read from the chart file.
// Charts from before were moved into a real disease called "General" of their department (2026-12-29, user;
// scripts/moveChartsToGeneral.js). A chart that still has none is listed as GENERAL too (key NO_DISEASE).
const ALL_DISEASES = 'all';
const NO_DISEASE = 'none'; // filter key for charts without a disease
// An allocation can also be for one disease (Allocation.disease); ALL_DISEASES = every chart, as before.
const GENERAL = Object.freeze({ key: NO_DISEASE, name: 'General' });

const ALL_DISEASES_CHOICE = Object.freeze({ key: ALL_DISEASES, name: 'All diseases', systemName: 'All systems' }); // first choice of every disease filter

// A filter / allocation key can also mean a whole system: 'sys:<system id>', or 'sys:none' for General.
const SYSTEM_PREFIX = 'sys:';
const NO_SYSTEM = 'none';
const GENERAL_SYSTEM = Object.freeze({ key: SYSTEM_PREFIX + NO_SYSTEM, name: 'General' });
const NAME_SEPARATOR = ' › '; // "Coronary › Heart failure" in lists, emails and reports

const DISEASE_LIMITS = Object.freeze({ name: 80 });

const DISEASE_ERRORS = Object.freeze({
  notFound: 'Disease not found',
  wrongDept: 'Choose a disease of this department',
  required: 'Choose the disease of this chart',
  exists: '{dept} already has a disease called "{name}"',
  inUse: '{name} has {n} chart(s), drafts included, so it cannot be deleted. You can rename it.',
  wrongSystem: 'Choose a system of this department',
});

const SYSTEM_LIMITS = Object.freeze({ name: 80 });

const SYSTEM_ERRORS = Object.freeze({
  notFound: 'System not found',
  exists: '{dept} already has a system called "{name}"',
  reserved: '"{name}" is used for diseases without a system. Choose another name.',
  inUse: '{name} has {n} disease(s), so it cannot be deleted. Move them to another system first, or rename it.',
});

module.exports = { ALL_DISEASES, ALL_DISEASES_CHOICE, NO_DISEASE, GENERAL, SYSTEM_PREFIX, NO_SYSTEM, GENERAL_SYSTEM, NAME_SEPARATOR, DISEASE_LIMITS, DISEASE_ERRORS, SYSTEM_LIMITS, SYSTEM_ERRORS };
