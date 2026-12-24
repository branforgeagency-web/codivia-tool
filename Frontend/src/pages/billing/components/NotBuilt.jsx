// Shown by a tab that is listed in the config but not built yet.
export function NotBuilt({ title, text }) {
  return (
    <div className="bl-notbuilt">
      <i className="bi bi-cone-striped" aria-hidden />
      <strong>{title}</strong>
      <span>{text}</span>
    </div>
  );
}
