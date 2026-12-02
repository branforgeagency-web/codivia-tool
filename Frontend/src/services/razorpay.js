/* CODIVIA platform — Razorpay Checkout (browser side). The only file that touches window.Razorpay.
   It never sees a secret: the server sends the public key id, order id and amount (POST /orders),
   and the result is always verified by the server (POST /orders/:id/verify) before anything is granted. */

// Razorpay's official script host. A script URL from anywhere else is refused.
const ALLOWED_SCRIPT = /^https:\/\/checkout\.razorpay\.com\//;

let loading = null;

// Loads checkout.js once per page; later calls reuse it.
export function loadRazorpay(scriptUrl) {
  if (window.Razorpay) return Promise.resolve(window.Razorpay);
  if (!ALLOWED_SCRIPT.test(scriptUrl || '')) return Promise.reject(new Error('Payment page address is not allowed.'));
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = scriptUrl;
      script.async = true;
      script.onload = () => (window.Razorpay ? resolve(window.Razorpay) : reject(new Error('Payment page did not load.')));
      script.onerror = () => {
        loading = null; // allow a retry
        script.remove();
        reject(new Error('Could not load the payment page. Check your connection and try again.'));
      };
      document.body.appendChild(script);
    });
  }
  return loading;
}

export class CheckoutDismissed extends Error {
  constructor() {
    super('Payment window closed');
    this.name = 'CheckoutDismissed';
  }
}

/**
 * Opens Razorpay Checkout for a server-created order.
 *   checkout = { key, orderId, amount, currency, name, description, themeColor, scriptUrl, prefill, notes }
 *   onAttemptFailed(error) — a failed attempt; the window stays open so the student can retry.
 * Resolves { razorpayOrderId, razorpayPaymentId, razorpaySignature } on success,
 * rejects CheckoutDismissed when the student closes the window.
 */
export async function openRazorpayCheckout(checkout, { onAttemptFailed } = {}) {
  const Razorpay = await loadRazorpay(checkout.scriptUrl);
  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (fn, value) => {
      if (settled) return;
      settled = true;
      fn(value);
    };
    const rzp = new Razorpay({
      key: checkout.key,
      order_id: checkout.orderId,
      amount: checkout.amount,
      currency: checkout.currency,
      name: checkout.name,
      description: checkout.description,
      prefill: checkout.prefill,
      notes: checkout.notes,
      theme: { color: checkout.themeColor },
      retry: { enabled: true },
      modal: { escape: true, confirm_close: true, ondismiss: () => finish(reject, new CheckoutDismissed()) },
      handler: (r) => {
        if (!r || !r.razorpay_payment_id || !r.razorpay_order_id || !r.razorpay_signature) {
          return finish(reject, new Error('Incomplete response from the payment page.'));
        }
        finish(resolve, { razorpayOrderId: r.razorpay_order_id, razorpayPaymentId: r.razorpay_payment_id, razorpaySignature: r.razorpay_signature });
      },
    });
    rzp.on('payment.failed', (r) => onAttemptFailed && onAttemptFailed((r && r.error) || {}));
    rzp.open();
  });
}
