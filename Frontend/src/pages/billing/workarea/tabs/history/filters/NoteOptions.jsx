import { CheckOption, RadioGroup } from '../../../../components/index.js';

// Note Status (Active / Inactive / Both) and the Note Exclusions boxes.
export function NoteOptions({ draft, onChange, meta }) {
  const t = meta.acctHistory.text;
  const toggle = (key, on) =>
    onChange({ ...draft, exclusions: on ? meta.acctNoteExclusions.map((x) => x.key).filter((k) => k === key || draft.exclusions.includes(k)) : draft.exclusions.filter((k) => k !== key) });
  return (
    <div className="bl-ah-noteopts">
      <RadioGroup legend={t.noteStatus} name="ah-note-status" items={meta.acctNoteStatuses} value={draft.status} onChange={(status) => onChange({ ...draft, status })} />
      <fieldset className="bl-box">
        <legend>{t.noteExclusions}</legend>
        <div className="bl-ah-excl">
          {meta.acctNoteExclusions.map((x) => (
            <CheckOption key={x.key} label={x.label} checked={draft.exclusions.includes(x.key)} onChange={(on) => toggle(x.key, on)} />
          ))}
        </div>
      </fieldset>
    </div>
  );
}
