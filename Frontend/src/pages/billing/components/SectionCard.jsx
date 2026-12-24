import { useState } from 'react';

// Card with a coloured left line and a pill title (bucket cards, overview cards, detail sections).
// tone = colour name from the billing config; collapsible adds the chevron in the header
// (labels = { collapse, expand } for screen readers, from meta.text.aria).
// Open state is the card's own, or controlled with `open` + `onToggle` (e.g. an "Expand All").
export function SectionCard({ tone = 'slate', icon, title, aside, collapsible = false, labels = {}, open: openProp, onToggle, initiallyOpen = true, className = '', children }) {
  const [ownOpen, setOwnOpen] = useState(initiallyOpen);
  const controlled = openProp !== undefined;
  const open = controlled ? openProp : ownOpen;
  const toggle = () => (controlled ? onToggle?.() : setOwnOpen((o) => !o));
  return (
    <section className={`bl-card tone-${tone} ${className}`}>
      <header className="bl-card-head">
        <span className="bl-pill">
          {icon && <i className={`bi ${icon}`} aria-hidden />}
          {title}
        </span>
        <span className="bl-card-aside">
          {aside}
          {collapsible && (
            <button type="button" className="bl-icon-btn" onClick={toggle} aria-expanded={open} aria-label={open ? labels.collapse : labels.expand}>
              <i className={`bi ${open ? 'bi-chevron-double-up' : 'bi-chevron-double-down'}`} aria-hidden />
            </button>
          )}
        </span>
      </header>
      {open && <div className="bl-card-body">{children}</div>}
    </section>
  );
}
