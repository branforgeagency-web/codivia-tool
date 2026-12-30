// Figures of the biller's dashboard, worked out from the hospital accounts in My Claims.
const { BUCKET_STATUSES, BUCKET_KINDS, FOLLOWUP_STATUSES, VARIANCE_KINDS, BILLING_DASHBOARD } = require('../config/billing');
const { round2, varianceOf, varianceKind, daysLeft } = require('./billingMath');

const STATUS = new Map(BUCKET_STATUSES.map((s) => [s.key, s]));
const OPEN_FOLLOWUPS = new Set(FOLLOWUP_STATUSES.filter((s) => s.open).map((s) => s.key));

const num = (v) => Number(v) || 0;
const sum = (rows, of) => round2(rows.reduce((n, r) => n + num(of(r)), 0));

// Live insurance claims: rejected / replaced ones (hidden statuses) are old claims.
const claimsOf = (accounts) =>
  accounts.flatMap((a) =>
    (a.buckets || [])
      .filter((b) => b.kind === 'insurance' && b.rows?.length && !STATUS.get(b.rows[0].status)?.hidden)
      .map((b) => ({ account: a, bucket: b, status: b.rows[0].status, payer: b.rows[0].payer || '', balance: num(b.rows[0].balance) }))
  );

const followUpsOf = (claims, now) =>
  claims.flatMap(({ account, bucket, payer }) =>
    (bucket.followUps || [])
      .filter((f) => OPEN_FOLLOWUPS.has(f.status))
      .map((f) => {
        const amount = varianceOf(f.summary) ?? num(f.amount);
        return {
          id: String(f._id),
          accountId: String(account._id),
          accountNo: account.accountNo,
          patient: account.patient?.name || '',
          payer,
          kind: f.kind || varianceKind(amount, VARIANCE_KINDS),
          amount,
          appealDays: daysLeft(f.appealDeadline, now),
        };
      })
  );

const groupClaims = (claims, key) => {
  const groups = new Map();
  claims.forEach((c) => {
    const g = groups.get(c[key]) || { count: 0, balance: 0 };
    groups.set(c[key], { count: g.count + 1, balance: round2(g.balance + c.balance) });
  });
  return groups;
};

// Nearest appeal deadline first; follow-ups without one last.
const NO_DEADLINE = Number.MAX_SAFE_INTEGER;
const byDeadline = (a, b) => (a.appealDays ?? NO_DEADLINE) - (b.appealDays ?? NO_DEADLINE) || Math.abs(b.amount) - Math.abs(a.amount);

const dashboardOf = (accounts, now = new Date()) => {
  const claims = claimsOf(accounts);
  const followUps = followUpsOf(claims, now);
  const byStatus = groupClaims(claims, 'status');
  const balances = BUCKET_KINDS.map(({ key, label, icon, tone }) => ({ key, label, icon, tone, balance: sum(accounts, (a) => a.balances?.[key]) }));
  return {
    totals: {
      accounts: accounts.length,
      claims: claims.length,
      openClaims: claims.filter((c) => STATUS.get(c.status)?.open).length,
      balance: sum(balances, (b) => b.balance),
      openFollowUps: followUps.length,
      underpaid: sum(followUps.filter((f) => f.amount > 0), (f) => f.amount),
    },
    balances,
    statuses: BUCKET_STATUSES.filter((s) => byStatus.has(s.key)).map(({ key, label }) => ({ key, label, ...byStatus.get(key) })),
    payers: [...groupClaims(claims, 'payer')].map(([payer, g]) => ({ payer, ...g })).sort((a, b) => b.balance - a.balance),
    attention: [...followUps].sort(byDeadline).slice(0, BILLING_DASHBOARD.attentionRows),
  };
};

module.exports = { dashboardOf };
