import { money } from './PackageCard.jsx';

// ---- Compact admin summary of one package (Packages list). The full home-page card opens via Preview.
// Styles: .pa-* in packages.css ----

export function PackageAdminCard({ pkg, currency, onPreview, onEdit, onToggleStatus, onDelete }) {
  const active = pkg.status === 'active';
  const features = (pkg.features || []).length;

  return (
    <article className={'pa-card' + (pkg.featured ? ' featured' : '') + (active ? '' : ' off')}>
      <header className="pa-top">
        <span className="pa-badge">{pkg.badge || 'No badge'}</span>
        {pkg.featured && (
          <span className="pa-star" title="Featured card">
            <i className="bi bi-star-fill" aria-hidden="true" /> Featured
          </span>
        )}
        <span className={'pa-status ' + pkg.status}>{active ? 'Active' : 'Disabled'}</span>
      </header>

      <h3 className="pa-name" title={pkg.name}>
        {pkg.name}
      </h3>

      <div className="pa-price">
        <b>{money(pkg.price, currency)}</b>
        {pkg.mrp != null && <s>{money(pkg.mrp, currency)}</s>}
        {pkg.discountPercent > 0 && <span>-{pkg.discountPercent}%</span>}
      </div>

      <ul className="pa-facts">
        <li>
          <i className="bi bi-folder2" aria-hidden="true" />
          {pkg.department ? pkg.department.name : pkg.dept}
        </li>
        <li>
          <i className="bi bi-file-earmark-medical" aria-hidden="true" />
          {pkg.chartCount.toLocaleString()} charts
        </li>
        {pkg.levelLabel && (
          <li>
            <i className="bi bi-bar-chart-steps" aria-hidden="true" />
            {pkg.levelLabel}
          </li>
        )}
        <li>
          <i className="bi bi-clock" aria-hidden="true" />
          {pkg.accessDays} days access
        </li>
        <li>
          <i className="bi bi-check2-square" aria-hidden="true" />
          {features} feature{features === 1 ? '' : 's'}
        </li>
      </ul>

      <footer className="pa-actions">
        <button type="button" className="pa-btn" onClick={() => onPreview(pkg)}>
          <i className="bi bi-eye" aria-hidden="true" /> Preview
        </button>
        <button type="button" className="pa-btn" onClick={() => onEdit(pkg)}>
          <i className="bi bi-pencil" aria-hidden="true" /> Edit
        </button>
        <button type="button" className="pa-icon" onClick={() => onToggleStatus(pkg)} title={active ? 'Disable' : 'Enable'} aria-label={active ? 'Disable' : 'Enable'}>
          <i className={'bi ' + (active ? 'bi-toggle-on' : 'bi-toggle-off')} aria-hidden="true" />
        </button>
        <button type="button" className="pa-icon danger" onClick={() => onDelete(pkg)} title="Delete" aria-label="Delete">
          <i className="bi bi-trash" aria-hidden="true" />
        </button>
      </footer>
    </article>
  );
}
