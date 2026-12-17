// One titled section of the account sidebar.
export function SideBlock({ title, children }) {
  return (
    <div className="bl-side-block">
      {title && <div className="bl-side-title">{title}</div>}
      {children}
    </div>
  );
}
