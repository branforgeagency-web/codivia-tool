/* CODIVIA platform — sidebar menu. Each item navigates to its route; the item whose
   path matches the current URL is highlighted. Extra content (score, footer) goes in children.
   Sign out is the last item and scrolls with the list. */
import { useLocation, useNavigate } from 'react-router-dom';
import { NavIcon } from '../ui/NavIcon.jsx';

export function SidebarTile({ item, active, onClick }) {
  return (
    <button
      className={'side-tile' + (active ? ' active' : '') + (item.locked ? ' side-lock' : '')}
      style={{ '--tile-accent': item.accent, '--tile-accent2': item.accent2 }}
      type="button"
      aria-current={active ? 'page' : undefined}
      disabled={item.locked}
      title={item.locked ? item.lbl + ' (locked)' : item.lbl}
      aria-label={item.locked ? item.lbl + ' (locked)' : item.lbl}
      onClick={onClick}
    >
      <span className="ic"><NavIcon name={item.locked ? 'locked' : item.id} /></span>
      <span className="lbl">{item.lbl}</span>
      {item.count > 0 && <span className="badge-count">{item.count}</span>}
    </button>
  );
}

export function Sidebar({ items, children, open, onToggle, onLogout }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const isActive = ({ path, also = [] }) => [path, ...also].some((p) => pathname === p || pathname.startsWith(p + '/'));
  return (
    <nav className="sidebar" id="main-nav" aria-label="Main navigation">
      <div className="side-top">
        <div className="side-heading">Workspace</div>
        {onToggle && (
          <button
            type="button"
            className="side-toggle"
            onClick={onToggle}
            aria-controls="main-nav"
            aria-expanded={open}
            aria-label={open ? 'Collapse menu' : 'Expand menu'}
            title={open ? 'Collapse menu' : 'Expand menu'}
          >
            <i className={'bi ' + (open ? 'bi-text-indent-right' : 'bi-list')} aria-hidden="true" />
          </button>
        )}
      </div>
      {items.map((item) => (
        <SidebarTile
          key={item.id}
          item={item}
          active={isActive(item)}
          onClick={() => (item.locked ? null : navigate(item.path))}
        />
      ))}
      {children}
      {onLogout && (
        <div className="side-signout">
          <button type="button" className="side-tile" onClick={onLogout} title="Sign out" aria-label="Sign out">
            <span className="ic"><NavIcon name="signout" /></span>
            <span className="lbl">Sign out</span>
          </button>
        </div>
      )}
    </nav>
  );
}
