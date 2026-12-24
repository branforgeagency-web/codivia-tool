// Filters of one Tx Inquiry section: text (procedure, payer, source) and payer.
export function TxFilterBar({ filter, onChange, payers, text }) {
  return (
    <div className="bl-tx-filters">
      <input type="search" className="bl-input" value={filter.text} placeholder={text.filterText} aria-label={text.filterText} onChange={(e) => onChange({ ...filter, text: e.target.value })} />
      <select className="bl-input" value={filter.payer} aria-label={text.allPayers} onChange={(e) => onChange({ ...filter, payer: e.target.value })}>
        <option value="">{text.allPayers}</option>
        {payers.map((p) => (
          <option key={p} value={p}>
            {p}
          </option>
        ))}
      </select>
      <button type="button" className="bl-btn small" onClick={() => onChange({ text: '', payer: '' })} disabled={!filter.text && !filter.payer}>
        {text.clearFilters}
      </button>
    </div>
  );
}
