import { EventTypeGroup } from './EventTypeGroup.jsx';
import { startFilter } from './historyModel.js';

// Advanced filters: text, user, and each event type by category. Reset goes back to the start state.
export function AdvancedFilters({ filter, onChange, users, meta }) {
  const t = meta.text;
  return (
    <div className="bl-hf-adv">
      <div className="bl-hf-line">
        <input type="search" className="bl-input" value={filter.text} placeholder={t.historySearch} aria-label={t.historySearch} onChange={(e) => onChange({ ...filter, text: e.target.value })} />
        <select className="bl-input" value={filter.user} aria-label={t.allUsers} onChange={(e) => onChange({ ...filter, user: e.target.value })}>
          <option value="">{t.allUsers}</option>
          {users.map((u) => (
            <option key={u} value={u}>
              {u}
            </option>
          ))}
        </select>
        <button type="button" className="bl-btn small" onClick={() => onChange(startFilter(meta))}>
          {t.resetFilters}
        </button>
      </div>
      <div className="bl-hf-groups">
        {meta.historyCategories.map((c) => (
          <EventTypeGroup key={c.key} category={c} filter={filter} onChange={onChange} meta={meta} />
        ))}
      </div>
    </div>
  );
}
