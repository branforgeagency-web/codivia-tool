import { CalcLine } from './CalcLine.jsx';
import { DetailSection } from './DetailSection.jsx';

// How the contractual adjustment was worked out for this payment: billed vs payer allowed,
// billed vs the contract's expected allowed, what was already posted, what this payment posted
// and what is left as a variance (lines from meta.contractualCalc, values from the server).
export function ContractualCalcSection({ tx, meta, ...frame }) {
  const c = tx.detail?.contractual || {};
  return (
    <DetailSection meta={meta} {...frame}>
      <div className="bl-calc">
        {meta.contractualCalc.map((line) => (
          <CalcLine key={line.key} line={line} value={c[line.key]} dash={meta.text.dash} />
        ))}
      </div>
      {c.basis && <p className="bl-calc-note">{c.basis}</p>}
    </DetailSection>
  );
}
