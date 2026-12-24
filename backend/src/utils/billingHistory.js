// History of one bucket, newest first. The event type (HISTORY_TYPES) gives each row its name,
// icon and filter category; an event can keep its own name ("Underpayment - Created").
const B = require('../config/billing');

const statusLabel = (key) => B.BUCKET_STATUSES.find((s) => s.key === key)?.label || key || '';

const historyOf = (bucket) =>
  (bucket.history || [])
    .map((e) => {
      const type = B.HISTORY_TYPES[e.type] ? e.type : B.HISTORY_DEFAULT_TYPE;
      const T = B.HISTORY_TYPES[type];
      return { ...e, type, event: e.event || T.label, icon: e.icon || T.icon, statusAfter: statusLabel(e.statusAfter) };
    })
    .sort((a, b) => new Date(b.at) - new Date(a.at));

module.exports = { historyOf };
