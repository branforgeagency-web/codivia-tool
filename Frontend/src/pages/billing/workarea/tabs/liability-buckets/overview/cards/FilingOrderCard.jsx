import { LinkText } from '../../../../../components/index.js';
import { CoverageEntry } from './CoverageEntry.jsx';
import { OverviewCard } from './OverviewCard.jsx';

// Account coverages in the order claims are filed.
export function FilingOrderCard({ card, account, meta }) {
  const t = meta.text;
  const list = [...(account.coverages || [])].sort((a, b) => a.rank - b.rank);
  return (
    <OverviewCard card={card} meta={meta} aside={<LinkText external>{t.viewCoverages}</LinkText>}>
      {!list.length && <div className="bl-muted">{t.none}</div>}
      {list.map((c) => (
        <CoverageEntry key={c._id || c.rank} coverage={c} fields={meta.coverageFields} text={t} />
      ))}
    </OverviewCard>
  );
}
