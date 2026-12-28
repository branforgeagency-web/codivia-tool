const { ALLOCATION_LEVELS } = require('./allocations');

// Chart packages ("50 Charts Pack" …): sold on the public home page (separate project, same DB) and on
// the student's Buy Charts page. A pack is only a number of charts: the buyer picks them in this app,
// from any department and any difficulty (config/chartPicks.js). Admin creates packs on /admin/packages.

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
});

// Level name of packs sold for one difficulty (before 2026-12-28); purchases still show it.
const levelLabel = (key) => (ALLOCATION_LEVELS.find((l) => l.key === key) || ALLOCATION_LEVELS[0]).label;

// Badge suggestions in the form (free text is allowed too).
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
  levelLabel,
};
