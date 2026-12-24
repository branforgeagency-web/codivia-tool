// Small helpers the Liability Buckets screens share (lookups into the config sent by /billing/meta).

export const statusOf = (meta, key) => meta.bucketStatuses.find((s) => s.key === key) || { key, label: key, open: false };
export const kindOf = (meta, key) => meta.bucketKinds.find((k) => k.key === key) || { key, label: key, tone: 'slate' };
export const followUpStatusOf = (meta, key) =>
  meta.followUpStatuses.find((s) => s.key === key) || { key, label: key, icon: 'bi-dot', open: true };

// Rank box: the claim's place in filing order; self-pay shows "S".
export const rankOf = (bucket, index) => (bucket.kind === 'selfPay' ? 'S' : String(index + 1));

// "UB Claim – TOB 131 – 4/3/2023 - 4/3/2023"
export const claimGroupLabel = (bucket, shortDate) =>
  [bucket.claimType, bucket.tob && `TOB ${bucket.tob}`, bucket.fromDate && `${shortDate(bucket.fromDate)} - ${shortDate(bucket.toDate || bucket.fromDate)}`]
    .filter(Boolean)
    .join(' – ');

// Buckets with an open follow-up are the ones to work: coloured row + follow-up icon.
export const hasOpenFollowUp = (meta, bucket) => (bucket.followUps || []).some((f) => followUpStatusOf(meta, f.status).open);

// Rejected / replaced claims (status flagged hidden) show only with "Show Rejected/Replaced".
export const isHiddenBucket = (meta, bucket) => Boolean(statusOf(meta, bucket.rows?.[0]?.status).hidden);
export const visibleBuckets = (account, meta, showRejected) => (account.buckets || []).filter((b) => showRejected || !isHiddenBucket(meta, b));

// Buckets that have claim rows, in the order the list shows them (used for Previous / Next Sequence).
export const workedBuckets = (account, meta, showRejected) =>
  meta.bucketKinds.flatMap((k) => visibleBuckets(account, meta, showRejected).filter((b) => b.kind === k.key && b.rows?.length));

// Claim groups of one kind: buckets in a row with the same claim line ("UB Claim – TOB 131 – …")
// and the same state (old rejected / replaced claims vs the live one) share one header; the rank
// is the claim's place inside its group.
export const claimGroups = (buckets, meta, shortDate) => {
  const groups = [];
  buckets.forEach((b) => {
    const label = claimGroupLabel(b, shortDate);
    const hidden = isHiddenBucket(meta, b);
    const last = groups[groups.length - 1];
    if (last && last.label === label && last.hidden === hidden) last.buckets.push(b);
    else groups.push({ key: b._id, label, hidden, buckets: [b] });
  });
  return groups;
};

// Events newest first, grouped by day label: [{ label, events }].
export const groupByDay = (events, dayLabel) => {
  const days = [];
  [...events]
    .sort((a, b) => new Date(b.at) - new Date(a.at))
    .forEach((e) => {
      const label = dayLabel(e.at);
      if (days[days.length - 1]?.label !== label) days.push({ label, events: [] });
      days[days.length - 1].events.push(e);
    });
  return days;
};
