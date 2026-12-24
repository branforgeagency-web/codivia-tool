// Account History of one hospital account: the entries kept on the account (notes, activities,
// workqueue and system actions) plus the ones worked out from it — posted payments / adjustments
// (Pmt and Adjs) and every bucket event (Bucket Activities, Follow-up Activities, Bucket Sys Acts).
// Newest first; each entry carries its type, level label and whether a system user made it.
const B = require('../config/billing');
const { historyOf } = require('./billingHistory');

const TYPES = Object.fromEntries(B.ACCT_HISTORY_TYPES.map((t) => [t.key, t]));
const bySource = (source) => B.ACCT_HISTORY_TYPES.find((t) => t.source === source)?.key;
const statusLabel = (key) => B.ACCT_NOTE_STATUSES.find((s) => s.key === key)?.label || '';
const kindLabel = (key) => B.BUCKET_KINDS.find((k) => k.key === key)?.label || key || '';

const isSystemUser = (user = '') => B.ACCT_HISTORY_SYSTEM_USERS.some((p) => user === p || user.startsWith(`${p},`));

const entry = (type, e) => {
  const T = TYPES[type];
  const note = T.kind === 'note';
  return {
    _id: String(e._id),
    type,
    kind: T.kind,
    at: e.at || null,
    noteType: e.noteType || '',
    summary: e.summary || '',
    detail: e.detail || '',
    user: e.user || '',
    level: B.ACCT_HISTORY_LEVELS[e.level || T.level] || '',
    priority: note && !!e.priority,
    status: note ? e.status || 'active' : '',
    statusLabel: note ? statusLabel(e.status || 'active') : '',
    expiresAt: note ? e.expiresAt || null : null,
    system: isSystemUser(e.user),
    amount: e.amount ?? null,
    bucket: e.bucket || '',
  };
};

// Payments, refunds and adjustments as posted (charges are not history entries).
const txEntries = (account) => {
  const type = bySource('transactions');
  if (!type) return [];
  return (account.transactions || [])
    .filter((t) => t.type !== 'charge')
    .map((t) => {
      const how = t.system ? 'system' : t.detail?.origin === 'era' ? 'era' : 'manual';
      const label = B.HISTORY_TYPES[t.reversalOf != null ? 'reversal' : t.type]?.label || t.type;
      return entry(type, {
        _id: `tx-${t._id}`,
        at: t.postDate || t.depDate || t.svcDate,
        noteType: label,
        summary: [t.procCode, t.procDesc].filter(Boolean).join(' - '),
        detail: t.detail?.comment || '',
        user: B.ACCT_HISTORY.txUsers[how] || '',
        amount: t.amount,
        bucket: kindLabel(t.bucketKind),
      });
    });
};

// Every bucket event: user notes / activities, follow-up notes, and the rest as system actions.
const bucketEntries = (account) =>
  (account.buckets || []).flatMap((b) =>
    historyOf(b).map((e) => {
      const category = B.HISTORY_TYPES[e.type]?.category;
      const source = e.type === 'followUpNote' ? 'bucketFollowUp' : category === 'user' ? 'bucketUser' : 'bucketSystem';
      const type = bySource(source);
      return type
        ? entry(type, { _id: `bh-${e._id}`, at: e.at, noteType: e.event, summary: e.detail || e.event, user: e.user, amount: e.amount, bucket: kindLabel(b.kind) })
        : null;
    }).filter(Boolean)
  );

const time = (v) => (v ? new Date(v).getTime() : -Infinity);

const accountHistoryOf = (account) =>
  [
    ...(account.history || []).filter((e) => TYPES[e.type]).map((e) => entry(e.type, e)),
    ...txEntries(account),
    ...bucketEntries(account),
  ].sort((a, b) => time(b.at) - time(a.at));

module.exports = { accountHistoryOf, isSystemUser };
