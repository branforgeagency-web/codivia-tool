import { CheckOption } from '../../../../components/index.js';

// "Show Activity Types": the quick buttons, then a box per activity type in config order.
export function ActivityTypeGrid({ draft, onChange, meta }) {
  const t = meta.acctHistory.text;
  const all = meta.acctHistoryTypes;
  const set = (types) => onChange({ ...draft, types });
  const toggle = (key, on) => set(on ? all.map((x) => x.key).filter((k) => k === key || draft.types.includes(k)) : draft.types.filter((k) => k !== key));
  return (
    <div className="bl-ah-types">
      <h4 className="bl-ah-heading">{t.showTypes}</h4>
      <div className="bl-ah-quick">
        <button type="button" className="bl-btn small" onClick={() => set(all.map((x) => x.key))}>{t.selectAll}</button>
        <button type="button" className="bl-btn small" onClick={() => set([])}>{t.deselectAll}</button>
        <button type="button" className="bl-btn small" onClick={() => set(all.filter((x) => x.kind === 'note').map((x) => x.key))}>{t.notesOnly}</button>
      </div>
      <div className="bl-ah-grid">
        {all.map((x) => (
          <CheckOption key={x.key} label={x.label} checked={draft.types.includes(x.key)} onChange={(on) => toggle(x.key, on)} />
        ))}
      </div>
    </div>
  );
}
