// Claim Edit tab key → screen. Tab list, labels and order come from meta.claimEdit.tabs;
// a key with no screen here (or ready: false) shows the "not built yet" note.
import { ClaimSummaryTab } from './summary/ClaimSummaryTab.jsx';
import { PaperImageTab } from './paper-image/PaperImageTab.jsx';
import { ClaimHistoryTab } from './history/ClaimHistoryTab.jsx';

export const CLAIM_TABS = {
  summary: ClaimSummaryTab,
  paperImage: PaperImageTab,
  history: ClaimHistoryTab,
};
