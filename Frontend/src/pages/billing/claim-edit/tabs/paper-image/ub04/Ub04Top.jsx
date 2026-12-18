import { Box } from './Box.jsx';

// FL 1–17: provider, pay-to, patient control / record numbers, type of bill, tax number,
// statement period, patient, birthdate, sex and admission.
export function Ub04Top({ ub, fl }) {
  return (
    <div className="ub-top">
      <Box area="p1" caption={fl[1]} lines={ub.provider} />
      <Box area="p2" caption={fl[2]} lines={ub.payTo} />
      <Box area="p3" caption={fl[3]} lines={[ub.patCntl]} />
      <Box area="p3b" caption={fl['3b']} lines={[ub.medRec]} />
      <Box area="p4" caption={fl[4]} lines={[ub.tob]} className="ub-right" />
      <Box area="p5" caption={fl[5]} lines={[ub.taxId]} />
      <Box area="p6" caption={fl[6]}>
        <span className="ub-pair">
          <span>
            <span className="ub-cap">{fl.from}</span> {ub.from}
          </span>
          <span>
            <span className="ub-cap">{fl.through}</span> {ub.through}
          </span>
        </span>
      </Box>
      <Box area="p7" caption={fl[7]} />
      <Box area="p8" caption={fl[8]} lines={[ub.patientName]} />
      <Box area="p9" caption={fl[9]} />
      <Box area="p10" caption={fl[10]} lines={[ub.birthdate]} />
      <Box area="p11" caption={fl[11]} lines={[ub.sex]} />
      <Box area="p12" caption={`${fl.admission} ${fl[12]}`} lines={[ub.admDate]} />
      <Box area="p13" caption={fl[13]} lines={[ub.admHour]} />
      <Box area="p14" caption={fl[14]} lines={[ub.admType]} />
      <Box area="p15" caption={fl[15]} lines={[ub.admSrc]} />
      <Box area="p16" caption={fl[16]} />
      <Box area="p17" caption={fl[17]} lines={[ub.status]} />
    </div>
  );
}
