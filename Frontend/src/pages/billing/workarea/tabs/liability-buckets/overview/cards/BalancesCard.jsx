import { AmountGroup, Money } from '../../../../../components/index.js';
import { OverviewCard } from './OverviewCard.jsx';

// Bucket balance in groups with subtotals; groups, lines and labels from meta.balanceGroups.
export function BalancesCard({ card, bucket, meta }) {
  const t = meta.text;
  const b = bucket.balances || {};
  const balance = bucket.rows?.[0]?.balance;
  return (
    <OverviewCard
      card={card}
      meta={meta}
      aside={
        <span className="bl-muted">
          {t.balance}: <Money value={balance} />
        </span>
      }
    >
      <div className="bl-bal">
        {meta.balanceGroups.map((g) => (
          <AmountGroup key={g.key} label={g.label} items={g.lines.map((l) => ({ key: l.key, label: l.label, value: b[l.key] }))} subtotal />
        ))}
      </div>
    </OverviewCard>
  );
}
