// Charts unlocked by a package bought on the home site. One grant per captured payment, made by our
// backend the next time the student opens their charts (services/purchaseGrant.service.js).

// A pack's state for the student: open, ended (expiry passed) or refunded. 'waiting' = open but the
// department has fewer charts of that level than the pack promised; new uploads fill it.
const GRANT_STATE = Object.freeze({ ACTIVE: 'active', WAITING: 'waiting', EXPIRED: 'expired', REFUNDED: 'refunded' });

const GRANT_STATES = Object.freeze({
  active: { label: 'Active', tone: 'ok' },
  waiting: { label: 'Active · more charts coming', tone: 'ok' },
  expired: { label: 'Access expired', tone: 'muted' },
  refunded: { label: 'Refunded', tone: 'warn' },
});

// Shown on a chart row (and returned by the API) when the only pack that covers it has ended.
// {date} = the expiry / refund date, {pack} = the package name.
const CHART_LOCKS = Object.freeze({
  expired: {
    label: 'Access expired',
    hint: 'Your {pack} access ended on {date}. Your saved work and scores are kept; buy a package in My Purchases to get this chart again.',
  },
  refunded: {
    label: 'Refunded',
    hint: 'The {pack} purchase was refunded on {date}, so this chart is closed. Your scores are kept.',
  },
});

module.exports = { GRANT_STATE, GRANT_STATES, CHART_LOCKS };
