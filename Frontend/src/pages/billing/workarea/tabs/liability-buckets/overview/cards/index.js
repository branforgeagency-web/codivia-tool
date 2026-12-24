// Overview card key (meta.overview) → card. One file per card.
import { BalancesCard } from './BalancesCard.jsx';
import { BucketOverviewCard } from './BucketOverviewCard.jsx';
import { ClaimsCard } from './ClaimsCard.jsx';
import { ExpectedCard } from './ExpectedCard.jsx';
import { FilingOrderCard } from './FilingOrderCard.jsx';
import { FollowUpsCard } from './FollowUpsCard.jsx';
import { RecentHistoryCard } from './RecentHistoryCard.jsx';

export const OVERVIEW_CARDS = {
  bucketOverview: BucketOverviewCard,
  followUps: FollowUpsCard,
  claims: ClaimsCard,
  filingOrder: FilingOrderCard,
  balances: BalancesCard,
  expected: ExpectedCard,
  history: RecentHistoryCard,
};
