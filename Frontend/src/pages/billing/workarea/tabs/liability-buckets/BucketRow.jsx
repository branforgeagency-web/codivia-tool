import { RankBox } from '../../../components/index.js';
import { BucketCell } from './BucketCell.jsx';
import { statusOf } from './bucketModel.js';

// One claim row: rank box + a cell per column. flagged = its bucket has an open follow-up
// (coloured row with the follow-up icon).
export function BucketRow({ row, rank, meta, onOpen, selected = false, flagged = false }) {
  const st = statusOf(meta, row.status);
  return (
    <div className={`bl-brow ${flagged ? 'open' : ''} ${selected ? 'selected' : ''}`}>
      <RankBox>{rank}</RankBox>
      {meta.bucketColumns.map((c) => (
        <span key={c.key} className={`bl-bcell ${c.type}`}>
          <BucketCell col={c} row={row} status={st} flagged={flagged} meta={meta} onOpen={onOpen} />
        </span>
      ))}
    </div>
  );
}
