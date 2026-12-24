// Scroll an element into view only when it is out of sight (above the top or past the bottom of the
// screen), so clicking around never makes the page jump.
const MENU_ROOM = 0; // px covered at the top (no sticky bar)

export function reveal(el, block = 'nearest') {
  if (!el || typeof el.getBoundingClientRect !== 'function' || typeof el.scrollIntoView !== 'function') return;
  const r = el.getBoundingClientRect();
  const h = window.innerHeight || document.documentElement.clientHeight || 0;
  if (r.top >= MENU_ROOM && r.bottom <= h) return;
  // a new page whose top is still on screen: leave the scroll where it is
  if (block === 'start' && r.top >= 0 && r.top < h) return;
  el.scrollIntoView({ block });
}
