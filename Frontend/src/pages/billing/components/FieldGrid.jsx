import { Money } from './Money.jsx';

// Grid of label-over-value fields from config: fields [{ key, label, type: 'money', wide, blank, zero }].
// A missing value shows `dash`; type money shows an amount (zero: true shows 0.00 instead of the dash).
export function FieldGrid({ fields, values = {}, columns = 2, dash = '' }) {
  return (
    <div className="bl-fgrid" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
      {fields.map((f) => {
        if (f.blank) return <div key={f.key} />;
        const v = values[f.key];
        const missing = v === null || v === undefined || v === '';
        if (missing && f.optional) return null;
        let shown = v;
        if (f.type === 'money' || typeof v === 'number') shown = missing ? (f.zero ? <Money value={0} /> : dash) : <Money value={v} />;
        else if (missing) shown = f.zero ? '0.00' : dash;
        return (
          <div key={f.key} className="bl-fgrid-item" style={f.wide ? { gridColumn: '1 / -1' } : undefined}>
            <span className="bl-field-label">{f.label}</span>
            <span>{shown}</span>
          </div>
        );
      })}
    </div>
  );
}
