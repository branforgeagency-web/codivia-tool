/* CODIVIA platform — what the checkout is doing, as a dialog: working (creating / paying /
   verifying), then the server's verdict — paid, pending (with "Check again"), failed, cancelled or
   an error. Driven by useCheckout(); wording comes from the API. */
import { Link } from 'react-router-dom';
import { Modal } from '../ui/Modal.jsx';
import { PATHS } from '../../routes/paths.js';

const WORKING = {
  creating: 'Preparing your order…',
  paying: 'Complete the payment in the Razorpay window.',
  verifying: 'Confirming your payment…',
};
const RESULT = {
  paid: { icon: 'bi-check-circle-fill', tone: 'ok', title: 'Payment successful' },
  pending: { icon: 'bi-hourglass-split', tone: 'warn', title: 'Payment being confirmed' },
  failed: { icon: 'bi-x-circle-fill', tone: 'err', title: 'Payment failed' },
  cancelled: { icon: 'bi-dash-circle', tone: 'muted', title: 'Payment cancelled' },
  error: { icon: 'bi-exclamation-triangle-fill', tone: 'err', title: 'Checkout could not start' },
};

export function CheckoutStatus({ checkout, money, onClose, onRetry }) {
  const { phase, order, message, error } = checkout;
  if (phase === 'idle' || phase === 'paying') return null; // Razorpay shows its own window
  if (WORKING[phase]) {
    return (
      <Modal title="Checkout" closeButton={false} onClose={() => {}}>
        <div className="shop-result">
          <span className="shop-spin" aria-hidden="true" />
          <p role="status">{WORKING[phase]}</p>
        </div>
      </Modal>
    );
  }
  const r = RESULT[phase];
  return (
    <Modal
      title={r.title}
      subtitle={order ? order.receipt : undefined}
      onClose={onClose}
      footer={
        <div className="shop-actions">
          {phase === 'paid' && (
            <Link className="shop-btn" to={PATHS.charts} onClick={onClose}>
              Go to My Charts
            </Link>
          )}
          {phase === 'pending' && (
            <button type="button" className="shop-btn" onClick={onRetry.refresh}>
              <i className="bi bi-arrow-clockwise" aria-hidden="true" /> Check again
            </button>
          )}
          {(phase === 'failed' || phase === 'cancelled' || phase === 'error') && (
            <button type="button" className="shop-btn" onClick={onRetry.pay}>
              Try again
            </button>
          )}
          {order && (
            <Link className="shop-btn ghost" to={PATHS.orders} onClick={onClose}>
              My Orders
            </Link>
          )}
          <button type="button" className="shop-btn ghost" onClick={onClose}>
            Close
          </button>
        </div>
      }
    >
      <div className={'shop-result ' + r.tone}>
        <i className={'bi ' + r.icon} aria-hidden="true" />
        <p role="status">{error || message}</p>
        {order && phase === 'paid' && (
          <p className="shop-result-sub">
            {order.count + ' chart' + (order.count === 1 ? '' : 's') + ' · ' + money(order.amount)}
            {order.payment ? ' · Payment ' + order.payment.id : ''}
          </p>
        )}
      </div>
    </Modal>
  );
}
