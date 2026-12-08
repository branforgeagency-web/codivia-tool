import { formatDate } from './PurchaseTable.jsx';
import './purchases.css';

// ---- Bought packs for one department (chart list header + My Charts card).
// packs = API `packs`: { id, name, levelLabel, chartCount, available, state, label, tone, expiresAt, refundedAt, daysLeft }. ----

const whenText = (p) => {
  if (p.state === 'refunded') return 'Refunded ' + formatDate(p.refundedAt);
  if (p.state === 'expired') return 'Ended ' + formatDate(p.expiresAt);
  if (!p.expiresAt) return 'No expiry';
  return `${p.daysLeft} day${p.daysLeft === 1 ? '' : 's'} left · until ${formatDate(p.expiresAt)}`;
};

export function PackStrip({ packs, compact = false }) {
  if (!packs || !packs.length) return null;
  return (
    <ul className={'pu-packs' + (compact ? ' compact' : '')}>
      {packs.map((p) => (
        <li key={p.id} className={'pu-pack ' + p.state}>
          <i className="bi bi-bag-check" aria-hidden="true" />
          <span className="pu-pack-name">
            {p.name || 'Package'}
            {p.levelLabel && <small> · {p.levelLabel}</small>}
          </span>
          <span className="pu-pack-meta">
            {p.available != null && p.available < p.chartCount ? `${p.available} of ${p.chartCount} charts ready` : `${p.chartCount} charts`}
            {' · '}
            {whenText(p)}
          </span>
          <span className={'dc-badge ' + p.tone}>{p.label}</span>
        </li>
      ))}
    </ul>
  );
}
