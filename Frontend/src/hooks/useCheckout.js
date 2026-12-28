import { useCallback, useEffect, useRef, useState } from 'react';
import { get, post } from '../services/apiHelper.js';
import { STORE_ORDER, STORE_ORDER_ATTEMPTS, STORE_ORDERS, STORE_VERIFY } from '../services/endpoints.js';
import { loadRazorpay, openRazorpay } from '../services/razorpay.js';
import { storeErrorText } from '../utils/apiError.js';

// Pays for a package (Buy Charts). The server decides every outcome; the browser only opens
// the payment window and asks. An order whose result is unknown (page closed, connection lost) is kept
// in localStorage and checked again on the next visit.
//   const checkout = useCheckout({ userId, onPaid });
//   checkout.pay({ packageId, couponCode })
//   checkout.step: idle | preparing | paying | verifying | confirming | paid | failed · checkout.message / .payment

const PENDING_KEY = 'codivia_pending_order';
const PENDING_DAYS = 2;
const POLL_MS = 5000;
const POLL_FOR_MS = 5 * 60 * 1000;
const VERIFY_TRIES = 4;

const TEXT = {
  cancelled: 'Payment cancelled. You have not been charged.',
  expired: 'This payment was not completed. You have not been charged.',
  slow: 'Your bank is taking longer than usual. You can leave this page: your charts open as soon as the payment is confirmed.',
  start: 'We could not start the payment. Please try again.',
  verify: 'We could not confirm this payment. If money was debited, it is confirmed automatically or refunded within 5–7 working days.',
};

const pending = {
  read(userId) {
    try {
      const p = JSON.parse(localStorage.getItem(PENDING_KEY) || 'null');
      return p && p.userId === userId && Date.now() - p.at < PENDING_DAYS * 86400000 ? p.orderId : null;
    } catch {
      return null;
    }
  },
  save(userId, orderId) {
    try {
      localStorage.setItem(PENDING_KEY, JSON.stringify({ userId, orderId, at: Date.now() }));
    } catch {
      /* private mode: the server still settles the order */
    }
  },
  clear() {
    try {
      localStorage.removeItem(PENDING_KEY);
    } catch {
      /* nothing to clear */
    }
  },
};

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const unknown = (e) => e.status == null || e.status >= 500 || e.status === 429; // the payment may have gone through

export const CHECKOUT_BUSY = ['preparing', 'paying', 'verifying', 'confirming'];

export function useCheckout({ userId, onPaid }) {
  const [state, setState] = useState({ step: 'idle', message: '', payment: null });
  const live = useRef(true);
  const running = useRef(false); // blocks a second click before the button is disabled
  const paidRef = useRef(onPaid);
  paidRef.current = onPaid;

  const show = useCallback((step, message = '', payment = null) => live.current && setState({ step, message, payment }), []);

  // What the server says about the order. true = finished.
  const settle = useCallback(
    (payment, closedText) => {
      if (payment.paid) {
        pending.clear();
        show('paid', '', payment);
        if (live.current) paidRef.current(payment);
        return true;
      }
      if (payment.status === 'processing') return false;
      pending.clear();
      show('failed', closedText);
      return true;
    },
    [show],
  );

  // Ask until the bank answers. An order still 'created' after Razorpay reported success counts as waiting.
  const poll = useCallback(
    async (orderId) => {
      show('confirming');
      const until = Date.now() + POLL_FOR_MS;
      while (live.current && Date.now() < until) {
        await wait(POLL_MS);
        try {
          const { payment } = await get(STORE_ORDER(orderId));
          if (payment.status !== 'created' && settle(payment, TEXT.expired)) return;
        } catch (e) {
          if (!unknown(e)) {
            pending.clear();
            return show('failed', TEXT.verify);
          }
        }
      }
      show('confirming', TEXT.slow);
    },
    [settle, show],
  );

  const verify = useCallback(
    async (orderId, response) => {
      show('verifying');
      const body = { orderId: response.razorpay_order_id, paymentId: response.razorpay_payment_id, signature: response.razorpay_signature };
      for (let i = 1; ; i += 1) {
        try {
          const { payment } = await post(STORE_VERIFY, body); // safe to repeat
          if (payment.status === 'created' || !settle(payment, TEXT.verify)) await poll(orderId);
          return;
        } catch (e) {
          if (!unknown(e)) {
            pending.clear();
            return show('failed', storeErrorText(e, TEXT.verify));
          }
          if (i >= VERIFY_TRIES) return poll(orderId);
          await wait(i * 1500);
        }
      }
    },
    [poll, settle, show],
  );

  const pay = useCallback(
    async (item) => {
      if (running.current) return;
      running.current = true;
      show('preparing');
      try {
        const [Razorpay, { checkout }] = await Promise.all([loadRazorpay(), post(STORE_ORDERS, item)]);
        const { orderId } = checkout;
        pending.save(userId, orderId);
        show('paying');
        const { response, failure } = await openRazorpay(Razorpay, checkout);
        if (response) {
          await verify(orderId, response);
          return;
        }
        // Closed. The server asks Razorpay: a UPI payment can still finish after the window is closed.
        const closed = (failure && failure.reason) || TEXT.cancelled;
        try {
          const { payment } = await post(STORE_ORDER_ATTEMPTS(orderId), { outcome: failure ? 'failed' : 'dismissed', ...(failure || {}) });
          if (!settle(payment, closed)) await poll(orderId);
        } catch {
          show('failed', closed); // unknown: kept as pending, checked on the next visit
        }
      } catch (e) {
        show('failed', e.status == null && !(e instanceof TypeError) ? e.message : storeErrorText(e, TEXT.start));
      } finally {
        running.current = false;
      }
    },
    [poll, settle, show, userId, verify],
  );

  // An order left open by an earlier visit.
  useEffect(() => {
    live.current = true;
    const orderId = pending.read(userId);
    if (orderId) {
      get(STORE_ORDER(orderId))
        .then(({ payment }) => {
          if (!live.current || running.current) return undefined;
          if (payment.paid) return settle(payment);
          if (payment.status === 'processing') return poll(orderId);
          return pending.clear();
        })
        .catch((e) => !unknown(e) && pending.clear());
    }
    return () => {
      live.current = false;
    };
  }, [poll, settle, userId]);

  // Leaving while the order is being made or checked would lose the answer.
  const { step } = state;
  useEffect(() => {
    if (step !== 'preparing' && step !== 'verifying') return undefined;
    const warn = (e) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [step]);

  const reset = useCallback(() => show('idle'), [show]);
  return { ...state, busy: CHECKOUT_BUSY.includes(step), pay, reset };
}
