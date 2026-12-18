import { UbAmount } from './UbAmount.jsx';

// FL 42–49: the service lines of this page (22 rows), then line 23: page, creation date, totals.
export function Ub04Lines({ ub, page, perPage, fl }) {
  const start = (page - 1) * perPage;
  const rows = Array.from({ length: perPage }, (_, i) => ub.lines[start + i] || null);
  const last = page === ub.pages;
  return (
    <table className="ub-lines">
      <thead>
        <tr>
          <th className="ub-n" />
          {[42, 43, 44, 45, 46, 47, 48, 49].map((n) => (
            <th key={n} className="ub-cap">
              {fl[n]}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((l, i) => (
          <tr key={i} data-ce-key={l ? `line${start + i}` : undefined}>
            <td className="ub-n">{i + 1}</td>
            <td>{l?.revCode.padStart(4, '0')}</td>
            <td className="ub-desc">{l?.desc}</td>
            <td>{l?.hcpcs}</td>
            <td>{l?.svcDate}</td>
            <td className="ub-num">{l?.units || ''}</td>
            <td>{l && <UbAmount value={l.charges} />}</td>
            <td>{l && <UbAmount value={l.nonCovered} />}</td>
            <td />
          </tr>
        ))}
        <tr className="ub-total">
          <td className="ub-n">23</td>
          <td colSpan={2}>
            {String(page).padStart(4, '0')} {fl.page} {page} {fl.of} {ub.pages}
          </td>
          <td colSpan={2}>
            <span className="ub-cap">{fl.creation}</span> {ub.creation}
          </td>
          <td className="ub-cap">{fl.totals} ➡</td>
          <td>{last && <UbAmount value={ub.total} />}</td>
          <td>{last && <UbAmount value={ub.nonCovered} />}</td>
          <td />
        </tr>
      </tbody>
    </table>
  );
}
