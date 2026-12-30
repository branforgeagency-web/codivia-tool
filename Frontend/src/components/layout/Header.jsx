/* CODIVIA platform — top header bar (logo, page info, role badge, user) */
import { NavLink } from 'react-router-dom';
import { brand } from '../../config/brand.js';

export function Header({ session,
  // extra,
   title, navOpen, onToggleNav, profilePath }) {
  return (
    <header className="topbar">
      {onToggleNav && (
        <button
          type="button"
          className="nav-toggle"
          onClick={onToggleNav}
          aria-controls="main-nav"
          aria-expanded={navOpen}
          aria-label={navOpen ? 'Close menu' : 'Open menu'}
          title={navOpen ? 'Close menu' : 'Open menu'}
        >
          <i className={'bi ' + (navOpen ? 'bi-x-lg' : 'bi-list')} aria-hidden="true" />
        </button>
      )}
      <div className="brand">
        <img src={brand.logoWhite} alt="CODIVIA" />
      </div>
      {title && <div className="header-location"><span>Workspace</span><span aria-hidden="true">/</span><b>{title}</b></div>}
      <div className="right">
        {/* {extra} */}
        <span className="role-badge">{session.user.billingAccess ? 'biller' : session.role}</span>
        {profilePath ? (
          <NavLink className="profile-link" to={profilePath} title="My Profile" aria-label={'My Profile, ' + session.user.name}>
            <i className="bi bi-person-fill" aria-hidden="true" />
            <b>{session.user.name}</b>
          </NavLink>
        ) : (
          <span className="who">
            <b>{session.user.name}</b>
          </span>
        )}
      </div>
    </header>
  );
}
