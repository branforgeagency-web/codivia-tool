// Reimbursement card key (meta.reimbursement) → card. Expected Reimbursement Details is shared.
import { ExpectedDetailsCard } from '../../shared/ExpectedDetailsCard.jsx';
import { ReimbursementOverviewCard } from './ReimbursementOverviewCard.jsx';

export const REIMBURSEMENT_CARDS = {
  reimbursementOverview: ReimbursementOverviewCard,
  expectedDetails: ExpectedDetailsCard,
};
