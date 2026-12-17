import { Money } from './Money.jsx';

// Label over a large amount (Expected Allowed in reimbursement cards).
export function BigAmount({ label, value }) {
  return (
    <div className="bl-big">
      <span className="bl-muted">{label}</span>
      <Money value={value} className="huge" />
    </div>
  );
}
