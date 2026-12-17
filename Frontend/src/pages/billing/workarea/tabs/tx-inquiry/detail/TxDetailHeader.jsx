import { Money, date } from '../../../../components/index.js';

// Coloured band at the top of the detail window: procedure code–name, deposit / post dates
// (service date for adjustments), how it was posted and the amount.
export function TxDetailHeader({ tx, meta }) {
  const t = meta.text;
  const d = tx.detail || {};
  const dates = tx.type === 'adjustment' ? [[t.svcDt, tx.svcDate], [t.postDt, tx.postDate]] : [[t.depDt, tx.depDate], [t.postDt, tx.postDate]];
  return (
    <div className={`bl-txd-head tone-${d.tone || 'slate'}`}>
      <div className="bl-txd-title">
        <b>{[tx.procCode, tx.procDesc].filter(Boolean).join('–').toUpperCase()}</b>
        <span className="bl-txd-dates">
          {dates
            .filter(([, v]) => v)
            .map(([label, v]) => (
              <span key={label}>
                {label}: {date(v)}
              </span>
            ))}
        </span>
        {d.subtitle && <span className="bl-txd-sub">{d.subtitle}</span>}
      </div>
      <Money value={tx.amount} strong className="bl-txd-amt" />
    </div>
  );
}
