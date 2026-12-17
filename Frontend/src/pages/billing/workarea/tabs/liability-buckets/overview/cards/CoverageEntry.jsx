import { Field } from '../../../../../components/index.js';
import { coverageValue } from './CoverageValue.jsx';

// One coverage in Claim Filing Order: rank, payer – plan, and its fields (meta.coverageFields).
export function CoverageEntry({ coverage: c, fields, text }) {
  return (
    <div className="bl-cov">
      <div className="bl-cov-title">
        <i className="bi bi-arrow-right" aria-hidden /> ({c.rank}) {[c.payer, c.plan].filter(Boolean).join(' – ')}
      </div>
      <div className="bl-cov-grid">
        {fields.map((f) => {
          const { value, note } = coverageValue(f, c, text);
          return <Field key={f.key} label={f.label} value={value} note={note} />;
        })}
      </div>
    </div>
  );
}
