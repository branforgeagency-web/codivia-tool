import { useRef, useState } from 'react';

// Popup card shown while the pointer (or keyboard focus) is on the trigger, placed to its left
// with an arrow pointing at it (like a contract legend). Fixed position, so tables that scroll
// sideways do not clip it. Without `card` the trigger renders alone.
export function HoverCard({ card, width = 400, children }) {
  const ref = useRef(null);
  const [at, setAt] = useState(null);
  if (!card) return children;
  const show = () => {
    const r = ref.current.getBoundingClientRect();
    const left = r.left - width - 12 > 8 ? r.left - width - 12 : r.right + 12;
    setAt({ left, top: Math.max(8, Math.min(r.top - 6, window.innerHeight - 220)), side: left < r.left ? 'left' : 'right' });
  };
  const hide = () => setAt(null);
  return (
    <div ref={ref} className="bl-hover" tabIndex={0} onMouseEnter={show} onMouseLeave={hide} onFocus={show} onBlur={hide}>
      {children}
      {at && (
        <div className={`bl-hovercard ${at.side}`} role="tooltip" style={{ left: at.left, top: at.top, width }}>
          {card}
        </div>
      )}
    </div>
  );
}
