import './cart.css';
import { formatMoney } from '../../../components/purchases/PurchaseTable.jsx';

// ---- The cart beside the chart list. cart = POST /store/cart: { items: [{ id, deptName, difficulty, price, state, problem, message }], total }. ----

// Not used since 2026-12-28 (user: single charts are not sold). Kept, not wired; see docs/claude/store.md.
export function CartPanel({ cart, count, error, loading, busy, currency, expiredNote, onRemove, onClear, onRetry, onCheckout }) {
  const items = cart ? cart.items : [];
  const bad = items.filter((i) => i.problem);
  return (
    <aside className="st-cart" aria-label="Your cart" aria-busy={loading}>
      <header>
        <h2>
          Cart <span>{count}</span>
        </h2>
        {count > 0 && (
          <button type="button" className="st-link" onClick={onClear} disabled={busy}>
            Clear
          </button>
        )}
      </header>
      {error ? (
        <div className="cvx-msg err" role="alert">
          {error}{' '}
          <button type="button" className="st-link" onClick={onRetry}>
            Try again
          </button>
        </div>
      ) : !count ? (
        <p className="st-empty">Your cart is empty. Add charts from the list.</p>
      ) : !cart ? (
        <p className="st-empty" role="status">
          Loading your cart…
        </p>
      ) : (
        <>
          <ul className={loading ? 'fading' : ''}>
            {items.map((i) => (
              <li key={i.id} className={i.problem ? 'bad' : ''}>
                <div>
                  <b>{i.id}</b>
                  <span>{[i.deptName, i.difficulty].filter(Boolean).join(' · ')}</span>
                  {i.problem && <em>{i.message}</em>}
                  {!i.problem && i.state === 'expired' && <small>{expiredNote}</small>}
                </div>
                <strong>{i.problem ? '—' : formatMoney(i.price, currency)}</strong>
                <button type="button" onClick={() => onRemove(i.id)} disabled={busy} aria-label={`Remove ${i.id} from the cart`}>
                  <i className="bi bi-x-lg" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
          <footer>
            <div>
              <span>Total</span>
              <b>{formatMoney(cart.total, currency)}</b>
            </div>
            {bad.length > 0 ? (
              <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => onRemove(bad.map((i) => i.id))}>
                Remove charts you can't buy ({bad.length})
              </button>
            ) : (
              <button type="button" className="btn btn-teal" disabled={busy || loading} onClick={onCheckout}>
                Checkout
              </button>
            )}
          </footer>
        </>
      )}
    </aside>
  );
}
