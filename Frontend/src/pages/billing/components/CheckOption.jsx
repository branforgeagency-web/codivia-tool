// Labelled check box (screen options such as "Show Adjustments Separately"). mixed = half ticked
// (only part of what it covers is on).
export function CheckOption({ label, checked, onChange, disabled = false, mixed = false }) {
  return (
    <label className="bl-check inline">
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        ref={(el) => {
          if (el) el.indeterminate = mixed; // only settable from JS
        }}
        onChange={(e) => onChange(e.target.checked)}
      />
      {label}
    </label>
  );
}
