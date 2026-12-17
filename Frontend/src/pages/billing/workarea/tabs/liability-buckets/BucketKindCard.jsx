import { SectionCard, shortDate } from '../../../components/index.js';
import { BucketGroup } from './BucketGroup.jsx';
import { claimGroups } from './bucketModel.js';

// One card per bucket kind (Prebilled, Insurance, Self-Pay) holding its claim groups.
export function BucketKindCard({ kind, buckets, meta, onOpen }) {
  return (
    <SectionCard tone={kind.tone} icon={kind.icon} title={kind.label} className="bl-bucket">
      {claimGroups(buckets, meta, shortDate).map((g) => (
        <BucketGroup key={g.key} group={g} kind={kind} meta={meta} onOpen={onOpen} />
      ))}
    </SectionCard>
  );
}
