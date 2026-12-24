import { CheckOption } from '../../../../components/index.js';
import { typesOf, withTypes } from './historyModel.js';

// Event types of one category, each with its own box.
export function EventTypeGroup({ category, filter, onChange, meta }) {
  return (
    <div className="bl-hf-group">
      <span className="bl-field-label">{category.label}</span>
      {typesOf(meta, category.key).map((k) => (
        <CheckOption key={k} label={meta.historyTypes[k].label} checked={filter.types.has(k)} onChange={(on) => onChange({ ...filter, types: withTypes(filter.types, [k], on) })} />
      ))}
    </div>
  );
}
