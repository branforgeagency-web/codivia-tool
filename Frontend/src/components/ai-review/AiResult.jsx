/* Renders one AI answer. The prompt (backend config/aiReview.js) decides the shape, so nothing here
   knows field names: JSON objects become titled sections, lists of records become cards or tables,
   plain text keeps its paragraphs / headings / bullets. `view` (AI_REVIEW_VIEW, from the API) only
   tunes it: summary card paths, hidden keys, section order, card lists, chip colours and labels.
   Styles: aiReview.css (.aix-res*, .aix-sum*). */

const MAX_DEPTH = 5;
const LONG = 90; // longer text values get their own row instead of a key/value cell

// "missedCodes" / "missed_codes" → "Missed codes"
const autoLabel = (key) => {
  const s = String(key)
    .replace(/[_-]+/g, ' ')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .trim()
    .toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
};
const isPlain = (v) => v == null || ['string', 'number', 'boolean'].includes(typeof v);
const plainText = (v) => (v == null ? '—' : typeof v === 'boolean' ? (v ? 'Yes' : 'No') : String(v));
// Chip text: code-like values (dx_missed) read as words (Dx missed).
const chipText = (v) => (typeof v === 'string' && v.includes('_') ? autoLabel(v) : plainText(v));
const isEmpty = (v) =>
  v == null || v === '' || (Array.isArray(v) ? v.every(isEmpty) : typeof v === 'object' ? Object.values(v).every(isEmpty) : false);
export const getPath = (obj, path) => String(path || '').split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
const keyOf = (path) => String(path).split('.').pop();

// One rendering context per answer: labels, hidden paths, chip tones from `view`.
const ctxOf = (view = {}) => {
  const hidden = new Set(view.hidden || []);
  const chips = view.chips || {};
  return {
    label: (k) => (view.labels || {})[k] || autoLabel(k),
    hidden: (path) => hidden.has(path),
    cards: new Set(view.cards || []),
    // tone for a chip field's value; null = not a chip (or a value the map leaves out).
    tone: (key, v) => {
      const map = chips[key];
      if (!map || v == null || v === '' || typeof v === 'object') return null;
      if (!Object.keys(map).length) return 'neutral';
      return map[String(v)] || null;
    },
    isChip: (key) => Boolean(chips[key]),
  };
};

// **bold** inside a line of text.
function Inline({ text }) {
  return String(text)
    .split(/(\*\*[^*]+\*\*)/g)
    .map((part, i) => (part.startsWith('**') && part.endsWith('**') ? <strong key={i}>{part.slice(2, -2)}</strong> : part));
}

function Chip({ tone, children }) {
  return <span className={'aix-chip ' + (tone || 'neutral')}>{children}</span>;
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

// A plain value: a chip when the view says so, else text.
function Plain({ k, value, ctx }) {
  const tone = ctx.tone(k, value);
  if (tone) return <Chip tone={tone}>{chipText(value)}</Chip>;
  if (typeof value === 'string' && value.includes('\n')) return <AiText text={value} />;
  return <Inline text={plainText(value)} />;
}

// Visible fields of a record, split into short (grid), long text (own rows) and nested.
const fieldsOf = (obj, path, ctx) => {
  const out = { chips: [], short: [], long: [], nested: [] };
  Object.entries(obj).forEach(([k, v]) => {
    const p = path ? path + '.' + k : k;
    if (ctx.hidden(p) || isEmpty(v)) return;
    if (isPlain(v)) {
      if (ctx.isChip(k)) {
        if (ctx.tone(k, v)) out.chips.push([k, v]);
      } else if (String(v).length > LONG || String(v).includes('\n')) out.long.push([k, v]);
      else out.short.push([k, v]);
    } else if (Array.isArray(v) && v.every(isPlain) && v.join(', ').length <= LONG) out.short.push([k, v.join(', ')]);
    else out.nested.push([k, v, p]);
  });
  return out;
};

function Record({ value, path, depth, ctx, card }) {
  const f = fieldsOf(value, path, ctx);
  return (
    <>
      {card && f.chips.length > 0 && (
        <div className="aix-chips">
          {f.chips.map(([k, v]) => (
            <Chip key={k} tone={ctx.tone(k, v)}>
              {typeof v === 'boolean' ? ctx.label(k) : chipText(v)}
            </Chip>
          ))}
        </div>
      )}
      {(f.short.length > 0 || (!card && f.chips.length > 0)) && (
        <dl className="aix-res-kv">
          {!card &&
            f.chips.map(([k, v]) => (
              <div key={k}>
                <dt>{ctx.label(k)}</dt>
                <dd>
                  <Plain k={k} value={v} ctx={ctx} />
                </dd>
              </div>
            ))}
          {f.short.map(([k, v]) => (
            <div key={k}>
              <dt>{ctx.label(k)}</dt>
              <dd>
                <Plain k={k} value={v} ctx={ctx} />
              </dd>
            </div>
          ))}
        </dl>
      )}
      {f.long.map(([k, v]) => (
        <div className="aix-res-long" key={k}>
          <span>{ctx.label(k)}</span>
          <Plain k={k} value={v} ctx={ctx} />
        </div>
      ))}
      {f.nested.map(([k, v, p]) => (
        <section className="aix-res-sub" key={k}>
          <h5>{ctx.label(k)}</h5>
          <Value value={v} path={p} depth={depth + 1} ctx={ctx} />
        </section>
      ))}
    </>
  );
}

// Records with only short plain fields read best as a table.
const tableable = (list) =>
  list.length > 0 && list.every((r) => r && typeof r === 'object' && !Array.isArray(r) && Object.values(r).every((v) => isPlain(v) || (Array.isArray(v) && v.every(isPlain))));

function Table({ list, path, ctx }) {
  const cols = [...new Set(list.flatMap((r) => Object.keys(r)))].filter((k) => !ctx.hidden(path + '.' + k) && list.some((r) => !isEmpty(r[k])));
  return (
    <div className="aix-table-wrap">
      <table className="aix-table">
        <thead>
          <tr>
            {cols.map((c) => (
              <th key={c}>{ctx.label(c)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {list.map((r, i) => (
            <tr key={i}>
              {cols.map((c) => (
                <td key={c}>{Array.isArray(r[c]) ? r[c].join(', ') : isEmpty(r[c]) ? '' : <Plain k={c} value={r[c]} ctx={ctx} />}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Value({ value, path, depth, ctx }) {
  if (isPlain(value)) return <Plain k={keyOf(path)} value={value} ctx={ctx} />;
  if (depth > MAX_DEPTH) return <code>{JSON.stringify(value)}</code>;
  if (Array.isArray(value)) {
    const list = value.filter((v) => !isEmpty(v));
    if (!list.length) return null;
    if (list.every(isPlain)) {
      if (ctx.isChip(keyOf(path)))
        return (
          <div className="aix-chips">
            {list.map((v, i) => (
              <Chip key={i} tone={ctx.tone(keyOf(path), v)}>
                {chipText(v)}
              </Chip>
            ))}
          </div>
        );
      return (
        <ul className="aix-res-list">
          {list.map((v, i) => (
            <li key={i}>
              <Inline text={plainText(v)} />
            </li>
          ))}
        </ul>
      );
    }
    if (!ctx.cards.has(path) && tableable(list)) return <Table list={list} path={path} ctx={ctx} />;
    return (
      <div className="aix-res-cards">
        {list.map((v, i) => (
          <div className="aix-res-card" key={i}>
            {isPlain(v) ? <Plain k={keyOf(path)} value={v} ctx={ctx} /> : <Record value={v} path={path} depth={depth} ctx={ctx} card />}
          </div>
        ))}
      </div>
    );
  }
  return <Record value={value} path={path} depth={depth} ctx={ctx} />;
}

// Score card at the top, from the paths in view.summary. Nothing when the answer has no score.
function Summary({ data, view, ctx }) {
  const s = view.summary || {};
  const score = Number(getPath(data, s.score));
  if (!s.score || !Number.isFinite(score)) return null;
  const result = getPath(data, s.result);
  const pass = getPath(data, s.passMark);
  const counts = getPath(data, s.counts);
  const text = getPath(data, s.text);
  const tone = ctx.tone(keyOf(s.result || ''), result) || (pass != null ? (score >= pass ? 'ok' : 'bad') : 'neutral');
  const pct = Math.max(0, Math.min(100, score));
  return (
    <section className={'aix-sum ' + tone}>
      <div className="aix-sum-ring" style={{ '--p': pct }}>
        <span>{Math.round(score * 10) / 10}%</span>
      </div>
      <div className="aix-sum-main">
        <div className="aix-chips">
          {result != null && result !== '' && <Chip tone={tone}>{plainText(result)}</Chip>}
          {(s.chips || []).map((p) => {
            const v = getPath(data, p);
            if (isEmpty(v)) return null;
            return (
              <Chip key={p} tone={ctx.tone(keyOf(p), v) || 'neutral'}>
                {ctx.label(keyOf(p))} {chipText(v)}
              </Chip>
            );
          })}
          {pass != null && <span className="aix-sum-pass">{String(s.passMarkLabel || '{n}').replace('{n}', pass)}</span>}
          {counts &&
            typeof counts === 'object' &&
            Object.entries(counts).map(([k, n]) => (
              <Chip key={k} tone={Number(n) ? ctx.tone('severity', k) || 'neutral' : 'muted'}>
                {n} {ctx.label(k)}
              </Chip>
            ))}
        </div>
        {!isEmpty(text) && (
          <div className="aix-sum-text">
            <Plain k={keyOf(s.text)} value={text} ctx={ctx} />
          </div>
        )}
      </div>
    </section>
  );
}

// Top level: summary card, then each key of the JSON answer as its own section (view.order first).
export function AiResult({ run, view }) {
  if (!run) return null;
  const data = run.data;
  const ctx = ctxOf(view || {});
  if (data && typeof data === 'object' && !Array.isArray(data)) {
    const order = (view && view.order) || [];
    const keys = Object.keys(data).sort((a, b) => {
      const ia = order.indexOf(a);
      const ib = order.indexOf(b);
      return (ia < 0 ? order.length : ia) - (ib < 0 ? order.length : ib);
    });
    return (
      <div className="aix-res">
        <Summary data={data} view={view || {}} ctx={ctx} />
        {keys
          .filter((k) => !ctx.hidden(k) && !isEmpty(data[k]))
          .map((k) => {
            const v = data[k];
            // An object whose only visible fields are hidden (e.g. scoring once the summary took them) is skipped.
            if (v && typeof v === 'object' && !Array.isArray(v) && Object.entries(v).every(([sk, sv]) => ctx.hidden(k + '.' + sk) || isEmpty(sv))) return null;
            return (
              <section className="aix-res-sec" key={k}>
                <h4>
                  {ctx.label(k)}
                  {Array.isArray(v) && v.length > 0 && !v.every(isPlain) && <span className="aix-sec-n">{v.length}</span>}
                </h4>
                <Value value={v} path={k} depth={1} ctx={ctx} />
              </section>
            );
          })}
      </div>
    );
  }
  if (data) {
    return (
      <div className="aix-res">
        <Value value={data} path="" depth={1} ctx={ctx} />
      </div>
    );
  }
  return (
    <div className="aix-res">
      <AiText text={run.text} />
    </div>
  );
}
