import { useEffect, useRef } from 'react';

// Scrolls to the claim value picked in Search Claim Values (an element with data-ce-key) and
// marks it for a moment. Returns the ref for the tab's container.
export function useFocusMark(focus) {
  const box = useRef(null);
  useEffect(() => {
    if (!focus || !box.current) return undefined;
    const el = box.current.querySelector(`[data-ce-key="${focus.key}"]`);
    if (!el) return undefined;
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    el.classList.add('bl-ce-mark');
    const id = setTimeout(() => el.classList.remove('bl-ce-mark'), 1800);
    return () => clearTimeout(id);
  }, [focus]);
  return box;
}
