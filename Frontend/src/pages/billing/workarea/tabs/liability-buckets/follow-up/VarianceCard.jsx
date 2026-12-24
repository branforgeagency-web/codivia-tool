import { LinkText, Money, date, fill } from '../../../../components/index.js';
import { followUpStatusOf } from '../bucketModel.js';

// One variance in the Follow-up list; click to select it.
export function VarianceCard({ followUp: f, selected, onSelect, meta }) {
  const t = meta.text;
  const st = followUpStatusOf(meta, f.status);
  return (
    <button type="button" className={`bl-var ${selected ? 'selected' : ''} ${st.open ? '' : 'closed'}`} onClick={() => onSelect(f._id)} aria-pressed={selected}>
      <span className={`bl-var-box ${selected ? 'on' : ''}`} aria-hidden>
        {selected && <i className="bi bi-check" />}
      </span>
      <span className="bl-var-main">
        <span className="bl-var-top">
          <LinkText tone={st.open ? 'alert' : ''}>{f.kind}</LinkText>
          <span className="bl-muted">
            {t.varAmt}: <Money value={f.amount} />
          </span>
        </span>
        <span className="bl-muted">
          {t.owningArea}: {f.owningArea || t.dash}
        </span>
        {f.created && <span className="bl-muted">{st.open ? fill(t.createdOnShort, { date: date(f.created) }) : st.label}</span>}
      </span>
    </button>
  );
}
