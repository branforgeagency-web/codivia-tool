import { useState } from 'react';
import { CheckOption } from '../../../components/index.js';
import { BucketDetail } from './BucketDetail.jsx';
import { BucketList } from './BucketList.jsx';
import { isHiddenBucket } from './bucketModel.js';

// Liability Buckets tab: the list of buckets; clicking a bucket's status opens its detail.
// "Show Rejected/Replaced" adds old claims (rejected by the payer / replaced by a corrected claim).
export function LiabilityBuckets({ account, meta }) {
  const [openId, setOpenId] = useState(null);
  const [showRejected, setShowRejected] = useState(Boolean(meta.bucketListOptions?.showRejected));
  const toggleRejected = (on) => {
    setShowRejected(on);
    const opened = (account.buckets || []).find((b) => b._id === openId);
    if (!on && opened && isHiddenBucket(meta, opened)) setOpenId(null); // its detail is no longer listed
  };
  return (
    <div className="bl-lb">
      <div className="bl-lb-tools">
        <CheckOption label={meta.text.showRejected} checked={showRejected} onChange={toggleRejected} />
      </div>
      {openId ? (
        <BucketDetail account={account} meta={meta} bucketId={openId} showRejected={showRejected} onBack={() => setOpenId(null)} onOpen={setOpenId} />
      ) : (
        <BucketList account={account} meta={meta} onOpen={setOpenId} showRejected={showRejected} />
      )}
    </div>
  );
}
