import { LinkText, time } from '../../../../../components/index.js';
import { HistoryFacts } from './HistoryFacts.jsx';

// One history event; click to show its detail line, amount and the bucket after it.
export function HistoryEvent({ event: e, open, onToggle, meta }) {
  const hasFacts = meta.historyFacts.some((f) => e[f.key] !== null && e[f.key] !== undefined && e[f.key] !== '');
  return (
    <div className="bl-hist-ev">
      <button type="button" className="bl-hist-row" onClick={onToggle} aria-expanded={open}>
        <span className="bl-hist-time">{time(e.at)}</span>
        <i className={`bi ${e.icon || 'bi-dot'} bl-hist-ic`} aria-hidden />
        <span className="bl-hist-name">
          {e.link ? <LinkText external>{e.event}</LinkText> : <b>{e.event}</b>}
          {!open && e.detail && <span className="bl-hist-detail">{e.detail}</span>}
        </span>
        <span className="bl-hist-user">{e.user}</span>
        <i className={`bi ${open ? 'bi-chevron-up' : 'bi-chevron-down'}`} aria-hidden />
      </button>
      {open && (e.detail || hasFacts) && (
        <div className="bl-hist-more">
          {e.detail}
          {hasFacts && <HistoryFacts event={e} meta={meta} />}
        </div>
      )}
    </div>
  );
}
