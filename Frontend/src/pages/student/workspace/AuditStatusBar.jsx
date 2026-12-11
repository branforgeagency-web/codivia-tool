/* CODIVIA workspace — where a submitted chart stands in the audit, and what the student can do:
   Submit to Audit (not sent yet) and Correct my coding (take it back from the audit; Submit then becomes
   "Continue audit") only when switched on in STUDENT_AUDIT_ACTIONS.bar (off now), Redo (new attempt; the
   old one stays in the history). Shown above the workspace
   once the chart is submitted. State, rules and wording come from chart.auditFlow (backend
   utils/auditState.js, config/auditors.js STUDENT_AUDIT_STATES / STUDENT_AUDIT_ACTIONS).
   Styles: .asb in styles/auditor.css */
import { useState } from 'react';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog.jsx';
import { useSingleFlight } from '../../../hooks/useSingleFlight.js';
import { errorText } from '../../../utils/apiError.js';

// extra: more buttons at the front of the row (e.g. the AI analysis history).
export function AuditStatusBar({ flow, onRequestAudit, onPause, onRedo, toast, panel, extra }) {
  const [confirm, setConfirm] = useState(null); // 'pause' | 'redo'
  const [run, busy] = useSingleFlight();
  if (!flow || !flow.state || !flow.can || !flow.buttons) return null;
  const { state, can, buttons: B } = flow;
  const text = can.lockReason || state.hint;
  const sendable = state.key === 'notSent';
  const fail = (fallback) => (e) => {
    throw new Error(errorText(e, fallback));
  };

  return (
    <div className="asb" role="status">
      <span className={'dc-badge ' + state.tone}>{state.label}</span>
      <span className="asb-text">{text}</span>
      <div className="asb-btns">
        {extra}
        {panel && B.panel && (
          <button
            type="button"
            className={'btn' + (panel.open ? ' primary' : '')}
            aria-pressed={panel.open}
            title={B.panel.hint}
            onClick={panel.onToggle}
          >
            <i className="bi bi-layout-sidebar-reverse" aria-hidden="true" /> {B.panel.label}
            {panel.count > 0 && <span className="asb-count">{panel.count}</span>}
          </button>
        )}
        {B.bar && B.bar.sendToAudit && sendable && flow.hasAuditor && (
          <button
            type="button"
            className="btn primary"
            disabled={busy}
            onClick={() =>
              run(() =>
                onRequestAudit().catch((e) =>
                  toast(errorText(e, 'Could not send the chart to audit. Please try again.')),
                ),
              )
            }
          >
            <i className="bi bi-clipboard-check" aria-hidden="true" />{' '}
            {busy ? 'Sending…' : flow.actions.audit.label}
          </button>
        )}
        {B.bar && B.bar.correct && can.canPause && (
          <button
            type="button"
            className="btn"
            title={B.pause.hint}
            onClick={() => setConfirm('pause')}
          >
            <i className="bi bi-pencil-square" aria-hidden="true" /> {B.pause.label}
          </button>
        )}
        {
          <button
            type="button"
            className="btn"
            disabled={!can.canRedo}
            title={can.canRedo ? B.redo.title : can.busyReason || ''}
            onClick={() => setConfirm('redo')}
          >
            <i className="bi bi-arrow-counterclockwise" aria-hidden="true" /> {B.redo.label}
          </button>
        }
      </div>
      {confirm === 'pause' && (
        <ConfirmDialog
          title={B.pause.label}
          tone="warn"
          warning={B.pause.confirm}
          confirmLabel={B.pause.label}
          busyLabel="Working…"
          onConfirm={() =>
            onPause().catch(fail('Could not take the chart back. Please try again.'))
          }
          onClose={() => setConfirm(null)}
        />
      )}
      {confirm === 'redo' && (
        <ConfirmDialog
          title={B.redo.title}
          tone="warn"
          warning={B.redo.confirm}
          confirmLabel={B.redo.label}
          busyLabel={B.redo.busy}
          onConfirm={() =>
            onRedo().catch(fail('Could not start the chart again. Please try again.'))
          }
          onClose={() => setConfirm(null)}
        />
      )}
    </div>
  );
}
