import { badRange } from '../accountHistoryModel.js';

// "Show entry dates from … to …" (empty = no limit on that side).
export function EntryDateRange({ draft, onChange, text }) {
  const bad = badRange(draft);
  return (
    <div className="bl-ah-dates">
      <label>
        {text.datesFrom}
        <input type="date" className="bl-input" value={draft.from} max={draft.to || undefined} onChange={(e) => onChange({ ...draft, from: e.target.value })} />
      </label>
      <label>
        {text.datesTo}
        <input type="date" className="bl-input" value={draft.to} min={draft.from || undefined} onChange={(e) => onChange({ ...draft, to: e.target.value })} />
      </label>
      {bad && (
        <span className="bl-error small" role="alert">
          {text.badRange}
        </span>
      )}
    </div>
  );
}
