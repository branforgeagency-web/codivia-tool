// Text that looks like a link. With onClick it is a button; otherwise plain styled text.
export function LinkText({ children, onClick, tone = '', external = false, title }) {
  const body = (
    <>
      {children}
      {external && <i className="bi bi-box-arrow-up-right bl-ext" aria-hidden />}
    </>
  );
  return onClick ? (
    <button type="button" className={`bl-link ${tone}`} onClick={onClick} title={title}>
      {body}
    </button>
  ) : (
    <span className={`bl-link static ${tone}`} title={title}>
      {body}
    </span>
  );
}
