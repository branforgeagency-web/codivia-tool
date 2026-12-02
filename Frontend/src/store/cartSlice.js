/* CODIVIA platform — cart. Items are chart previews ({ id, dept, deptName, difficulty, workType,
   encounterType, amount }); `amount` is for display only — the server prices the cart again. */
import { createSelector, createSlice } from '@reduxjs/toolkit';

const cartSlice = createSlice({
  name: 'cart',
  initialState: { owner: null, items: [] },
  reducers: {
    // The signed-in student's saved cart (store/cartStorage.js).
    cartHydrated: (s, a) => {
      s.owner = a.payload.owner;
      s.items = a.payload.items;
    },
    addToCart: (s, a) => {
      if (!s.items.some((i) => i.id === a.payload.id)) s.items.push(a.payload);
    },
    removeFromCart: (s, a) => {
      s.items = s.items.filter((i) => i.id !== a.payload);
    },
    removeManyFromCart: (s, a) => {
      const drop = new Set(a.payload);
      s.items = s.items.filter((i) => !drop.has(i.id));
    },
    // Server prices replace the stored ones (after a quote).
    cartRepriced: (s, a) => {
      const byId = new Map(a.payload.map((i) => [i.id, i]));
      s.items = s.items.map((i) => (byId.has(i.id) ? { ...i, ...byId.get(i.id) } : i));
    },
    clearCart: (s) => {
      s.items = [];
    },
    cartReset: () => ({ owner: null, items: [] }),
  },
});

export const { cartHydrated, addToCart, removeFromCart, removeManyFromCart, cartRepriced, clearCart, cartReset } = cartSlice.actions;

export const selectCartItems = (state) => state.cart.items;
export const selectCartIds = createSelector(selectCartItems, (items) => items.map((i) => i.id));
export const selectCartCount = (state) => state.cart.items.length;
export default cartSlice.reducer;
