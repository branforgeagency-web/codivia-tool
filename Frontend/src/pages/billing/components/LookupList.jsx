import { useId, useRef, useState } from 'react';

// Numbered list of picked values with a lookup row at the end (type or pick from `options`,
// Enter adds it). Used by filters such as "Account Note Type" or "Users". Empty list = no limit.
export function LookupList({ label, values, options = [], onChange, labels = {} }) {
  const [text, setText] = useState('');
  const input = useRef(null);
  const listId = useId();
  const left = options.filter((o) => !values.includes(o));
  const add = (v) => {
    const value = v.trim();
    if (value && !values.includes(value)) onChange([...values, value]);
    setText('');
  };
  return (
    <div className="bl-lookup">
      <div className="bl-lookup-head">{label}</div>
      <ol className="bl-lookup-rows">
        {values.map((v) => (
          <li key={v}>
            <span className="bl-lookup-val">{v}</span>
            <button type="button" className="bl-icon-btn" onClick={() => onChange(values.filter((x) => x !== v))} aria-label={`${labels.remove} ${v}`}>
              <i className="bi bi-x" aria-hidden />
            </button>
          </li>
        ))}
        <li>
          <input
            ref={input}
            className="bl-lookup-input"
            list={listId}
            value={text}
            aria-label={label}
            placeholder={labels.search}
            onChange={(e) => (left.includes(e.target.value) ? add(e.target.value) : setText(e.target.value))}
            onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), add(text))}
          />
          <button type="button" className="bl-icon-btn" onClick={() => input.current?.focus()} aria-label={labels.search} title={labels.search}>
            <i className="bi bi-search" aria-hidden />
          </button>
          <datalist id={listId}>
            {left.map((o) => (
              <option key={o} value={o} />
            ))}
          </datalist>
        </li>
      </ol>
    </div>
  );
}
