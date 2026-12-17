// Small plain table for popups and legends: columns [{ key, label }], rows of plain values.
export function MiniTable({ columns, rows, rowKey = (r, i) => i }) {
  return (
    <table className="bl-mini">
      <thead>
        <tr>
          {columns.map((c) => (
            <th key={c.key}>{c.label}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={rowKey(r, i)}>
            {columns.map((c) => (
              <td key={c.key}>{r[c.key]}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
