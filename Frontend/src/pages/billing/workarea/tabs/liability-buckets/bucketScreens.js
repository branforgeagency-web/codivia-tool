// Bucket tab key (meta.bucketTabs) → screen. Each tab is its own folder here. Tabs without a
// screen (or ready: false) show the "not built yet" note.
import { FollowUpTab } from './follow-up/FollowUpTab.jsx';
import { HistoryTab } from './history/HistoryTab.jsx';
import { BucketOverview } from './overview/BucketOverview.jsx';
import { ReimbursementTab } from './reimbursement/ReimbursementTab.jsx';
import { BucketTransactions } from './transactions/BucketTransactions.jsx';

export const BUCKET_SCREENS = {
  overview: BucketOverview,
  followUp: FollowUpTab,
  reimbursement: ReimbursementTab,
  transactions: BucketTransactions,
  history: HistoryTab,
};
