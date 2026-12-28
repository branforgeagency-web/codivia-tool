import { useCallback, useEffect, useState } from 'react';

// Chart IDs in the Buy Charts cart, kept per student in this browser. Only IDs: price, state and
// anything that changed since come from the server (POST /store/cart).
const keyOf = (userId) => `codivia_cart_${userId}`;

const read = (userId) => {
  try {
    const ids = JSON.parse(localStorage.getItem(keyOf(userId)) || '[]');
    return Array.isArray(ids) ? ids.filter((id) => typeof id === 'string') : [];
  } catch {
    return [];
  }
};

export function useCart(userId) {
  const [ids, setIds] = useState(() => read(userId));

  useEffect(() => {
    try {
      localStorage.setItem(keyOf(userId), JSON.stringify(ids));
    } catch {
      /* private mode: the cart lasts until the page is closed */
    }
  }, [ids, userId]);

  // Changed in another tab.
  useEffect(() => {
    const onStorage = (e) => e.key === keyOf(userId) && setIds(read(userId));
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [userId]);

  const add = useCallback((id) => setIds((cur) => (cur.includes(id) ? cur : [...cur, id])), []);
  const remove = useCallback((gone) => setIds((cur) => cur.filter((id) => ![].concat(gone).includes(id))), []);
  const clear = useCallback(() => setIds([]), []);
  return { ids, add, remove, clear };
}
