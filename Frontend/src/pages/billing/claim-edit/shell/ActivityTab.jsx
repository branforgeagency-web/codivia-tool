// The open activity's tab under the app bar ("Claim Edit ×"); × closes it (back to the account).
export function ActivityTab({ label, closeLabel, onClose }) {
  return (
    <div className="bl-ce-acttabs">
      <span className="bl-ce-acttab">
        {label}
        <button type="button" className="bl-icon-btn" onClick={onClose} aria-label={closeLabel} title={closeLabel}>
          <i className="bi bi-x-lg" aria-hidden />
        </button>
      </span>
    </div>
  );
}
