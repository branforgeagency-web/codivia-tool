// Not used since 2026-12-24 (Code Search bar is no longer sticky, user's choice); kept for reuse.
// true while a sticky bar is stuck: watches a zero-height marker placed just before the bar. When the
// marker scrolls past the top of the scrolling area (minus its top padding, where the bar sticks),
// the bar is stuck. No IntersectionObserver (old browsers, tests) → never stuck, plain sticky.
import { useEffect, useState } from 'react';

const scrollParent = (el) => {
  for (let p = el && el.parentElement; p && p !== document.body; p = p.parentElement) {
    const o = getComputedStyle(p).overflowY;
    if (o === 'auto' || o === 'scroll') return p;
  }
  return null;
};

export function useStuck(markerRef, enabled = true) {
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    const el = markerRef.current;
    if (!enabled || !el || typeof IntersectionObserver === 'undefined') {
      setStuck(false);
      return undefined;
    }
    const root = scrollParent(el);
    const pad = root ? parseFloat(getComputedStyle(root).paddingTop) || 0 : 0;
    const io = new IntersectionObserver(
      ([e]) => {
        const top = e.rootBounds ? e.rootBounds.top : 0;
        setStuck(!e.isIntersecting && e.boundingClientRect.top < top + 1);
      },
      { root, rootMargin: `-${Math.round(pad) + 1}px 0px 0px 0px`, threshold: 0 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [markerRef, enabled]);
  return stuck;
}
