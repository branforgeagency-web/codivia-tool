import { useState } from 'react';
import { NotBuilt, TabStrip } from '../../../components/index.js';
import { BucketNav } from './BucketNav.jsx';
import { BucketSummary } from './BucketSummary.jsx';
import { workedBuckets } from './bucketModel.js';
import { BUCKET_SCREENS } from './bucketScreens.js';

// One opened bucket: Back, Previous / Next Sequence, the bucket row, then its tabs.
export function BucketDetail({ account, meta, bucketId, showRejected, onBack, onOpen }) {
  const t = meta.text;
  const worked = workedBuckets(account, meta, showRejected);
  const at = worked.findIndex((b) => b._id === bucketId);
  const bucket = worked[at];
  const [tab, setTab] = useState(meta.bucketTabs[0]?.key);
  if (!bucket) return null;

  const tabInfo = meta.bucketTabs.find((x) => x.key === tab) || meta.bucketTabs[0];
  const Screen = tabInfo.ready && BUCKET_SCREENS[tabInfo.key];
  return (
    <div className="bl-bdetail">
      <BucketNav text={t} onBack={onBack} prev={worked[at - 1]} next={worked[at + 1]} onOpen={onOpen} />
      <BucketSummary bucket={bucket} meta={meta} />
      <div className="bl-btabs">
        <TabStrip items={meta.bucketTabs} value={tabInfo.key} onChange={setTab} variant="inner" label={t.aria.bucketTabs} />
        <button type="button" className="bl-btn small" disabled title={t.bucketActivities}>
          <i className="bi bi-list-check" aria-hidden /> {t.bucketActivities}
        </button>
      </div>
      {Screen ? <Screen key={bucket._id} account={account} bucket={bucket} meta={meta} onTab={setTab} /> : <NotBuilt title={tabInfo.label} text={t.notBuilt} />}
    </div>
  );
}
