// Highlighted account flag (e.g. Delinquent Pmt Plan: No). tone from the data.
export function SideFlag({ flag }) {
  return (
    <div className={`bl-side-flag ${flag.tone || ''}`}>
      {flag.label}: <b>{flag.value}</b>
    </div>
  );
}
