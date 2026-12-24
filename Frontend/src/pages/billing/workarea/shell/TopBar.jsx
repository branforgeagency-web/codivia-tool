import { Link } from 'react-router-dom';
import { PATHS } from '../../../../routes/paths.js';

// Slim bar across the top of the workarea: back to Claims, brand, account number, signed-in user.
export function TopBar({ accountNo, userName, text }) {
  return (
    <div className="bl-topbar">
      <Link to={PATHS.billingClaims} className="bl-top-back">
        <i className="bi bi-chevron-left" aria-hidden /> {text.claimsTitle}
      </Link>
      <span className="bl-top-brand">
        {text.brand} <b>{text.badge}</b>
      </span>
      <span className="bl-top-acct">{accountNo}</span>
      <span className="bl-top-user">
        {userName}
        <span className="bl-top-badge">{text.badge}</span>
      </span>
    </div>
  );
}
