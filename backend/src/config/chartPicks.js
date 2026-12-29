// Choosing charts with a bought pack. A pack is a balance ("50 charts"): the student picks any charts,
// from any department and any difficulty, on the Choose Charts page (services/chartPick.service.js).

// How a purchase unlocks charts (PurchaseGrant.mode):
//   picks = a balance the student spends; range = packs sold before 2026-12-28 (a fixed set of one department).
const GRANT_MODE = Object.freeze({ PICKS: 'picks', RANGE: 'range' });

// Every student account starts with this many free charts, once (user, 2026-12-29). They are a balance like a
// bought pack and never expire. A new count applies to accounts that have not received theirs yet; 0 = off.
const FREE_CHARTS = Object.freeze({ count: 5, name: 'Free charts' });

// false (user, 2026-12-28): a chart that was added stays; the page asks before adding. true = it can be
// taken back until it is opened (then also change lockNote and confirmNote below).
const PICKS_REMOVABLE = false;

const PICK_LIMITS = Object.freeze({ perRequest: 100, defaultLimit: 20, maxLimit: 100, search: 40 });

// A chart as the student sees it on the Choose Charts page.
const PICK_STATE = Object.freeze({ AVAILABLE: 'available', MINE: 'mine', EXPIRED: 'expired' });
const PICK_STATES = Object.freeze([
  { key: PICK_STATE.AVAILABLE, label: 'Available', tone: 'ok' },
  { key: PICK_STATE.MINE, label: 'Already yours', tone: 'brand' },
  { key: PICK_STATE.EXPIRED, label: 'Access ended', tone: 'warn' },
]);
const PICK_FILTERS = Object.freeze([{ key: 'all', label: 'All charts' }, ...PICK_STATES.map(({ key, label }) => ({ key, label }))]);

const PICK_TEXT = Object.freeze({
  title: 'Choose Charts',
  subtitle: 'Use your chart balance on any department, system, disease and difficulty.',
  lockNote: 'Choose carefully: a chart you add cannot be removed or changed for another one.',
  expiredNote: 'You had this chart before. Adding it again uses 1 chart; your saved work and scores are kept.',
  noneTitle: 'No chart balance yet',
  usedTitle: 'No charts left to choose',
  none: 'You have no chart balance yet. Buy a package first, then choose your charts here.',
  used: 'You have used your whole chart balance. Your charts are in My Charts. To add more, buy a package.',
  confirmNote: 'Once added, a chart cannot be removed or changed for another one.',
  added: '{n} chart(s) added to My Charts.',
  removed: 'Chart removed. It is back in your balance.',
});

const PICK_ERRORS = Object.freeze({
  noBalance: 'You have no charts left in your balance.',
  notEnough: 'You chose {n} charts but have {left} left in your balance.',
  allMine: 'These charts are already in My Charts.',
  noneLeft: 'There are no more charts to add for this selection.',
  notFound: 'Some of these charts are no longer available. Refresh and try again.',
  changed: 'Your balance changed in another window. Refresh and try again.',
  final: 'A chart you added cannot be removed.',
  opened: 'This chart was already opened (or was not added from your balance), so it cannot be removed.',
});

module.exports = { GRANT_MODE, FREE_CHARTS, PICKS_REMOVABLE, PICK_LIMITS, PICK_STATE, PICK_STATES, PICK_FILTERS, PICK_FILTER_KEYS: PICK_FILTERS.map((f) => f.key), PICK_TEXT, PICK_ERRORS };
