import { useState } from 'react';
import { HistoryFilters } from './HistoryFilters.jsx';
import { HistoryList } from './HistoryList.jsx';
import { filterHistory, startFilter, usersOf } from './historyModel.js';

// History tab of a bucket: the filters, then every event they leave, newest first.
export function HistoryTab({ bucket, meta }) {
  const events = bucket.history || [];
  const [filter, setFilter] = useState(() => startFilter(meta));
  return (
    <div className="bl-history">
      <HistoryFilters filter={filter} onChange={setFilter} users={usersOf(events)} meta={meta} />
      <HistoryList events={filterHistory(events, filter, meta)} meta={meta} />
    </div>
  );
}
