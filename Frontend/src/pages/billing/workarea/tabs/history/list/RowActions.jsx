// Icons on the right of an opened row, from config (enabled: false = shown, not working yet).
export function RowActions({ actions = [], onView }) {
  const handlers = { view: onView };
  return (
    <div className="bl-ah-row-actions">
      {actions.map((a) => (
        <button key={a.key} type="button" className="bl-icon-btn" title={a.title} aria-label={a.title} disabled={!a.enabled || !handlers[a.key]} onClick={handlers[a.key]}>
          <i className={`bi ${a.icon}`} aria-hidden />
        </button>
      ))}
    </div>
  );
}
