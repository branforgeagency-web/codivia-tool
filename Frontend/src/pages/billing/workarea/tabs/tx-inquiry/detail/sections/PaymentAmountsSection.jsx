import { FieldGrid } from '../../../../../components/index.js';
import { DetailSection } from './DetailSection.jsx';

// Claim-level amounts from the remittance (meta.paymentAmountFields); not allowed and patient
// responsibility are worked out by the server.
export function PaymentAmountsSection({ tx, meta, ...frame }) {
  return (
    <DetailSection meta={meta} {...frame}>
      <FieldGrid fields={meta.paymentAmountFields} values={tx.detail?.amounts} columns={5} dash={meta.text.dash} />
    </DetailSection>
  );
}
