// UNUSED since 2026-12-17: the list now renders BucketKindCard → BucketGroup → BucketEntry (kept, not deleted).
import { SectionCard, shortDate } from '../../../components/index.js';
import { BucketHeader } from './BucketHeader.jsx';
import { BucketRow } from './BucketRow.jsx';
import { claimGroupLabel, kindOf, rankOf } from './bucketModel.js';

// One liability bucket in the list: its claim group line, its own row, then its claim sequence.
export function BucketCard({ bucket, index, meta, onOpen }) {
  const t = meta.text;
  const kind = kindOf(meta, bucket.kind);
  const [first, ...sequence] = bucket.rows || [];
  const group = claimGroupLabel(bucket, shortDate);
  const open = () => onOpen(bucket._id);
  return (
    <SectionCard tone={kind.tone} icon={kind.icon} title={kind.label} className="bl-bucket">
      {group && <div className="bl-bgroup">{group}</div>}
      <BucketHeader columns={meta.bucketColumns} />
      {first && <BucketRow row={first} rank={rankOf(bucket, index)} meta={meta} onOpen={open} />}
      {!!sequence.length && (
        <>
          <div className="bl-bgroup">{t.claimSequence}</div>
          <BucketHeader columns={meta.bucketColumns} />
          {sequence.map((r, j) => (
            <BucketRow key={r._id} row={r} rank={String(j + 1)} meta={meta} onOpen={open} />
          ))}
        </>
      )}
    </SectionCard>
  );
}
