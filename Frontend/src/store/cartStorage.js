/* CODIVIA platform — the cart kept on this device, one key per signed-in student. Only chart ids and
   their preview fields are stored: prices are always re-checked by the server before payment. */
const PREFIX = 'cv.cart.';

export function loadCart(owner) {
  try {
    const items = JSON.parse(window.localStorage.getItem(PREFIX + owner) || '[]');
    return Array.isArray(items) ? items.filter((i) => i && typeof i.id === 'string') : [];
  } catch {
    return [];
  }
}

export function saveCart(owner, items) {
  try {
    if (items.length) window.localStorage.setItem(PREFIX + owner, JSON.stringify(items));
    else window.localStorage.removeItem(PREFIX + owner);
  } catch {
    /* storage full or blocked: the cart still works for this visit */
  }
}

export const clearStoredCart = (owner) => saveCart(owner, []);
