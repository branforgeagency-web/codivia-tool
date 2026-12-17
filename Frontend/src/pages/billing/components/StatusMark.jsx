// Big status icon with its label and a line under it (bucket overview, variance overview).
export function StatusMark({ icon, label, sub, tone = '' }) {
  return (
    <div className={`bl-mark ${tone}`}>
      <i className={`bi ${icon}`} aria-hidden />
      <b>{label}</b>
      {sub && <span>{sub}</span>}
    </div>
  );
}
