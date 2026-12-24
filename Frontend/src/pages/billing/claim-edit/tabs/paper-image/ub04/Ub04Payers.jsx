import { UbAmount } from './UbAmount.jsx';

// FL 50–57: payers A / B / C with plan id, release / assignment, prior payments, amount due, NPI.
export function Ub04Payers({ ub, fl }) {
  const rows = ['A', 'B', 'C'].map((r, i) => [r, ub.payers[i] || null]);
  return (
    <table className="ub-grid">
      <thead>
        <tr>
          <th />
          {[50, 51, 52, 53, 54, 55, 56].map((n) => (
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
            <td>{p?.planId}</td>
            <td>{p?.rel}</td>
            <td>{p?.asg}</td>
            <td>{p && <UbAmount value={p.prior} />}</td>
            <td>{p && <UbAmount value={p.due} />}</td>
            <td>{r === 'A' ? p?.npi : ''}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
