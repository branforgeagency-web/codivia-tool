import { CardStack } from '../../../../components/index.js';
import { REIMBURSEMENT_CARDS } from './cards/index.js';

// Bucket Reimbursement tab: what the contract expected for the claim against what the payer
// allowed and what was posted, then the expected amounts line by line (cards from meta.reimbursement).
export function ReimbursementTab({ account, bucket, meta }) {
  return (
    <div className="bl-reimb">
      <CardStack cards={meta.reimbursement} registry={REIMBURSEMENT_CARDS} account={account} bucket={bucket} meta={meta} />
    </div>
  );
}
