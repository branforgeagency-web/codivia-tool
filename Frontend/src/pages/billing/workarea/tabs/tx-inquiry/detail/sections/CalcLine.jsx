import { Money } from '../../../../../components/index.js';

// One line of the Contractual Adjustment Calculation: sign, label, amount; totals are ruled off.
export function CalcLine({ line, value, dash }) {
  return (
    <div className={`bl-calc-line ${line.total ? 'total' : ''}`}>
      <span className="bl-calc-op">{line.op || ''}</span>
      <span>{line.label}</span>
      {value === null || value === undefined ? <span className="bl-muted">{dash}</span> : <Money value={value} strong={line.total} />}
    </div>
  );
}
