// Follow-up card key (meta.followUp) → card. One file per card; Expected Reimbursement Details
// is shared with other bucket tabs.
import { ExpectedDetailsCard } from '../../shared/ExpectedDetailsCard.jsx';
import { ReimbursementSummaryCard } from './ReimbursementSummaryCard.jsx';
import { VarianceOverviewCard } from './VarianceOverviewCard.jsx';

export const FOLLOWUP_CARDS = {
  varianceOverview: VarianceOverviewCard,
  reimbursementSummary: ReimbursementSummaryCard,
  expectedDetails: ExpectedDetailsCard,
};
