import { useEffect, useRef } from 'react';

// Window over the workarea with a title bar and a scrolling body. Esc, the × button or a click
// on the backdrop closes it; focus moves into it when it opens.
export function BillingModal({ title, onClose, closeLabel, width = 860, children }) {
  const box = useRef(null);
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    box.current?.focus();
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="bl-modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="bl-modal" role="dialog" aria-modal="true" aria-label={title} style={{ width: `min(${width}px, 96vw)` }} ref={box} tabIndex={-1}>
        <div className="bl-modal-bar">
          <span>{title}</span>
          <button type="button" className="bl-modal-x" onClick={onClose} aria-label={closeLabel}>
            <i className="bi bi-x-lg" aria-hidden />
          </button>
        </div>
        <div className="bl-modal-body">{children}</div>
      </div>
    </div>
  );
}
