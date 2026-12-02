/* CODIVIA platform — checkout flow as a state machine:
     idle → creating (POST /orders) → paying (Razorpay window) → verifying (POST /orders/:id/verify)
          → paid | pending | failed | cancelled | error
   The browser never decides that a payment succeeded: only the server's verify answer (or the
   order read back later) does. */
import { createSlice } from '@reduxjs/toolkit';
import { get, post } from '../services/apiHelper.js';
import { ORDER, ORDERS, ORDER_EVENTS, ORDER_VERIFY } from '../services/endpoints.js';
import { CheckoutDismissed, openRazorpayCheckout } from '../services/razorpay.js';
import { removeManyFromCart } from './cartSlice.js';
import { selectShopSettings } from './shopSlice.js';

export const CHECKOUT_BUSY = ['creating', 'paying', 'verifying'];

const initialState = { phase: 'idle', order: null, message: '', error: '', details: null };

const checkoutSlice = createSlice({
  name: 'checkout',
  initialState,
  reducers: {
    phaseChanged: (s, a) => ({ ...s, error: '', details: null, ...a.payload }),
    checkoutReset: () => initialState,
  },
});

export const { phaseChanged, checkoutReset } = checkoutSlice.actions;
export const selectCheckout = (state) => state.checkout;

const messageOf = (getState, key) => ((selectShopSettings(getState()) || {}).messages || {})[key] || '';
const report = (orderId, type, reason = '') => post(ORDER_EVENTS(orderId), { type, reason: String(reason).slice(0, 300) }).catch(() => {});
const phaseOf = (order) => (order.status === 'paid' ? 'paid' : order.status === 'failed' ? 'failed' : 'pending');

// The server's answer for an order -> the end phase; a paid order leaves the cart.
const settleWith = (dispatch, { order, message }) => {
  const phase = phaseOf(order);
  if (phase === 'paid') dispatch(removeManyFromCart(order.items.map((i) => i.chart)));
  dispatch(phaseChanged({ phase, order, message }));
};

// Buys these charts: server order → Razorpay → server verification.
export const checkoutCharts = (chartIds) => async (dispatch, getState) => {
  if (CHECKOUT_BUSY.includes(selectCheckout(getState()).phase)) return; // no double submit
  dispatch(phaseChanged({ phase: 'creating', order: null, message: '' }));
  let order = null;
  let paid = false;
  try {
    const created = await post(ORDERS, { charts: chartIds });
    order = created.order;
    dispatch(phaseChanged({ phase: 'paying', order }));
    const response = await openRazorpayCheckout(created.checkout, {
      onAttemptFailed: (e) => report(order.id, 'client_failed', e.description || e.reason || ''),
    });
    paid = true;
    dispatch(phaseChanged({ phase: 'verifying' }));
    settleWith(dispatch, await post(ORDER_VERIFY(order.id), response));
  } catch (err) {
    if (err instanceof CheckoutDismissed) {
      if (order) report(order.id, 'dismissed');
      dispatch(phaseChanged({ phase: 'cancelled', message: messageOf(getState, 'cancelled') }));
    } else if (paid) {
      // Paid at Razorpay but our check did not finish (network, server): never shown as failed —
      // the webhook settles it, and "Check again" reads the order back.
      dispatch(phaseChanged({ phase: 'pending', message: messageOf(getState, 'pending') }));
    } else {
      dispatch(phaseChanged({ phase: 'error', error: err.message || 'Checkout failed.', details: err.details || null }));
    }
  }
};

// "Check again" for a pending order: reads it back from the server.
export const refreshCheckoutOrder = () => async (dispatch, getState) => {
  const { order } = selectCheckout(getState());
  if (!order) return;
  try {
    const fresh = await get(ORDER(order.id));
    settleWith(dispatch, { order: fresh, message: messageOf(getState, phaseOf(fresh)) });
  } catch (err) {
    dispatch(phaseChanged({ error: err.message || 'Could not check the order.' }));
  }
};

export default checkoutSlice.reducer;
