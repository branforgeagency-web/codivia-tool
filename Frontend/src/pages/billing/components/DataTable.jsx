// Table driven by config columns. Pass `columns`, or `groups` ([{ label, icon, columns }]) for a
// two-row header. renderCell(column, row) draws a cell; a column's `type` (money, num, date …)
// becomes its class. onRowClick makes rows clickable (also with Enter).
// selection = { ids: Set, onToggle(id), canSelect(row) } adds a tick box per row (none where canSelect
// is false; row.pair = 'start' | 'end' draws a bracket joining a reversal pair there instead).
// sort = { key, dir, onSort(key), label } makes columns with sortable: true clickable headers;
// corner = what sits in the tick-box header cell. rowClass(row) adds row classes.
// expand = { ids: Set, onToggle(id), render(row), label } adds a chevron per row that opens a detail row.
// footer = a totals row drawn with renderCell (e.g. "Posted Total").
// groupOf(row) = a heading row (e.g. the day) wherever its value changes from the row before.
export function DataTable({ columns, groups, rows, rowKey = (r) => r._id || r.id, renderCell, onRowClick, selection, expand, rowClass, footer, empty, sort, corner, groupOf, className = '' }) {
  const cols = columns || groups.flatMap((g) => g.columns);
  const span = cols.length + (selection ? 1 : 0) + (expand ? 1 : 0);
  return (
    <table className={`bl-dt ${className}`}>
      <thead>
        {groups && (
          <tr className="bl-dt-groups">
            {selection && <th />}
            {groups.map((g) => (
              <th key={g.label} colSpan={g.columns.length}>
                <span>
                  {g.icon && <i className={`bi ${g.icon}`} aria-hidden />} {g.label}
                </span>
              </th>
            ))}
            {expand && <th />}
          </tr>
        )}
        <tr>
          {selection && <th className="bl-dt-check">{corner}</th>}
          {cols.map((c) => (
            <th key={c.key} className={c.type || ''} aria-sort={sort?.key === c.key ? (sort.dir === 'desc' ? 'descending' : 'ascending') : undefined}>
              {sort && c.sortable ? (
                <button type="button" className={`bl-dt-sort ${sort.key === c.key ? 'on' : ''}`} onClick={() => sort.onSort(c.key)} title={sort.label?.(c)}>
                  {c.label}
                  <i className={`bi ${sort.key === c.key && sort.dir === 'desc' ? 'bi-caret-down-fill' : 'bi-caret-up-fill'}`} aria-hidden />
                </button>
              ) : (
                c.label
              )}
            </th>
          ))}
          {expand && <th className="bl-dt-exp" />}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => {
          const id = rowKey(r);
          const group = groupOf && groupOf(r);
          const heading = groupOf && (i === 0 || groupOf(rows[i - 1]) !== group);
          const picked = selection?.ids.has(id);
          const opened = expand?.ids.has(id);
          return [
            heading && (
              <tr key={`${id}-g`} className="bl-dt-group">
                <td colSpan={span}>{group}</td>
              </tr>
            ),
            <tr
              key={id}
              className={[onRowClick && 'clickable', picked && 'picked', opened && 'opened', r.pair && `pair-${r.pair}`, rowClass && rowClass(r)].filter(Boolean).join(' ')}
              tabIndex={onRowClick ? 0 : undefined}
              onClick={onRowClick && (() => onRowClick(r))}
              onKeyDown={onRowClick && ((e) => e.key === 'Enter' && onRowClick(r))}
            >
              {selection && (
                <td className="bl-dt-check">
                  {r.pair ? (
                    <span className={`bl-dt-bracket ${r.pair}`} aria-hidden />
                  ) : (
                    (!selection.canSelect || selection.canSelect(r)) && (
                      <input type="checkbox" className="bl-checkbox" checked={picked} onChange={() => selection.onToggle(id)} onClick={(e) => e.stopPropagation()} />
                    )
                  )}
                </td>
              )}
              {cols.map((c) => (
                <td key={c.key} className={c.type || ''}>{renderCell(c, r)}</td>
              ))}
              {expand && (
                <td className="bl-dt-exp">
                  <button type="button" className="bl-icon-btn" onClick={(e) => (e.stopPropagation(), expand.onToggle(id))} aria-expanded={opened} aria-label={expand.label}>
                    <i className={`bi ${opened ? 'bi-chevron-double-up' : 'bi-chevron-double-down'}`} aria-hidden />
                  </button>
                </td>
              )}
            </tr>,
            opened && (
              <tr key={`${id}-x`} className="bl-dt-more">
                <td colSpan={span}>{expand.render(r)}</td>
              </tr>
            ),
          ];
        })}
        {!rows.length && empty && (
          <tr>
            <td colSpan={span} className="bl-empty">{empty}</td>
          </tr>
        )}
      </tbody>
      {footer && !!rows.length && (
        <tfoot>
          <tr className="bl-dt-foot">
            {selection && <td />}
            {cols.map((c) => (
              <td key={c.key} className={c.type || ''}>{renderCell(c, footer)}</td>
            ))}
            {expand && <td />}
          </tr>
        </tfoot>
      )}
    </table>
  );
}
