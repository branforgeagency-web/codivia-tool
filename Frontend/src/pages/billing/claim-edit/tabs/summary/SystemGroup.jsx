// One System group: a ruled heading, then label-over-value fields in two columns.
export function SystemGroup({ group, values, dash }) {
  return (
    <div className="bl-ce-group">
      <div className="bl-ce-group-head">{group.label}</div>
      <div className="bl-ce-fields">
        {group.fields.map((f) => (
          <div key={f.key} className="bl-ce-field" data-ce-key={f.key}>
            <span className="bl-field-label">{f.label}</span>
            <span>
              {f.icon && values[f.key] && <i className={`bi ${f.icon} bl-ce-ficon`} aria-hidden />}
              {values[f.key] || dash}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
