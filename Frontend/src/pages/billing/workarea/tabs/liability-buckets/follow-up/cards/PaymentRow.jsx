import { Money, date } from '../../../../../components/index.js';

// One payment behind a variance.
export function PaymentRow({ payment: p }) {
  return (
    <div className="bl-rs-payrow">
      <span>{date(p.at)}</span>
      <span>{p.detail}</span>
      <span className="bl-bcell payer">{p.payer}</span>
      <Money value={p.amount} />
    </div>
  );
}
