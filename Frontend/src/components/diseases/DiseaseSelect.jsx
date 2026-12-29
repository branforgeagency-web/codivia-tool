import { diseasesFor } from '../../utils/systems.js';

// ---- Disease list of the chosen system. diseases: the systems + diseases from the API (utils/systems.js); the
// server puts its "all" choice first. value '' = nothing chosen yet, the same as the first choice.
// Hidden while there is nothing to choose between ----
export function DiseaseSelect({ diseases = [], value, onChange, ...rest }) {
  const choices = diseasesFor(diseases, value);
  if (choices.length < 2 && !value) return null;
  return (
    <select aria-label="Disease" {...rest} value={value || (choices[0] || {}).key} onChange={(e) => onChange(e.target.value)}>
      {choices.map((d) => (
        <option key={d.key} value={d.key}>
          {d.name + (d.count === undefined ? '' : ' (' + d.count.toLocaleString() + ')')}
        </option>
      ))}
    </select>
  );
}
