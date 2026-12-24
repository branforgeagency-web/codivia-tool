import { Money } from './Money.jsx';

// A shaded group heading with amounts under it.
// layout 'lines' = label: amount per line + subtotal (Bucket Balances);
// layout 'cells' = label over amount, side by side (Reimbursement Summary). dash = text for a missing amount.
export function AmountGroup({ label, items, layout = 'lines', subtotal = false, dash = '' }) {
  const amount = (v) => (v === null || v === undefined ? <span className="bl-muted">{dash}</span> : <Money value={v} />);
  const total = items.reduce((s, it) => s + (Number(it.value) || 0), 0);
  return (
    <div className={`bl-ag ${layout}`} style={layout === 'cells' ? { flex: items.length } : undefined}>
      <div className="bl-ag-head">{label}</div>
      <div className="bl-ag-items">
        {items.map((it) => (
          <div key={it.key} className="bl-ag-item">
            <span className={layout === 'cells' ? 'bl-muted' : ''}>{it.label}</span>
            {amount(it.value)}
          </div>
        ))}
        {subtotal && (
          <div className="bl-ag-item total">
            <span />
            <Money value={total} strong />
          </div>
        )}
      </div>
    </div>
  );
}
