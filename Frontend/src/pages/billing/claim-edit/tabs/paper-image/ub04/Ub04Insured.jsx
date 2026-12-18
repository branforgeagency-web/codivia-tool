// FL 58–62: the insured for each payer row (name, relationship, member id, group).
export function Ub04Insured({ ub, fl }) {
  const rows = ['A', 'B', 'C'].map((r, i) => [r, ub.insured[i] || null]);
  return (
    <table className="ub-grid">
      <thead>
        <tr>
          <th />
          {[58, 59, 60, 61, 62].map((n) => (
            <th key={n} className="ub-cap">
              {fl[n]}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map(([r, p]) => (
          <tr key={r}>
            <td className="ub-n">{r}</td>
            <td>{p?.name}</td>
            <td>{p?.rel}</td>
            <td>{p?.id}</td>
            <td>{p?.groupName}</td>
            <td>{p?.groupNo}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
