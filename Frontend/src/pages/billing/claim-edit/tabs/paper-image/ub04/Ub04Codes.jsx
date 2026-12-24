import { Box } from './Box.jsx';

// FL 63 authorization, FL 66 code version, FL 67 diagnoses (principal first), FL 76 attending.
export function Ub04Codes({ ub, fl }) {
  const a = ub.attending || {};
  return (
    <div className="ub-bottom">
      <Box caption={fl[63]} lines={[ub.auth]} />
      <Box caption={fl[66]} lines={[ub.dxVersion]} className="ub-narrow" />
      <Box caption={fl[67]} dataKey="dx">
        <span className="ub-dx">
          {ub.dx.map((d) => (
            <span key={d}>{d}</span>
          ))}
        </span>
      </Box>
      <Box caption={fl[76]}>
        <span className="ub-pair">
          <span>
            <span className="ub-cap">{fl.npi}</span> {a.npi}
          </span>
          <span>
            <span className="ub-cap">{fl.last}</span> {a.last}
          </span>
          <span>
            <span className="ub-cap">{fl.first}</span> {a.first}
          </span>
        </span>
      </Box>
    </div>
  );
}
