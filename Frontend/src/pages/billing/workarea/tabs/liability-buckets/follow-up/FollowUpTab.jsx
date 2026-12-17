import { useState } from 'react';
import { CardStack, StickySplit } from '../../../../components/index.js';
import { followUpStatusOf } from '../bucketModel.js';
import { FOLLOWUP_CARDS } from './cards/index.js';
import { VarianceList } from './VarianceList.jsx';

// Bucket Follow-up tab: the variance list stays on the left (sticky) while the selected
// variance's cards scroll on the right (which cards and their order come from meta.followUp).
export function FollowUpTab({ account, bucket, meta }) {
  const [showAll, setShowAll] = useState(false);
  const [pickedId, setPickedId] = useState(null);
  const all = bucket.followUps || [];
  const list = showAll ? all : all.filter((f) => followUpStatusOf(meta, f.status).open);
  const selected = list.find((f) => f._id === pickedId) || list[0] || null;

  return (
    <StickySplit
      label={meta.text.aria.variances}
      left={<VarianceList list={list} selectedId={selected?._id} onSelect={setPickedId} showAll={showAll} onShowAll={setShowAll} meta={meta} />}
    >
      {selected && <CardStack cards={meta.followUp} registry={FOLLOWUP_CARDS} followUp={selected} account={account} bucket={bucket} meta={meta} />}
    </StickySplit>
  );
}
