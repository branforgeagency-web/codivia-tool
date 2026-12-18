// Boxed group of radio buttons from config items [{ key, label }].
export function RadioGroup({ legend, name, items, value, onChange }) {
  return (
    <fieldset className="bl-box bl-radios">
      <legend>{legend}</legend>
      {items.map((i) => (
        <label key={i.key} className="bl-check inline">
          <input type="radio" name={name} checked={value === i.key} onChange={() => onChange(i.key)} />
          {i.label}
        </label>
      ))}
    </fieldset>
  );
}
