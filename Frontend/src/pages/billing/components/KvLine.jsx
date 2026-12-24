// "Label  value" line used inside cards; value right-aligned when `right`.
export function KvLine({ label, children, right = false }) {
  return (
    <div className={`bl-kv ${right ? 'right' : ''}`}>
      <span className="bl-kv-label">{label}</span>
      <span className="bl-kv-value">{children}</span>
    </div>
  );
}
