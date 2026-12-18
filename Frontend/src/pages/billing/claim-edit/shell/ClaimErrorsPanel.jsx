import { dateTime } from '../../components/index.js';

// Right panel: the claim's open errors, or the claim state's note (a big check when accepted).
// The handle on its edge hides / shows it.
export function ClaimErrorsPanel({ claim, open, onToggle, text }) {
  const s = claim.state || {};
  return (
    <aside className={`bl-ce-errors ${open ? '' : 'closed'}`} aria-label={text.errorsTitle}>
      <button type="button" className="bl-ce-handle" onClick={onToggle} aria-expanded={open} aria-label={text.errorsToggle} title={text.errorsToggle}>
        <i className={`bi ${open ? 'bi-caret-right-fill' : 'bi-caret-left-fill'}`} aria-hidden />
      </button>
      {open && (
        <div className="bl-ce-errors-body">
          <div className="bl-ce-errors-title">{text.errorsTitle}</div>
          <div className="bl-ce-crumb">
            <span className="bl-ce-crumb-btn">
              <i className="bi bi-house" aria-hidden /> {text.errorsCrumb}
            </span>
            <span className="bl-muted">&gt; {claim.invoice}</span>
          </div>
          {claim.errors.length ? (
            <ul className="bl-ce-errlist">
              {claim.errors.map((e) => (
                <li key={e._id}>
                  <i className="bi bi-exclamation-triangle-fill" aria-hidden />
                  <div>
                    <b>{e.code}</b> {e.message}
                    {e.at && <div className="bl-muted small">{dateTime(e.at)}</div>}
                  </div>
                </li>
              ))}
            </ul>
          ) : null}
          <div className={`bl-ce-state tone-${s.tone}`}>
            {!claim.errors.length && <i className={`bi ${s.icon}`} aria-hidden />}
            <p>{s.errorsNote}</p>
          </div>
        </div>
      )}
    </aside>
  );
}
