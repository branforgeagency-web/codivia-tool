/* CODIVIA platform — modal dialog shell: header (icon/avatar, title, subtitle, close), scrolling body,
 * fixed footer. Closes on Esc and on a click outside the card.
 *
 * <Modal title="Manage access" subtitle="STU-00001" icon={<span className="md-avatar">AS</span>}
 *        size="lg" onClose={close} footer={<button…/>}>
 *   …body…
 * </Modal>
 *
 * No onClose = it can only be left through its own buttons (no ✕, Esc or outside click).
 * side: a full-height panel on the right; the page behind cannot scroll. Add inPage to keep it under the header.
 * inPage: covers only the page area; the header and sidebar stay clear and usable.
 * size: md (560px) | lg (760px) | xl (920px). closeButton={false} hides the ✕ (Esc / outside click still close).
 * Styles: .md-* in styles/refinements.css
 */
import { useEffect, useId } from 'react';
import { createPortal } from 'react-dom';

export function Modal({ title, subtitle, icon, size = 'md', onClose, footer, closeButton = true, inPage = false, side = false, children }) {
  const titleId = useId();
  useEffect(() => {
    const onKey = (ev) => ev.key === 'Escape' && onClose && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    const page = side && document.querySelector('.dashboard-layout .main');
    if (!page) return undefined;
    // Keeps the scrollbar's space, so the page does not jump sideways.
    const lock = page.scrollHeight > page.clientHeight ? ['md-lock', 'keep-bar'] : ['md-lock'];
    page.classList.add(...lock);
    return () => page.classList.remove(...lock);
  }, [side]);

  const dialog = (
    <div className={'md-overlay' + (inPage ? ' in-page' : '') + (side ? ' side' : '')} onMouseDown={(ev) => ev.target === ev.currentTarget && onClose && onClose()}>
      <div className={'md-card ' + size} role="dialog" aria-modal={!inPage} aria-labelledby={titleId}>
        <header className="md-head">
          {icon}
          <div className="md-title">
            <h2 id={titleId}>{title}</h2>
            {subtitle && <span>{subtitle}</span>}
          </div>
          {closeButton && onClose && (
            <button type="button" className="md-close" onClick={onClose} aria-label="Close">
              <i className="bi bi-x-lg" aria-hidden="true" />
            </button>
          )}
        </header>
        <div className="md-body">{children}</div>
        {footer && <footer className="md-foot">{footer}</footer>}
      </div>
    </div>
  );
  const shell = inPage && document.querySelector('.dashboard-layout .shell');
  return shell ? createPortal(dialog, shell) : dialog;
}

// Initials avatar for a person, e.g. "Vikram Iyer" -> "VI".
export function Avatar({ name }) {
  const text =
    String(name || '')
      .split(/[\s@._-]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join('') || '?';
  return (
    <span className="md-avatar" aria-hidden="true">
      {text}
    </span>
  );
}
