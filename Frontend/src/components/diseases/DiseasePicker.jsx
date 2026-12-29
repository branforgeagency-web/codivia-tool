import { useState } from 'react';
import { useSingleFlight } from '../../hooks/useSingleFlight.js';
import { post } from '../../services/apiHelper.js';
import { ADMIN_DISEASES } from '../../services/endpoints.js';
import { errorText } from '../../utils/apiError.js';
import { NewDisease, NewSystem } from './NewDisease.jsx';

const STARTER = 'starter'; // the department's "General" disease, not created yet

// ---- Upload page: one list with a "+ New" button that swaps to a name box ----
function Picker({
  label,
  ready,
  error,
  value,
  onChange,
  options,
  empty,
  onRetry,
  canAdd = true,
  addForm,
  selectProps,
}) {
  const [adding, setAdding] = useState(false);
  if (adding && canAdd) return addForm(() => setAdding(false));
  return (
    <div style={{ display: 'flex', gap: 8 }}>
      <select
        {...selectProps}
        aria-label={label}
        value={ready ? value : ''}
        disabled={!ready || !canAdd}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">{!ready ? (error ? 'Could not load' : 'Loading…') : empty}</option>
        {ready &&
          options.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
      </select>
      <button
        type="button"
        className="sc-ghost"
        style={{ whiteSpace: 'nowrap' }}
        disabled={!error && !canAdd}
        onClick={error ? onRetry : () => setAdding(true)}
      >
        {error ? 'Try again' : '+ New'}
      </button>
    </div>
  );
}

// The chart's system: only narrows the disease list. diseases: useDiseases(dept) · value: system id or ''
export function SystemPicker({ dept, diseases, value, onChange, selectProps }) {
  const { data, error, reload } = diseases;
  return (
    <Picker
      key={dept}
      label="System"
      ready={!!data}
      error={error}
      value={value}
      onChange={onChange}
      options={data ? data.systems : []}
      empty={data && data.systems.length ? 'Choose…' : 'None yet: create one'}
      onRetry={reload}
      selectProps={selectProps}
      addForm={(close) => (
        <NewSystem
          dept={dept}
          limits={data && data.systemLimits}
          onCancel={close}
          onCreated={(s) => {
            close();
            reload();
            onChange(s.id);
          }}
        />
      )}
    />
  );
}

// The chart's disease, inside the chosen system. value: disease id or ''
export function DiseasePicker({ dept, system, diseases, value, onChange, required, selectProps }) {
  const { data, error, reload } = diseases;
  const [createError, setCreateError] = useState('');
  const [run, creating] = useSingleFlight();
  const starter = data && data.starter && data.starter.system === system ? data.starter : null;
  const options = data ? data.results.filter((d) => d.system === system) : [];
  if (starter) options.push({ id: STARTER, name: starter.name });
  const choose = (id) => {
    setCreateError('');
    if (id !== STARTER) return onChange(id);
    return run(async () => {
      try {
        const created = await post(ADMIN_DISEASES, { dept, name: starter.name, system });
        onChange(created.id);
      } catch (e) {
        setCreateError(errorText(e, 'Could not choose this disease. Please try again.'));
      }
      reload();
    });
  };
  return (
    <>
      <Picker
        key={dept + system}
        label="Disease"
        ready={!!data && !creating}
        error={error}
        value={value}
        onChange={choose}
        options={options}
        canAdd={!!system}
        empty={
          !system
            ? 'Choose the system first'
            : !required
              ? 'None (General)'
              : options.length
                ? 'Choose…'
                : 'None yet: create one'
        }
        onRetry={reload}
        selectProps={selectProps}
        addForm={(close) => (
          <NewDisease
            dept={dept}
            system={system}
            limits={data && data.limits}
            onCancel={close}
            onCreated={(d) => {
              close();
              reload();
              onChange(d.id);
            }}
          />
        )}
      />
      {createError && (
        <p className="dz-err" role="alert">
          {createError}
        </p>
      )}
    </>
  );
}
