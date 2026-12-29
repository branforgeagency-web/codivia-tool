import { formatDate } from './PurchaseTable.jsx';
import './purchases.css';

// ---- Bought packs (not shown now: hidden from Choose Charts, 2026-12-29). (My Charts shows them in PackDetails.)
// packs = API `packs`: { id, name, mode, levelLabel, chartCount, available, inDept, state, label, tone, expiresAt, refundedAt, daysLeft }.
// mode 'picks' = a balance the student spends on any chart; 'range' = an older pack for one department. ----

const countText = (p) => {
  if (p.mode === 'picks') return p.inDept === p.available ? `${p.available} of ${p.chartCount} charts chosen` : `${p.inDept} here · ${p.available} of ${p.chartCount} chosen`;
  return p.available != null && p.available < p.chartCount ? `${p.available} of ${p.chartCount} charts ready` : `${p.chartCount} charts`;
};

const whenText = (p) => {
  if (p.state === 'refunded') return 'Refunded ' + formatDate(p.refundedAt);
  if (p.state === 'expired') return 'Ended ' + formatDate(p.expiresAt);
  if (!p.expiresAt) return 'No expiry';
  return `${p.daysLeft} day${p.daysLeft === 1 ? '' : 's'} left · until ${formatDate(p.expiresAt)}`;
};

export function PackStrip({ packs }) {
  if (!packs || !packs.length) return null;
  return (
    <ul className="pu-packs">
      {packs.map((p) => (
        <li key={p.id} className={'pu-pack ' + p.state}>
          <i className="bi bi-bag-check" aria-hidden="true" />
          <span className="pu-pack-name">
            {p.name || 'Package'}
            {p.levelLabel && <small> · {p.levelLabel}</small>}
          </span>
          <span className="pu-pack-meta">
            {countText(p)}
            {' · '}
            {whenText(p)}
          </span>
          <span className={'dc-badge ' + p.tone}>{p.label}</span>
        </li>
      ))}
    </ul>
  );
}
