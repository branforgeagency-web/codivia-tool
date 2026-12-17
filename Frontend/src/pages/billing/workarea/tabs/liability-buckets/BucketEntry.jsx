import { BucketHeader } from './BucketHeader.jsx';
import { BucketRow } from './BucketRow.jsx';
import { hasOpenFollowUp } from './bucketModel.js';

// One bucket inside its claim group: its own row (rank = place in the group), then its claim sequence.
export function BucketEntry({ bucket, rank, meta, onOpen }) {
  const [first, ...sequence] = bucket.rows || [];
  const open = () => onOpen(bucket._id);
  return (
    <>
      {first && <BucketRow row={first} rank={rank} meta={meta} onOpen={open} flagged={hasOpenFollowUp(meta, bucket)} />}
      {!!sequence.length && (
        <>
          <div className="bl-bgroup">{meta.text.claimSequence}</div>
          <BucketHeader columns={meta.bucketColumns} />
          {sequence.map((r, j) => (
            <BucketRow key={r._id || j} row={r} rank={String(j + 1)} meta={meta} onOpen={open} />
          ))}
        </>
      )}
    </>
  );
}
