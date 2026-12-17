import { VarianceCard } from './VarianceCard.jsx';

// Left column of Follow-up: Show All, Follow-up Activities and the variance cards.
// Resolved variances are listed only with Show All.
export function VarianceList({ list, selectedId, onSelect, showAll, onShowAll, meta }) {
  const t = meta.text;
  return (
    <div className="bl-fu-left">
      <div className="bl-fu-tools">
        <label className="bl-check inline">
          <input type="checkbox" checked={showAll} onChange={(e) => onShowAll(e.target.checked)} />
          {t.showAll}
        </label>
        <button type="button" className="bl-btn small" disabled title={t.followUpActivities}>
          <i className="bi bi-person-lines-fill" aria-hidden /> {t.followUpActivities}
        </button>
      </div>
      <div className="bl-fu-head">{t.variances}</div>
      {!list.length && <p className="bl-muted">{t.noVariances}</p>}
      {list.map((f) => (
        <VarianceCard key={f._id} followUp={f} selected={f._id === selectedId} onSelect={onSelect} meta={meta} />
      ))}
    </div>
  );
}
