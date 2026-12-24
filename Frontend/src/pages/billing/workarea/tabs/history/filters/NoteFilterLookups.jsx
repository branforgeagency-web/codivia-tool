import { LookupList } from '../../../../components/index.js';

// Note Filter: one lookup list per config lookup (note types, users); empty = no limit.
export function NoteFilterLookups({ draft, onChange, options, meta }) {
  const t = meta.acctHistory.text;
  return (
    <div className="bl-ah-lookups">
      {meta.acctNoteLookups.map((l) => (
        <LookupList
          key={l.key}
          label={l.label}
          values={draft.lookups[l.key] || []}
          options={options[l.key] || []}
          onChange={(values) => onChange({ ...draft, lookups: { ...draft.lookups, [l.key]: values } })}
          labels={{ search: t.lookupSearch, remove: t.lookupRemove }}
        />
      ))}
    </div>
  );
}
