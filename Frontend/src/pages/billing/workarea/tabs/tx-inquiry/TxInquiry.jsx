import { TxSections } from './TxSections.jsx';

// Tx Inquiry tab: every transaction posted to the hospital account, by section.
export function TxInquiry({ account, meta }) {
  return <TxSections transactions={account.transactions} meta={meta} exportName={account.accountNo} />;
}
