// Action toolbar. items come from the billing config; handlers = { key: fn }.
// An item without a handler, or with enabled: false, is shown disabled.
export function Toolbar({ items, handlers = {}, disabled = {} }) {
  return (
    <div className="bl-toolbar" role="toolbar">
      {items.map((it) => {
        const run = handlers[it.key];
        const off = !it.enabled || !run || disabled[it.key];
        return (
          <button key={it.key} type="button" className="bl-tool" onClick={run} disabled={off} title={it.title || it.label}>
            <i className={`bi ${it.icon}`} aria-hidden />
            {it.label && <span>{it.label}</span>}
            {it.menu && <i className="bi bi-caret-down-fill bl-caret" aria-hidden />}
          </button>
        );
      })}
    </div>
  );
}
