// When a home-site purchase stops giving access. The home app saves `accessExpiresAt`
// (= paid date + the package's access days). If it is missing we work it out the same way, so an
// unfilled date never means lifetime access; no date and no access days = never expires.
const DAY = 24 * 60 * 60 * 1000;

const expiryOf = (p) => {
  if (p.accessExpiresAt) return new Date(p.accessExpiresAt);
  const days = Number(p.packageSnapshot && p.packageSnapshot.accessDays);
  const from = p.paidAt || p.createdAt;
  return days > 0 && from ? new Date(new Date(from).getTime() + days * DAY) : null;
};

// The same rule inside a Mongo query ($expr), for filters on home_payments.
const EXPIRY_EXPR = {
  $ifNull: [
    '$accessExpiresAt',
    {
      $cond: [
        { $gt: [{ $ifNull: ['$packageSnapshot.accessDays', 0] }, 0] },
        { $dateAdd: { startDate: { $ifNull: ['$paidAt', '$createdAt'] }, unit: 'day', amount: '$packageSnapshot.accessDays' } },
        null,
      ],
    },
  ],
};

const daysLeft = (expiresAt, now) => (expiresAt ? Math.max(0, Math.ceil((new Date(expiresAt) - now) / DAY)) : null);

module.exports = { expiryOf, EXPIRY_EXPR, daysLeft, DAY };
