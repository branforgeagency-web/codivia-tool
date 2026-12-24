import { Box } from './Box.jsx';

// FL 38 (who the claim is mailed to) and FL 39–41 value codes (none on this claim).
export function Ub04PayerBlock({ ub, fl }) {
  return (
    <div className="ub-mid">
      <Box caption={fl[38]} lines={ub.payerAddress} className="ub-addr" />
      {[39, 40, 41].map((n) => (
        <div key={n} className="ub-box ub-values">
          <span className="ub-cap">{n === 39 ? fl[39] : String(n)}</span>
          <div className="ub-vgrid">
            <span className="ub-cap">{fl.code}</span>
            <span className="ub-cap">{fl.amount}</span>
            {['a', 'b', 'c', 'd'].map((r) => (
              <span key={r} className="ub-vrow">
                {r}
              </span>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
