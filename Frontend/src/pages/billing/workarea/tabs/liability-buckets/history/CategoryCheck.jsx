import { CheckOption } from '../../../../components/index.js';
import { categoryState, typesOf, withTypes } from './historyModel.js';

// Box of one event category: ticks / unticks all its event types; half ticked when only some are on.
export function CategoryCheck({ category, filter, onChange, meta }) {
  const state = categoryState(meta, category.key, filter.types);
  return (
    <CheckOption
      label={category.label}
      checked={state === 'on'}
      mixed={state === 'mixed'}
      onChange={() => onChange({ ...filter, types: withTypes(filter.types, typesOf(meta, category.key), state !== 'on') })}
    />
  );
}
