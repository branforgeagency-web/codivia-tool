// ---- One chart package drawn like the home-page pricing card (badge, price, highlight box, ✓ features, button).
// Used as the preview in the admin's Packages page, and on the student's Buy Charts page (with `onBuy`).
// Styles: .pk-* in packages.css ----

export const money = (n, currency) =>
  n == null || n === '' ? '' : currency.symbol + Number(n).toLocaleString(currency.locale, { maximumFractionDigits: 0 });

export function PackageCard({ pkg, currency, actions, footer, onBuy, disabled = false }) {
  const features = (pkg.features || []).filter((f) => f && f.trim());

  return (
    <article className={'pk-card' + (pkg.featured ? ' featured' : '') + (pkg.status === 'disabled' ? ' off' : '')}>
      {pkg.badge && <span className="pk-badge">{pkg.badge}</span>}
      <h3 className="pk-name">{pkg.name || 'Package name'}</h3>
      <div className="pk-price">
        <b>{money(pkg.price, currency) || currency.symbol + '0'}</b>
        {pkg.mrp != null && pkg.mrp !== '' && <s>{money(pkg.mrp, currency)}</s>}
      </div>
      {pkg.description && <p className="pk-desc">{pkg.description}</p>}

      <div className="pk-highlight">
        <strong>
          <em>{pkg.chartCount || 0}</em> charts · any department
        </strong>
        {pkg.highlightNote && <small>{pkg.highlightNote}</small>}
      </div>

      {features.length > 0 && (
        <ul className="pk-features">
          {features.map((f, i) => (
            <li key={i}>
              <i className="bi bi-check-lg" aria-hidden="true" />
              {f}
            </li>
          ))}
        </ul>
      )}

      <div className="pk-cta">
        {onBuy ? (
          <button type="button" className="live" onClick={onBuy} disabled={disabled} aria-label={`Buy ${pkg.name}`}>
            Buy
          </button>
        ) : (
          <button type="button" tabIndex={-1} aria-hidden="true">
            {pkg.ctaLabel || 'Buy'}
          </button>
        )}
        {onBuy ? <small>{pkg.accessDays} days access</small> : pkg.footnote && <small>{pkg.footnote}</small>}
      </div>

      {footer}
      {actions && <div className="pk-actions">{actions}</div>}
    </article>
  );
}
