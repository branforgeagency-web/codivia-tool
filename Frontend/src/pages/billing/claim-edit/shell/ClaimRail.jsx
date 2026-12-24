import { useNavigate } from 'react-router-dom';

// Left rail: back / forward through what was opened, and the open claim's invoice number.
export function ClaimRail({ invoice, text }) {
  const navigate = useNavigate();
  return (
    <nav className="bl-ce-rail" aria-label={text.openClaims}>
      <div className="bl-ce-rail-nav">
        <button type="button" className="bl-icon-btn" onClick={() => navigate(-1)} aria-label={text.back} title={text.back}>
          <i className="bi bi-arrow-left" aria-hidden />
        </button>
        <button type="button" className="bl-icon-btn" onClick={() => navigate(1)} aria-label={text.forward} title={text.forward}>
          <i className="bi bi-arrow-right" aria-hidden />
        </button>
      </div>
      <span className="bl-ce-rail-item on" aria-current="page">
        {invoice}
      </span>
    </nav>
  );
}
