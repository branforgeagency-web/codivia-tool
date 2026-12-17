import { shortDate } from '../../../components/index.js';
import { BucketHeader } from './BucketHeader.jsx';
import { BucketRow } from './BucketRow.jsx';
import { claimGroupLabel, hasOpenFollowUp, kindOf } from './bucketModel.js';

// The opened bucket's own row, highlighted, under its kind + claim group line.
export function BucketSummary({ bucket, meta }) {
  const kind = kindOf(meta, bucket.kind);
  return (
    <div className={`bl-bsummary tone-${kind.tone}`}>
      <div className="bl-bgroup">{[kind.label, claimGroupLabel(bucket, shortDate)].filter(Boolean).join(' – ')}</div>
      <BucketHeader columns={meta.bucketColumns} />
      <BucketRow row={bucket.rows[0]} rank="1" meta={meta} selected flagged={hasOpenFollowUp(meta, bucket)} />
    </div>
  );
}
