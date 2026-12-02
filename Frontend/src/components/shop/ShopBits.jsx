/* CODIVIA platform — small shared pieces of the chart store: price, difficulty badge, order status
   badge, empty state and the cart link with its count. Styles: styles/shop.css (.shop-*). */
import { Link } from 'react-router-dom';
import { PATHS } from '../../routes/paths.js';

// A price from the API (smallest currency unit), formatted with the store settings.
export function PriceTag({ amount, money, size = 'md' }) {
  if (amount === null || amount === undefined) return <span className="shop-price none">—</span>;
  return <span className={'shop-price ' + size}>{money(amount)}</span>;
}

// Difficulty, with the app's existing beginner / moderate / advanced colours.
export function DifficultyBadge({ value, label }) {
  return <span className={'badge ' + value}>{label || value}</span>;
}

// Order status: label and tone come from the API (config ORDER_STATUS_VIEW).
export function OrderStatusBadge({ order }) {
  return <span className={'shop-status ' + (order.tone || 'muted')}>{order.statusLabel || order.status}</span>;
}

export function ShopEmpty({ icon = 'bi-bag', title, text, action }) {
  return (
    <div className="shop-empty">
      <i className={'bi ' + icon} aria-hidden="true" />
      <strong>{title}</strong>
      {text && <p>{text}</p>}
      {action}
    </div>
  );
}

// "Cart (3)" link for page headers.
export function CartLink({ count }) {
  return (
    <Link to={PATHS.cart} className="shop-btn ghost" aria-label={'Cart, ' + count + ' charts'}>
      <i className="bi bi-cart3" aria-hidden="true" /> Cart
      {count > 0 && <span className="shop-count">{count}</span>}
    </Link>
  );
}
