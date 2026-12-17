import { useState } from 'react';

// Title line that opens / closes the content under it.
export function Expander({ title, children, initiallyOpen = false }) {
  const [open, setOpen] = useState(initiallyOpen);
  return (
    <div className="bl-exp-box">
      <button type="button" className="bl-expander" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <span className="bl-link">{title}</span>
        <i className={`bi ${open ? 'bi-chevron-double-up' : 'bi-chevron-double-down'}`} aria-hidden />
      </button>
      {open && <div className="bl-expander-body">{children}</div>}
    </div>
  );
}
