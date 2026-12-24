import { LinkText } from '../../../../components/index.js';

// First / previous / next / last through the section's transactions, View History and
// View Remit Image (not built yet, shown as text) and Expand All / Collapse All.
export function TxDetailNav({ index, count, onGo, showRemit, allOpen, onExpandAll, text }) {
  const steps = [
    { icon: 'bi-skip-start-fill', to: 0, label: text.firstTx, off: index === 0 },
    { icon: 'bi-caret-left-fill', to: index - 1, label: text.prevTx, off: index === 0 },
    { icon: 'bi-caret-right-fill', to: index + 1, label: text.nextTx, off: index >= count - 1 },
    { icon: 'bi-skip-end-fill', to: count - 1, label: text.lastTx, off: index >= count - 1 },
  ];
  return (
    <div className="bl-txd-nav">
      <span className="bl-txd-steps">
        {steps.map((s) => (
          <button key={s.label} type="button" className="bl-icon-btn" disabled={s.off} onClick={() => onGo(s.to)} aria-label={s.label} title={s.label}>
            <i className={`bi ${s.icon}`} aria-hidden />
          </button>
        ))}
      </span>
      <LinkText title={text.actionNotBuilt}>{text.viewHistory}</LinkText>
      {showRemit && <LinkText title={text.actionNotBuilt}>{text.viewRemitImage}</LinkText>}
      <button type="button" className="bl-btn small bl-txd-expand" onClick={onExpandAll}>
        <i className={`bi ${allOpen ? 'bi-chevron-double-up' : 'bi-chevron-double-down'}`} aria-hidden /> {allOpen ? text.collapseAll : text.expandAll}
      </button>
    </div>
  );
}
