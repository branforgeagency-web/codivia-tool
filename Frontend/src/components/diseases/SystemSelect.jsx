import { systemOf, systemsIn } from '../../utils/systems.js';

// ---- System list, placed before <DiseaseSelect> with the same diseases / value / onChange. Choosing a system
// sets the value to that whole system; the disease list then shows only its diseases ----
export function SystemSelect({ diseases = [], value, onChange, ...rest }) {
  const systems = systemsIn(diseases);
  if (!systems.length) return null;
  const [all] = diseases;
  return (
    <select aria-label="System" {...rest} value={systemOf(diseases, value) || all.key} onChange={(e) => onChange(e.target.value)}>
      {[{ ...all, name: all.systemName }, ...systems].map((s) => (
        <option key={s.key} value={s.key}>
          {s.name + (s.count === undefined ? '' : ' (' + s.count.toLocaleString() + ')')}
        </option>
      ))}
    </select>
  );
}
