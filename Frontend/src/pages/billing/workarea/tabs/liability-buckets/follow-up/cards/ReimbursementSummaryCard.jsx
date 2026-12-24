import { AmountGroup, Expander } from '../../../../../components/index.js';
import { OverviewCard } from '../../overview/cards/OverviewCard.jsx';
import { PaymentRow } from './PaymentRow.jsx';

// Expected vs payer amounts for the variance (groups from meta.summaryGroups) and the payments behind it.
export function ReimbursementSummaryCard({ card, followUp: f, meta }) {
  const t = meta.text;
  const s = f.summary || {};
  const payments = f.payments || [];
  return (
    <OverviewCard card={card} meta={meta}>
      <div className="bl-rs">
        {meta.summaryGroups.map((g) => (
          <AmountGroup key={g.key} label={g.label} layout="cells" dash={t.dash} items={g.cells.map((c) => ({ key: c.key, label: c.label, value: s[c.key] }))} />
        ))}
      </div>
      <Expander title={t.paymentsContributing}>
        {!payments.length && <span className="bl-muted">{t.noPayments}</span>}
        {payments.map((p, i) => (
          <PaymentRow key={p._id || i} payment={p} />
        ))}
      </Expander>
    </OverviewCard>
  );
}
