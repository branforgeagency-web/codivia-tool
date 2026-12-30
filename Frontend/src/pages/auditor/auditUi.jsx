/* CODIVIA — small pieces shared by the auditor pages. Labels come from the server:
   audit statuses from GET /audits/meta (useAuditMeta), work types from GET /reference/work-queue (useReference). */
import { useAuditMeta } from '../../hooks/useAuditMeta.js';
import { useReference, workTypeInfo } from '../../hooks/useReference.js';
import { accTone } from '../../utils/progress.js';

export const fmtDate = (v) => (v ? new Date(v).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '—');

// Readable name of a chart's work type (code, review, denial, drg …).
export function useWorkTypeLabel() {
  const { ref } = useReference();
  return (key) => (key ? workTypeInfo(ref, key).label : '');
}

// "78%" or "78% → 85%" once an audit adjusted it; tone by the official score.
export function ScorePill({ row }) {
  const adjusted = row.status === 'completed' && row.finalAccuracy != null && row.finalAccuracy !== row.autoAccuracy;
  const shown = row.status === 'completed' && row.finalAccuracy != null ? row.finalAccuracy : row.autoAccuracy;
  // No automatic score: the chart has no answer key and no AI analysis has scored it.
  if (shown == null) return <span className="muted" title="No automatic score: the auditor sets it">Not scored</span>;
  if (row.autoAccuracy == null)
    return (
      <span className={'au-score acc-' + accTone(shown)} title="Score set by the auditor">
        {shown}%
      </span>
    );
  return (
    <span className={'au-score acc-' + accTone(shown)} title={adjusted ? `Auto ${row.autoAccuracy}% · audited ${row.finalAccuracy}%` : `Auto score ${row.autoAccuracy}%`}>
      {adjusted ? (
        <>
          <s>{row.autoAccuracy}%</s> → {row.finalAccuracy}%
        </>
      ) : (
        shown + '%'
      )}
    </span>
  );
}

// `appeal`: the student's appeal status on a completed audit (open / answered), labels from meta.appeal.
// paused: the student is correcting it; finalized: verified & completed; round > 1: corrected and sent back.
export function StatusBadge({ status, priority, appeal, paused, finalized, round }) {
  const meta = useAuditMeta();
  const s = ((meta && meta.statuses) || []).find((x) => x.key === status) || { label: status, tone: 'muted' };
  const a = appeal && ((meta && meta.appeal && meta.appeal.statuses) || []).find((x) => x.key === appeal);
  return (
    <span className="au-badges">
      <span className={'dc-badge ' + s.tone}>{s.label}</span>
      {a && <span className={'dc-badge ' + a.tone}>{a.label}</span>}
      {paused && meta && meta.finalize && <span className="dc-badge warn">{meta.finalize.pausedBadge}</span>}
      {finalized && meta && meta.finalize && <span className="dc-badge ok">{meta.finalize.completedBadge}</span>}
      {round > 1 && <span className="dc-badge muted">{((meta && meta.history && meta.history.round) || 'Round') + ' ' + round}</span>}
      {priority && status !== 'completed' && !paused && (
        <span className="dc-badge danger" title={meta ? `Automatic score below ${meta.priorityBelow}%` : ''}>
          Priority
        </span>
      )}
    </span>
  );
}
