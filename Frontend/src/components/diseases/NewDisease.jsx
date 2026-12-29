import { useState } from 'react';
import { useSingleFlight } from '../../hooks/useSingleFlight.js';
import { post } from '../../services/apiHelper.js';
import { ADMIN_DISEASES, ADMIN_SYSTEMS } from '../../services/endpoints.js';
import { errorText } from '../../utils/apiError.js';
import './diseases.css';

// ---- Name box with its buttons. Not a <form>: on the Upload page it sits inside other fields.
// onSave(name) may reject; the message shows under the box. children: more fields, beside the name. ----
export function DiseaseNameBox({ initial = '', word = 'disease', placeholder, label, saveLabel, busyLabel, maxLength = 80, onSave, onCancel, autoFocus = true, children }) {
  const [name, setName] = useState(initial);
  const [error, setError] = useState('');
  const [run, busy] = useSingleFlight();
  const value = name.trim();
  const save = () =>
    value &&
    run(async () => {
      setError('');
      try {
        await onSave(value);
        setName('');
      } catch (e) {
        setError(errorText(e, `Could not save the ${word}. Please try again.`));
      }
    });
  return (
    <div className="dz-new">
      <input
        value={name}
        maxLength={maxLength}
        autoFocus={autoFocus}
        aria-label={label}
        aria-invalid={error ? true : undefined}
        placeholder={placeholder}
        disabled={busy}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            save();
          } else if (e.key === 'Escape' && onCancel) {
            e.stopPropagation();
            onCancel();
          }
        }}
      />
      {children}
      <button type="button" className="dc-action" disabled={busy || !value} onClick={save}>
        {busy ? busyLabel : saveLabel}
      </button>
      {onCancel && (
        <button type="button" className="sc-ghost" disabled={busy} onClick={onCancel}>
          Cancel
        </button>
      )}
      {error && (
        <p className="dz-err" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

// Creates a system in a department. onCreated({ id, name, dept })
export function NewSystem({ dept, limits, onCreated, onCancel, autoFocus }) {
  return (
    <DiseaseNameBox
      label="New system name"
      word="system"
      placeholder="New system name"
      saveLabel="Create"
      busyLabel="Creating…"
      maxLength={limits && limits.name}
      autoFocus={autoFocus}
      onCancel={onCancel}
      onSave={async (name) => onCreated(await post(ADMIN_SYSTEMS, { dept, name }))}
    />
  );
}

// Creates a disease in one of a department's systems (system: its id, 'none' = General).
export function NewDisease({ dept, system, limits, onCreated, onCancel, autoFocus }) {
  return (
    <DiseaseNameBox
      label="New disease name"
      placeholder="New disease name"
      saveLabel="Create"
      busyLabel="Creating…"
      maxLength={limits && limits.name}
      autoFocus={autoFocus}
      onCancel={onCancel}
      onSave={async (name) => onCreated(await post(ADMIN_DISEASES, { dept, name, system }))}
    />
  );
}
