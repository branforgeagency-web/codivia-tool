// Search field with icon and clear button; Esc clears.
export function SearchBox({ value, onChange, placeholder, maxLength, clearLabel }) {
  return (
    <div className="bl-search" role="search">
      <i className="bi bi-search" aria-hidden />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => e.key === 'Escape' && onChange('')}
        placeholder={placeholder}
        maxLength={maxLength}
        aria-label={placeholder}
      />
      {value && (
        <button type="button" className="bl-search-clear" onClick={() => onChange('')} aria-label={clearLabel}>
          <i className="bi bi-x-lg" aria-hidden />
        </button>
      )}
    </div>
  );
}
