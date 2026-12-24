// Workarea tab key → screen. The tab list, labels and order come from GET /billing/meta (tabs);
// a key that has no screen here (or ready: false) shows the "not built yet" note.
// Each tab lives in its own folder under tabs/.
import { LiabilityBuckets } from './liability-buckets/LiabilityBuckets.jsx';
import { TxInquiry } from './tx-inquiry/TxInquiry.jsx';
import { AccountHistory } from './history/AccountHistory.jsx';

export const TAB_SCREENS = {
  txInquiry: TxInquiry,
  liabilityBuckets: LiabilityBuckets,
  history: AccountHistory,
};
