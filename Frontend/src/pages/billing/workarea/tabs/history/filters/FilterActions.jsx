import { badRange } from '../accountHistoryModel.js';

// Apply (use the filters now) and Restore (back to the starting filters, applied on Apply or collapse).
export function FilterActions({ draft, onApply, onRestore, text }) {
  return (
    <div className="bl-ah-actions">
      <button type="button" className="bl-btn small" onClick={onApply} disabled={badRange(draft)}>
        {text.apply}
      </button>
      <button type="button" className="bl-btn small" onClick={onRestore} title={text.restoreTitle}>
        {text.restore}
      </button>
    </div>
  );
}
