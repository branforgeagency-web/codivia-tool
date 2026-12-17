import { useState } from 'react';
import { LinkText, dayLabel } from '../../../../../components/index.js';
import { groupByDay } from '../../bucketModel.js';
import { HistoryDay } from './HistoryDay.jsx';
import { OverviewCard } from './OverviewCard.jsx';

// Recent notable events of the bucket (types marked recent), newest first, grouped by day. Expand All
// opens every one; View Full History goes to the History tab.
export function RecentHistoryCard({ card, bucket, meta, onTab }) {
  const t = meta.text;
  const events = (bucket.history || []).filter((e) => meta.historyTypes[e.type]?.recent);
  const [open, setOpen] = useState(() => new Set());
  const allOpen = events.length > 0 && open.size === events.length;
  const toggle = (id) =>
    setOpen((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  return (
    <OverviewCard card={card} meta={meta}>
      <div className="bl-hist-top">
        <span className="bl-muted">
          {t.recentHistoryNote} <LinkText external onClick={() => onTab('history')}>{t.viewFullHistory}</LinkText>
        </span>
        <button type="button" className="bl-btn small" disabled={!events.length} onClick={() => setOpen(allOpen ? new Set() : new Set(events.map((e) => e._id)))}>
          <i className={`bi ${allOpen ? 'bi-chevron-double-up' : 'bi-chevron-double-down'}`} aria-hidden /> {allOpen ? t.collapseAll : t.expandAll}
        </button>
      </div>
      {!events.length && <div className="bl-muted">{t.none}</div>}
      {groupByDay(events, dayLabel).map((d) => (
        <HistoryDay key={d.label} day={d} openIds={open} onToggle={toggle} meta={meta} />
      ))}
    </OverviewCard>
  );
}
