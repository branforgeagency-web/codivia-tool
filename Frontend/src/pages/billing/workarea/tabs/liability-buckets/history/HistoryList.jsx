import { SectionCard, longDay, useIdSet } from '../../../../components/index.js';
import { groupByDay } from '../bucketModel.js';
import { HistoryDay } from '../overview/cards/HistoryDay.jsx';

// Bucket History card: the events by day; each opens to its detail, amount, and the bucket's
// balance and status right after it.
export function HistoryList({ events, meta }) {
  const t = meta.text;
  const card = meta.bucketHistory.events;
  const open = useIdSet();
  const allOpen = events.length > 0 && events.every((e) => open.ids.has(e._id));
  return (
    <SectionCard
      tone={card.tone}
      icon={card.icon}
      title={card.label}
      aside={
        events.length > 0 && (
          <button type="button" className="bl-btn small" onClick={() => (allOpen ? open.clear() : open.setAll(events.map((e) => e._id)))}>
            <i className={`bi ${allOpen ? 'bi-chevron-double-up' : 'bi-chevron-double-down'}`} aria-hidden /> {allOpen ? t.collapseAll : t.expandAll}
          </button>
        )
      }
    >
      {!events.length && <p className="bl-muted">{t.noHistory}</p>}
      {groupByDay(events, longDay).map((d) => (
        <HistoryDay key={d.label} day={d} openIds={open.ids} onToggle={open.toggle} meta={meta} />
      ))}
    </SectionCard>
  );
}
