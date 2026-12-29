// ---- Disease list. diseases: [{ key, name, count? }] from the API; the server puts its "all" choice first.
// value '' = nothing chosen yet, the same as the first choice. Hidden while there is nothing to choose between ----
export function DiseaseSelect({ diseases = [], value, onChange, ...rest }) {
  if (diseases.length < 2 && !value) return null;
  return (
    <select aria-label="Disease" {...rest} value={value || (diseases[0] || {}).key} onChange={(e) => onChange(e.target.value)}>
      {diseases.map((d) => (
        <option key={d.key} value={d.key}>
          {d.name + (d.count === undefined ? '' : ' (' + d.count.toLocaleString() + ')')}
        </option>
      ))}
    </select>
  );
}
