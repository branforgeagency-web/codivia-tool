// Amount as the UB-04 prints it: dollars and cents in two columns, no decimal point.
export function UbAmount({ value }) {
  if (value === null || value === undefined || value === '') return <span className="ub-amt" />;
  const cents = Math.round(Math.abs(Number(value)) * 100);
  return (
    <span className="ub-amt">
      <span>{Math.floor(cents / 100)}</span>
      <span className="ub-cents">{String(cents % 100).padStart(2, '0')}</span>
    </span>
  );
}
