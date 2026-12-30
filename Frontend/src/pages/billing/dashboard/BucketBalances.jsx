import { Money } from '../components/index.js';

// What is still owed per liability bucket (prebilled, insurance, self-pay).
export function BucketBalances({ balances }) {
  return (
    <dl className="bl-dash-balances">
      {balances.map((b) => (
        <div key={b.key} className={`tone-${b.tone}`}>
          <dt>
            <i className={`bi ${b.icon}`} aria-hidden /> {b.label}
          </dt>
          <dd><Money value={b.balance} /></dd>
        </div>
      ))}
    </dl>
  );
}
