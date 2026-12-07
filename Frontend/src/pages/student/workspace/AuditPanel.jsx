/* CODIVIA workspace — the student's audit review as a slide-in side panel (findings + appeals,
   then earlier rounds and attempts). Opened from the "Audit review" button in AuditStatusBar;
   closes with ✕ or Esc. No backdrop: the student can keep coding while it is open.
   Wording: chart.auditFlow.buttons.panel (backend config/auditors.js). Styles: .aud-panel in styles/auditor.css */
import { useEffect } from 'react';
import { AuditFeedback } from './AuditFeedback.jsx';
import { AuditHistory } from '../../../components/audit/AuditHistory.jsx';

export function AuditPanel({ open, onClose, audit, flow, onAppeal }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open || !flow) return null;
  const T = (flow.buttons && flow.buttons.panel) || {};

  return (
    <aside className="aud-panel" role="dialog" aria-label={T.title}>
      <header className="aud-panel-head">
        <i className="bi bi-clipboard-check" aria-hidden="true" />
        <div>
          <b>{T.title}</b>
          {T.hint && <small>{T.hint}</small>}
        </div>
        <button type="button" className="aud-panel-x" onClick={onClose} aria-label={T.close} title={T.close}>
          <i className="bi bi-x-lg" aria-hidden="true" />
        </button>
      </header>
      <div className="aud-panel-body">
        {flow.state && (
          <p className="aud-panel-state">
            <span className={'dc-badge ' + flow.state.tone}>{flow.state.label}</span> {flow.state.hint}
          </p>
        )}
        {audit && <AuditFeedback audit={audit} flow={flow} onAppeal={onAppeal} />}
        <AuditHistory
          history={flow.history}
          labels={flow.buttons && flow.buttons.history}
          decisions={flow.appeal && flow.appeal.decisions}
        />
      </div>
    </aside>
  );
}
