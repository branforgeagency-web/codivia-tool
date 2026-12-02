/* CODIVIA platform — chart store hooks. Components use these, never the store directly.
     useShopCatalog()  catalog + settings (loaded once), money / label helpers
     useCart()         items, count, add / remove / clear, isFull
     useCheckout()     checkout state + start / reset / refresh */
import { useCallback, useEffect, useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { addToCart, clearCart, removeFromCart, selectCartIds, selectCartItems } from '../store/cartSlice.js';
import { CHECKOUT_BUSY, checkoutCharts, checkoutReset, refreshCheckoutOrder, selectCheckout } from '../store/checkoutSlice.js';
import { fetchCatalog, selectShopStatus } from '../store/shopSlice.js';
import { formatMoney } from '../utils/money.js';

export function useShopCatalog() {
  const dispatch = useDispatch();
  const { catalog, status, error } = useSelector(selectShopStatus);
  useEffect(() => {
    dispatch(fetchCatalog());
  }, [dispatch]);
  const settings = catalog ? catalog.settings : null;
  return useMemo(
    () => ({
      catalog,
      settings,
      loading: status === 'loading' || status === 'idle',
      error,
      reload: () => dispatch(fetchCatalog(true)),
      money: (amount) => formatMoney(amount, settings),
      difficultyLabel: (key) => ((catalog && catalog.difficulties.find((d) => d.key === key)) || { label: key }).label,
    }),
    [catalog, settings, status, error, dispatch],
  );
}

export function useCart() {
  const dispatch = useDispatch();
  const items = useSelector(selectCartItems);
  const ids = useSelector(selectCartIds);
  const { settings } = useShopCatalog();
  const max = settings ? settings.maxCartItems : Infinity;
  return useMemo(() => {
    const idSet = new Set(ids);
    return {
      items,
      ids,
      count: items.length,
      has: (id) => idSet.has(id),
      isFull: items.length >= max,
      max,
      add: (item) => items.length < max && dispatch(addToCart(item)),
      remove: (id) => dispatch(removeFromCart(id)),
      clear: () => dispatch(clearCart()),
    };
  }, [items, ids, max, dispatch]);
}

export function useCheckout() {
  const dispatch = useDispatch();
  const state = useSelector(selectCheckout);
  const start = useCallback((chartIds) => dispatch(checkoutCharts(chartIds)), [dispatch]);
  const reset = useCallback(() => dispatch(checkoutReset()), [dispatch]);
  const refresh = useCallback(() => dispatch(refreshCheckoutOrder()), [dispatch]);
  return { ...state, busy: CHECKOUT_BUSY.includes(state.phase), start, reset, refresh };
}
