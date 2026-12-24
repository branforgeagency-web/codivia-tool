// Tool line of a Tx Inquiry section: the section's actions (Reverse / Transfer / Refund, from
// meta.txActions; off until posting exists), then the tools the section lists (section.tools:
// select = Select All / Deselect All, filters, export). System Adjustments only export.
export function TxSectionTools({ actions, tools, meta, hasRows, picked, onSelectAll, onDeselectAll, filtersOpen, onFilters, onExport }) {
  const t = meta.text;
  const has = (k) => tools.includes(k);
  return (
    <div className="bl-tx-tools">
      {actions.map((key) => {
        const a = meta.txActions[key];
        if (!a) return null;
        return (
          <button key={key} type="button" className="bl-tool boxed" disabled={!a.enabled || !picked} title={a.enabled ? a.label : t.actionNotBuilt}>
            <i className={`bi ${a.icon}`} aria-hidden /> <span>{a.label}</span>
          </button>
        );
      })}
      {has('select') && (
        <>
          <button type="button" className="bl-tool" onClick={onSelectAll} disabled={!hasRows}>
            <i className="bi bi-check2-square" aria-hidden /> <span>{t.selectAll}</span>
          </button>
          <button type="button" className="bl-tool" onClick={onDeselectAll} disabled={!picked}>
            <i className="bi bi-square" aria-hidden /> <span>{t.deselectAll}</span>
          </button>
        </>
      )}
      {has('filters') && (
        <button type="button" className={`bl-tool ${filtersOpen ? 'on' : ''}`} onClick={onFilters} aria-pressed={filtersOpen}>
          <i className="bi bi-funnel" aria-hidden /> <span>{t.filters}</span>
        </button>
      )}
      {has('export') && (
        <button type="button" className="bl-tool bl-tx-export" onClick={onExport} disabled={!hasRows}>
          <i className="bi bi-box-arrow-up-right" aria-hidden /> <span>{t.export}</span>
        </button>
      )}
    </div>
  );
}
