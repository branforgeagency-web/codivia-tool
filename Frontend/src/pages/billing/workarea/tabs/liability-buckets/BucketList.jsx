import { BucketKindCard } from './BucketKindCard.jsx';
import { visibleBuckets } from './bucketModel.js';

// Every liability bucket of the account, one card per kind in config order (Prebilled, Insurance,
// Self-Pay). Rejected / replaced claims only with "Show Rejected/Replaced".
export function BucketList({ account, meta, onOpen, showRejected }) {
  const buckets = visibleBuckets(account, meta, showRejected);
  return (
    <div className="bl-buckets">
      {meta.bucketKinds.map((k) => {
        const mine = buckets.filter((b) => b.kind === k.key);
        return mine.length ? <BucketKindCard key={k.key} kind={k} buckets={mine} meta={meta} onOpen={onOpen} /> : null;
      })}
      {!buckets.length && <p className="bl-muted">{meta.text.none}</p>}
    </div>
  );
}
