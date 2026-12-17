import { HistoryEvent } from './HistoryEvent.jsx';

// One day of history with its events (Recent History card and History tab).
export function HistoryDay({ day, openIds, onToggle, meta }) {
  return (
    <div className="bl-hist-day">
      <div className="bl-hist-date">{day.label}</div>
      {day.events.map((e) => (
        <HistoryEvent key={e._id} event={e} open={openIds.has(e._id)} onToggle={() => onToggle(e._id)} meta={meta} />
      ))}
    </div>
  );
}
