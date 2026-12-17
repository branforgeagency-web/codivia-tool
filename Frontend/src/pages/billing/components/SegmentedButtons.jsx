// Row of choice buttons (e.g. charges "Group by"). Items with `more: true` go into a dropdown
// named `moreLabel` at the end, which shows the picked one when it is from there.
export function SegmentedButtons({ label, items, value, onChange, moreLabel }) {
  const main = items.filter((i) => !i.more);
  const more = items.filter((i) => i.more);
  const pickedMore = more.find((i) => i.key === value);
  return (
    <div className="bl-seg" role="group" aria-label={label}>
      {label && <span className="bl-seg-label">{label}</span>}
      {main.map((i) => (
        <button key={i.key} type="button" className={`bl-seg-btn ${i.key === value ? 'on' : ''}`} aria-pressed={i.key === value} onClick={() => onChange(i.key)}>
          {i.label}
        </button>
      ))}
      {!!more.length && (
        <select className={`bl-seg-more ${pickedMore ? 'on' : ''}`} value={pickedMore ? value : ''} onChange={(e) => e.target.value && onChange(e.target.value)} aria-label={moreLabel}>
          <option value="">{moreLabel}</option>
          {more.map((i) => (
            <option key={i.key} value={i.key}>
              {i.label}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}
