import { useEffect, useRef } from 'react';

// Small menu at a screen point (x, y). items: [{ key, label, icon, disabled, title }] and '|' for a
// separator. Picking an item, Esc, scrolling or a click outside closes it.
export function ContextMenu({ x, y, items, onPick, onClose }) {
  const ref = useRef(null);
  useEffect(() => {
    const outside = (e) => ref.current && !ref.current.contains(e.target) && onClose();
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('mousedown', outside);
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onClose, true);
    ref.current?.querySelector('button:not(:disabled)')?.focus();
    return () => {
      document.removeEventListener('mousedown', outside);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onClose, true);
    };
  }, [onClose]);
  // keep the menu on screen
  const left = Math.min(x, window.innerWidth - 200);
  const top = Math.min(y, window.innerHeight - 40 * items.length);
  return (
    <div className="bl-menu" role="menu" ref={ref} style={{ left, top }}>
      {items.map((it, i) =>
        it === '|' ? (
          <div key={`sep${i}`} className="bl-menu-sep" role="separator" />
        ) : (
          <button key={it.key} type="button" role="menuitem" className="bl-menu-item" disabled={it.disabled} title={it.title} onClick={() => onPick(it.key)}>
            {it.icon && <i className={`bi ${it.icon}`} aria-hidden />}
            {it.label}
          </button>
        )
      )}
    </div>
  );
}
