import { AmountGroup, BigAmount } from '../../../../../components/index.js';
import { OverviewCard } from '../../overview/cards/OverviewCard.jsx';

// Bucket Reimbursement Summary: the contract's expected allowed, then Expected / Payer / Posted
// figures (groups from meta.reimbursementGroups, values worked out by the server as
// bucket.reimbursement) and where the contractual write-off was posted from.
export function ReimbursementOverviewCard({ card, bucket, meta }) {
  const t = meta.text;
  const r = bucket.reimbursement || {};
  const note = meta.writeOffSources[r.writeOffFrom];
  return (
    <OverviewCard card={card} meta={meta}>
      <div className="bl-ro">
        <BigAmount label={t.expectedAllowedBig} value={r.expected?.allowed} />
        <div className="bl-rs">
          {meta.reimbursementGroups.map((g) => (
            <AmountGroup key={g.key} label={g.label} layout="cells" dash={t.dash} items={g.cells.map((c) => ({ key: c.key, label: c.label, value: r[g.key]?.[c.key] }))} />
          ))}
        </div>
      </div>
      {note && <div className="bl-ro-note">{note}</div>}
    </OverviewCard>
  );
}
