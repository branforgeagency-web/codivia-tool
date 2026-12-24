// Claim header: Account · Invoice · Payer · Form, with help, maximize and close on the right.
export function ClaimHeader({ claim, text, maximized, onMaximize, onClose }) {
  const parts = [
    [text.account, claim.patient],
    [text.invoice, claim.invoice],
    [text.payer, claim.payer],
    [text.form, claim.formName && `(${claim.paper ? 'P' : 'E'}) ${claim.formName}`],
  ];
  return (
    <header className="bl-ce-head">
      <h2 className="bl-ce-title">
        {parts
          .filter(([, v]) => v)
          .map(([label, value]) => (
            <span key={label}>
              {label} <b>{value}</b>
            </span>
          ))}
      </h2>
      <span className="bl-ce-head-tools">
        <button type="button" className="bl-icon-btn" disabled title={text.help} aria-label={text.help}>
          <i className="bi bi-question-circle" aria-hidden />
        </button>
        <button type="button" className="bl-icon-btn" onClick={onMaximize} title={maximized ? text.restore : text.maximize} aria-label={maximized ? text.restore : text.maximize}>
          <i className={`bi ${maximized ? 'bi-fullscreen-exit' : 'bi-arrows-angle-expand'}`} aria-hidden />
        </button>
        <button type="button" className="bl-icon-btn" onClick={onClose} title={text.close} aria-label={text.close}>
          <i className="bi bi-x-lg" aria-hidden />
        </button>
      </span>
    </header>
  );
}
