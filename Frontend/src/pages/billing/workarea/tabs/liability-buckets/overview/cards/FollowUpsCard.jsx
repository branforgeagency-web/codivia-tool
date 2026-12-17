import { followUpStatusOf } from '../../bucketModel.js';
import { FollowUpLine } from './FollowUpLine.jsx';
import { OverviewCard } from './OverviewCard.jsx';

// Open follow-ups (variances) of the bucket; resolved ones are left out.
export function FollowUpsCard({ card, bucket, meta }) {
  const t = meta.text;
  const list = (bucket.followUps || []).filter((f) => followUpStatusOf(meta, f.status).open);
  return (
    <OverviewCard card={card} meta={meta}>
      <div className="bl-subhead first">{t.openVariances}</div>
      {!list.length && <div className="bl-muted">{t.none}</div>}
      {list.map((f) => (
        <FollowUpLine key={f._id} followUp={f} meta={meta} />
      ))}
    </OverviewCard>
  );
}
