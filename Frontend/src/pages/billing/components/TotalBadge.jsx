import { Money } from './Money.jsx';

// Rounded total in a section header: "Total (19)" over the amount. tone follows the section card.
export function TotalBadge({ label, amount }) {
  return (
    <span className="bl-total">
      <span className="bl-total-label">{label}</span>
      <Money value={amount} strong className="bl-total-amt" />
    </span>
  );
}
