/* CODIVIA platform — Redux store for the chart store (catalog, cart, checkout). The rest of the app
   keeps its React contexts. The cart is saved per student on every change (listener below). */
import { configureStore, createListenerMiddleware, isAnyOf } from '@reduxjs/toolkit';
import cartReducer, { addToCart, cartRepriced, clearCart, removeFromCart, removeManyFromCart } from './cartSlice.js';
import checkoutReducer from './checkoutSlice.js';
import shopReducer from './shopSlice.js';
import { saveCart } from './cartStorage.js';

const persistCart = createListenerMiddleware();
persistCart.startListening({
  matcher: isAnyOf(addToCart, removeFromCart, removeManyFromCart, cartRepriced, clearCart),
  effect: (_, api) => {
    const { owner, items } = api.getState().cart;
    if (owner) saveCart(owner, items);
  },
});

export const store = configureStore({
  reducer: { shop: shopReducer, cart: cartReducer, checkout: checkoutReducer },
  middleware: (getDefault) => getDefault().prepend(persistCart.middleware),
});
