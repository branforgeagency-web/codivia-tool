// Small label above its value (coverage fields, variance details). Renders nothing without a value
// unless `fallback` is given.
export function Field({ label, value, note, fallback }) {
  const shown = value || value === 0 ? value : fallback;
  if (shown === undefined || shown === null || shown === '') return null;
  return (
    <div className="bl-field">
      <span className="bl-field-label">{label}</span>
      <span>{shown}</span>
      {note && <span className="bl-muted">{note}</span>}
    </div>
  );
}
