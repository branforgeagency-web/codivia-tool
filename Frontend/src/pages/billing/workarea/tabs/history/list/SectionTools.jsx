import { fill } from '../../../../components/index.js';

// Right side of a section header: "24 of 24 loaded" and Show / Hide Details (opens every row).
export function SectionTools({ loaded, total, allOpen, canDetail = true, onDetails, text }) {
  return (
    <>
      <span className="bl-muted">{fill(text.loaded, { n: loaded, total })}</span>
      <button type="button" className="bl-btn small" onClick={onDetails} aria-expanded={allOpen} disabled={!canDetail}>
        <i className={`bi ${allOpen ? 'bi-chevron-double-up' : 'bi-chevron-double-down'}`} aria-hidden /> {allOpen ? text.hideDetails : text.showDetails}
      </button>
    </>
  );
}
