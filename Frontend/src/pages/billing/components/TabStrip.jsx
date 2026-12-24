// Row of tabs (workarea tabs, bucket tabs). items: [{ key, label, icon }].
export function TabStrip({ items, value, onChange, variant = 'top', label }) {
  return (
    <div className={`bl-tabs ${variant}`} role="tablist" aria-label={label}>
      {items.map((t) => (
        <button
          key={t.key}
          type="button"
          role="tab"
          aria-selected={t.key === value}
          className={`bl-tab ${t.key === value ? 'active' : ''}`}
          onClick={() => onChange(t.key)}
        >
          {t.icon && <i className={`bi ${t.icon}`} aria-hidden />}
          {t.label}
        </button>
      ))}
    </div>
  );
}
