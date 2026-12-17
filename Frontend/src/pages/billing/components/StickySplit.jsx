// Two columns: the left one stays in view (sticky, scrolls on its own when taller than the
// screen) while the right one scrolls with the page. Use wherever a list drives a detail view.
export function StickySplit({ left, children, leftWidth = 250, label }) {
  return (
    <div className="bl-ss" style={{ '--bl-ss-left': `${leftWidth}px` }}>
      <aside className="bl-ss-left" aria-label={label}>
        {left}
      </aside>
      <div className="bl-ss-right">{children}</div>
    </div>
  );
}
