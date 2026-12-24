import { BucketEntry } from './BucketEntry.jsx';
import { BucketHeader } from './BucketHeader.jsx';

// One claim group in a bucket kind: claim line, column header, then each bucket ranked in order.
export function BucketGroup({ group, kind, meta, onOpen }) {
  return (
    <div className={`bl-bclaim ${group.hidden ? 'old' : ''}`}>
      {group.label && <div className="bl-bgroup">{group.label}</div>}
      <BucketHeader columns={meta.bucketColumns} />
      {group.buckets.map((b, i) => (
        <BucketEntry key={b._id} bucket={b} rank={kind.key === 'selfPay' ? 'S' : String(i + 1)} meta={meta} onOpen={onOpen} />
      ))}
    </div>
  );
}
