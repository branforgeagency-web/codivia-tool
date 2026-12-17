// "Expand Details" / "Collapse Details" button above an expandable table. onClick(allOpen).
export function ExpandDetailsButton({ allOpen, disabled, onClick, text }) {
  return (
    <div className="bl-txd-tools">
      <button type="button" className="bl-btn small" disabled={disabled} onClick={() => onClick(allOpen)}>
        <i className={`bi ${allOpen ? 'bi-chevron-double-up' : 'bi-chevron-double-down'}`} aria-hidden /> {allOpen ? text.collapseDetails : text.expandDetails}
      </button>
    </div>
  );
}
