import { money } from './format.js';

// Right-aligned amount; `strong` for totals.
export function Money({ value, strong = false, className = '' }) {
  return <span className={`bl-money ${strong ? 'strong' : ''} ${className}`}>{money(value)}</span>;
}
