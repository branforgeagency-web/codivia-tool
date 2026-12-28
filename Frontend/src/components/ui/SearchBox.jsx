// Search field of the admin lists. Styles: .ad-search
export function SearchBox({ value, onChange, placeholder, label }) {
  return (
    <label className="ad-search">
      <svg viewBox="0 0 24 24" width={16} height={16} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden={true}>
        <path d="M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3" />
      </svg>
      <span className="sr-only">{label}</span>
      <input type="search" value={value} onChange={(ev) => onChange(ev.target.value)} placeholder={placeholder} />
    </label>
  );
}
