import { useFocusMark } from '../../useFocusMark.js';
import { ClaimSummaryCard } from './ClaimSummaryCard.jsx';
import { RecentHistoryCard } from './RecentHistoryCard.jsx';
import { SystemCard } from './SystemCard.jsx';

// Summary tab: Claim Summary on the left; Recent History and System on the right.
export function ClaimSummaryTab({ claim, meta, focus }) {
  const box = useFocusMark(focus);
  return (
    <div className="bl-ce-summary" ref={box}>
      <div className="bl-ce-col">
        <ClaimSummaryCard claim={claim} meta={meta} />
      </div>
      <div className="bl-ce-col">
        <RecentHistoryCard events={claim.events} meta={meta} />
        <SystemCard system={claim.system} meta={meta} />
      </div>
    </div>
  );
}
