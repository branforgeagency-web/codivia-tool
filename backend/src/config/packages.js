const { ALL_LEVELS, ALLOCATION_LEVELS, ALLOCATION_LEVEL_KEYS } = require('./allocations');

// Chart packages ("50 Charts Pack" …): sold on the public home page (separate project, same DB / API).
// Admin creates them on /admin/packages; the home page reads active ones from GET /packages.
// Catalog only for now: buying a package does not unlock charts in this app yet.

const PACKAGE_STATUS = Object.freeze({ ACTIVE: 'active', DISABLED: 'disabled' });
const PACKAGE_STATUSES = Object.freeze(Object.values(PACKAGE_STATUS));

// Filter tabs on the admin list, in display order. 'all' = every package not deleted.
const PACKAGE_FILTERS = Object.freeze([
  { key: 'all', label: 'All packages' },
  { key: PACKAGE_STATUS.ACTIVE, label: 'Active' },
  { key: PACKAGE_STATUS.DISABLED, label: 'Disabled' },
]);
const PACKAGE_FILTER_KEYS = Object.freeze(PACKAGE_FILTERS.map((f) => f.key));

// Sort choices on the admin list (key = field, label = dropdown text).
const PACKAGE_SORTS = Object.freeze([
  { key: 'price', label: 'Price' },
  { key: 'chartCount', label: 'Chart count' },
  { key: 'name', label: 'Name' },
  { key: 'createdAt', label: 'Date created' },
]);
const PACKAGE_SORT_FIELDS = Object.freeze(PACKAGE_SORTS.map((s) => s.key));

const PACKAGE_LIMITS = Object.freeze({
  name: 80,
  badge: 30,
  description: 400,
  highlightNote: 60,
  feature: 160,
  features: 12,
  ctaLabel: 40,
  footnote: 80,
  chartCount: 100000,
  price: 10000000, // rupees
  accessDays: 3650,
  search: 100,
  defaultLimit: 8,
  maxLimit: 100,
  publicMax: 100,
});

const PACKAGE_CURRENCY = Object.freeze({ code: 'INR', symbol: '₹', locale: 'en-IN' });

// Pre-filled in the admin "New package" form; the admin can change every one.
const PACKAGE_DEFAULTS = Object.freeze({
  highlightNote: 'Instant practice access',
  ctaLabel: 'Buy pack & unlock software',
  footnote: 'Instant Access Credentials Provided',
  accessDays: 30,
  level: ALL_LEVELS,
});

// Badge suggestions in the form (free text is allowed too).
// Difficulty of the charts in a pack = the allocation levels, so a purchase maps straight to an allocation.
const PACKAGE_LEVELS = ALLOCATION_LEVELS;
const PACKAGE_LEVEL_KEYS = ALLOCATION_LEVEL_KEYS;
const levelLabel = (key) => (PACKAGE_LEVELS.find((l) => l.key === key) || PACKAGE_LEVELS[0]).label;

const PACKAGE_BADGES = Object.freeze(['Starter', 'Foundation', 'Most popular', 'Advanced', 'Pro volume', 'Mastery pack']);

module.exports = {
  PACKAGE_STATUS,
  PACKAGE_STATUSES,
  PACKAGE_FILTERS,
  PACKAGE_FILTER_KEYS,
  PACKAGE_SORTS,
  PACKAGE_SORT_FIELDS,
  PACKAGE_LIMITS,
  PACKAGE_CURRENCY,
  PACKAGE_DEFAULTS,
  PACKAGE_BADGES,
  PACKAGE_LEVELS,
  PACKAGE_LEVEL_KEYS,
  levelLabel,
};
