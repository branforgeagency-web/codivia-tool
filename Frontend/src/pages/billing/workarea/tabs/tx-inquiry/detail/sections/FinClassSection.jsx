import { FieldGrid } from '../../../../../components/index.js';
import { DetailSection } from './DetailSection.jsx';

// Financial classification of the transaction: its financial class and where it came from
// (payer on the payment, self-pay, bucket), payer and plan, the account's class and primary payer,
// and the original transaction when it was reposted (fields from meta.finClassFields).
export function FinClassSection({ tx, meta, ...frame }) {
  return (
    <DetailSection meta={meta} {...frame}>
      <FieldGrid fields={meta.finClassFields} values={tx.detail?.finClass} dash={meta.text.dash} />
    </DetailSection>
  );
}
