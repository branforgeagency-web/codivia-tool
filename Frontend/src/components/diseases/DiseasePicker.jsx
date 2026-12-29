import { useState } from 'react';
import { NewDisease } from './NewDisease.jsx';

// ---- Upload page: the chart's disease. Pick one of the department's diseases or create a new one.
// diseases: useDiseases(dept) · value: disease id or '' · selectProps: style and check marks of the form ----
export function DiseasePicker({ dept, diseases, value, onChange, required, selectProps }) {
  const [adding, setAdding] = useState(''); // the department the name box is open for
  const { data, error, reload } = diseases;
  if (adding && adding === dept)
    return (
      <NewDisease
        dept={dept}
        limits={data && data.limits}
        onCancel={() => setAdding('')}
        onCreated={(d) => {
          setAdding('');
          reload();
          onChange(d.id);
        }}
      />
    );
  return (
    <div style={{ display: 'flex', gap: 8 }}>
      <select {...selectProps} aria-label="Disease" value={data ? value : ''} disabled={!data} onChange={(e) => onChange(e.target.value)}>
        <option value="">{!data ? (error ? 'Could not load' : 'Loading…') : required ? (data.results.length ? 'Choose…' : 'None yet: create one') : 'None (General)'}</option>
        {data &&
          data.results.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
      </select>
      <button type="button" className="sc-ghost" style={{ whiteSpace: 'nowrap' }} onClick={error ? reload : () => setAdding(dept)}>
        {error ? 'Try again' : '+ New'}
      </button>
    </div>
  );
}
