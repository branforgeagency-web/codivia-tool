/* Renders one AI answer. The prompt (backend config/aiReview.js) decides the shape, so nothing here
   knows field names: JSON objects become titled sections, lists become bullet lists or cards, plain
   text keeps its paragraphs / headings / bullets. Styles: aiReview.css (.aix-res*). */

const MAX_DEPTH = 5;

// "missedCodes" / "missed_codes" → "Missed codes"
const labelOf = (key) => {
  const s = String(key)
    .replace(/[_-]+/g, ' ')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .trim()
    .toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
};
const isPlain = (v) => v == null || ['string', 'number', 'boolean'].includes(typeof v);
const plainText = (v) => (v == null ? '—' : typeof v === 'boolean' ? (v ? 'Yes' : 'No') : String(v));

// **bold** inside a line of text.
function Inline({ text }) {
  return String(text)
    .split(/(\*\*[^*]+\*\*)/g)
    .map((part, i) => (part.startsWith('**') && part.endsWith('**') ? <strong key={i}>{part.slice(2, -2)}</strong> : part));
}

// Plain-text answer: "# heading", "- bullet" / "1. step", blank-line paragraphs.
export function AiText({ text }) {
  const blocks = [];
  let list = null;
  String(text || '')
    .split(/\r?\n/)
    .forEach((raw) => {
      const line = raw.trim();
      const bullet = line.match(/^(?:[-*•]|\d+[.)])\s+(.*)$/);
      if (bullet) {
        if (!list) blocks.push((list = { type: 'ul', items: [] }));
        list.items.push(bullet[1]);
        return;
      }
      list = null;
      if (!line) return;
      const head = line.match(/^#{1,6}\s+(.*)$/);
      blocks.push(head ? { type: 'h', text: head[1] } : { type: 'p', text: line });
    });
  return (
    <div className="aix-res-text">
      {blocks.map((b, i) =>
        b.type === 'h' ? (
          <h4 key={i}>
            <Inline text={b.text} />
          </h4>
        ) : b.type === 'ul' ? (
          <ul key={i}>
            {b.items.map((it, j) => (
              <li key={j}>
                <Inline text={it} />
              </li>
            ))}
          </ul>
        ) : (
          <p key={i}>
            <Inline text={b.text} />
          </p>
        ),
      )}
    </div>
  );
}

function Value({ value, depth }) {
  if (isPlain(value)) return typeof value === 'string' && value.includes('\n') ? <AiText text={value} /> : <span>{plainText(value)}</span>;
  if (depth > MAX_DEPTH) return <code>{JSON.stringify(value)}</code>;
  if (Array.isArray(value)) {
    if (!value.length) return <span className="aix-muted">—</span>;
    if (value.every(isPlain))
      return (
        <ul className="aix-res-list">
          {value.map((v, i) => (
            <li key={i}>
              <Inline text={plainText(v)} />
            </li>
          ))}
        </ul>
      );
    return (
      <div className="aix-res-cards">
        {value.map((v, i) => (
          <div className="aix-res-card" key={i}>
            <Value value={v} depth={depth + 1} />
          </div>
        ))}
      </div>
    );
  }
  // Object: short plain fields as a key/value table, the rest as sub-sections.
  const entries = Object.entries(value);
  const flat = entries.filter(([, v]) => isPlain(v) && String(v ?? '').length <= 160);
  const rest = entries.filter((e) => !flat.includes(e));
  return (
    <>
      {flat.length > 0 && (
        <dl className="aix-res-kv">
          {flat.map(([k, v]) => (
            <div key={k}>
              <dt>{labelOf(k)}</dt>
              <dd>
                <Inline text={plainText(v)} />
              </dd>
            </div>
          ))}
        </dl>
      )}
      {rest.map(([k, v]) => (
        <section className="aix-res-sub" key={k}>
          <h5>{labelOf(k)}</h5>
          <Value value={v} depth={depth + 1} />
        </section>
      ))}
    </>
  );
}

// Top level: each key of the JSON answer is its own section; text answers are shown as text.
export function AiResult({ run }) {
  if (!run) return null;
  const data = run.data;
  if (data && typeof data === 'object' && !Array.isArray(data)) {
    return (
      <div className="aix-res">
        {Object.entries(data).map(([k, v]) => (
          <section className="aix-res-sec" key={k}>
            <h4>{labelOf(k)}</h4>
            <Value value={v} depth={1} />
          </section>
        ))}
      </div>
    );
  }
  if (data) {
    return (
      <div className="aix-res">
        <Value value={data} depth={1} />
      </div>
    );
  }
  return (
    <div className="aix-res">
      <AiText text={run.text} />
    </div>
  );
}
