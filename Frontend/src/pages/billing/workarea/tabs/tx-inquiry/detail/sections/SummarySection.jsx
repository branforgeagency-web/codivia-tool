import { FieldGrid } from '../../../../../components/index.js';
import { DetailSection } from './DetailSection.jsx';

// Who paid, where it was posted, invoices, check total, reference, ICN, account and comment
// (fields per transaction type from meta.txSummaryFields).
export function SummarySection({ tx, meta, ...frame }) {
  return (
    <DetailSection meta={meta} {...frame}>
      <FieldGrid fields={meta.txSummaryFields[tx.type] || []} values={tx.detail?.summary} dash={meta.text.dash} />
    </DetailSection>
  );
}
