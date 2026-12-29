/* CODIVIA platform — admin view of one student: name, ID, email, status, progress ring,
 * completed / allocated / accuracy / departments, allocated department ranges, and the
 * "View performance" and "Manage access" actions. Same look as AdminDeptCard (.dc-* styles).
 * Props: student (a GET /admin/students card: { uid, id, name, email, status, progress: { worked, allocated, avg },
 *        departments: [{ key, name, start, end, assigned, bought, worked, complete }], balance: { total, picked, left, free } }),
 *        onPerf(student), onAllocate(student),
 *        onEdit(student) / onToggleStatus(student) — optional, show the pencil / disable-enable buttons.
 *        student.accountStatus 'disabled' dims the card and shows the Disabled badge.
 * Styles: .dc-* and .sc-* in styles/refinements.css
 */
import { accTone } from '../../utils/progress.js';
import { ProgressRing } from '../ui/ProgressRing.jsx';

const MAX_DEPT_CHIPS = 3;

const initials = (name) =>
  String(name || '')
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('') || '?';

// Student status, used for the badge and the page filters.
export const STUDENT_STATUS = Object.freeze({
  active: { label: 'Active', tone: 'ok' },
  idle: { label: 'Not started', tone: 'warn' },
  unallocated: { label: 'Unallocated', tone: 'muted' },
  error: { label: 'Progress unreadable', tone: 'danger' },
  disabled: { label: 'Disabled', tone: 'danger' },
});

// One chip per allocated department: "Cardiology · 1–50 · 12/50", or with a level
// "Cardiology · Beginner 1–20 · 3/20", or a disease "Cardiology · Heart Failure · 1–5 · 0/5"; charts the student bought: "Cardiology · 5 bought · 3/5".
const levelText = (level) => (level && level !== 'all' ? level.charAt(0).toUpperCase() + level.slice(1) + ' ' : '');
function deptChips(student) {
  return (student.departments || []).map((d) => ({
    dk: d.key,
    text: [d.name, d.start != null && d.diseaseName, d.start != null && levelText(d.level) + d.start + '–' + d.end, d.free > 0 && d.free + ' free', d.bought > 0 && d.bought + ' bought', d.worked + '/' + d.assigned]
      .filter(Boolean)
      .join(' · '),
    complete: d.complete,
  }));
}

export function StudentCard({ student, onPerf, onAllocate, onEdit, onToggleStatus }) {
  const { progress, status } = student;
  const isDisabled = student.accountStatus === 'disabled';
  const badge = STUDENT_STATUS[status] || STUDENT_STATUS.idle;
  const chips = deptChips(student);
  const shown = chips.slice(0, MAX_DEPT_CHIPS);
  const hidden = chips.slice(MAX_DEPT_CHIPS);
  const done = progress.allocated ? Math.min(100, Math.round((progress.worked / progress.allocated) * 100)) : null;

  return (
    <article className={'dc-card sc-card ' + (isDisabled ? 'is-disabled' : 'is-enabled')}>
      <div className="dc-top">
        <span className="sc-avatar" aria-hidden="true">
          {initials(student.name)}
        </span>
        <div className="dc-title">
          <h3 title={student.name}>{student.name}</h3>
          <span className="dc-meta" title={student.email}>
            {student.id + (student.email ? ' · ' + student.email : '')}
          </span>
          {(student.phone || student.organization) && (
            <span className="dc-meta" title={[student.phone, student.organization].filter(Boolean).join(' · ')}>
              {[student.phone, student.organization].filter(Boolean).join(' · ')}
            </span>
          )}
        </div>
        <span className={'dc-badge ' + badge.tone}>{badge.label}</span>
        {(onEdit || onToggleStatus) && (
          <span className="sc-tools">
            {onEdit && (
              <button type="button" className="sc-icon" onClick={() => onEdit(student)} title="Edit student" aria-label={'Edit ' + student.name}>
                <i className="bi bi-pencil" aria-hidden="true" />
              </button>
            )}
            {onToggleStatus &&
              (isDisabled ? (
                <button type="button" className="sc-icon sc-status enable" onClick={() => onToggleStatus(student)} title="Enable account" aria-label={'Enable ' + student.name}>
                  <i className="bi bi-person-check" aria-hidden="true" />
                </button>
              ) : (
                <button type="button" className="sc-icon sc-status disable" onClick={() => onToggleStatus(student)} title="Disable account" aria-label={'Disable ' + student.name}>
                  <i className="bi bi-person-slash" aria-hidden="true" />
                </button>
              ))}
          </span>
        )}
      </div>

      {status === 'error' ? (
        <p className="sc-error">
          This student's progress could not be read ({student.progressError}). Their charts and allocation are
          unaffected; try Refresh.
        </p>
      ) : (
        <div className="dc-metrics">
          <ProgressRing value={done} tone="brand" size={72} stroke={7} label="done" />
          <dl className="dc-stats">
            <div>
              <dt>Completed</dt>
              <dd>{progress.worked.toLocaleString()}</dd>
            </div>
            <div>
              <dt>Allocated</dt>
              <dd>{progress.allocated.toLocaleString()}</dd>
            </div>
            <div>
              <dt>Accuracy</dt>
              <dd className={progress.avg == null ? '' : 'acc-' + accTone(progress.avg)}>
                {progress.avg == null ? '—' : progress.avg + '%'}
              </dd>
            </div>
            <div>
              <dt>Departments</dt>
              <dd>{chips.length}</dd>
            </div>
          </dl>
        </div>
      )}

      <div className="sc-depts">
        {student.balance && student.balance.total > 0 && (
          <span className="sc-chip">{`${[student.balance.free > 0 && 'Free ' + student.balance.free, student.balance.total > student.balance.free && 'Bought ' + (student.balance.total - student.balance.free)].filter(Boolean).join(' · ')} · chosen ${student.balance.picked} · left ${student.balance.left}`}</span>
        )}
        {chips.length === 0 ? (
          <span className="sc-none">{student.balance && student.balance.total > 0 ? 'No charts chosen yet.' : 'No departments allocated yet.'}</span>
        ) : (
          <>
            {shown.map((c) => (
              <span key={c.dk} className={'sc-chip' + (c.complete ? ' done' : '')}>
                {c.text}
              </span>
            ))}
            {hidden.length > 0 && (
              <span className="sc-chip more" title={hidden.map((c) => c.text).join('\n')}>
                {'+' + hidden.length + ' more'}
              </span>
            )}
          </>
        )}
      </div>

      <div className="dc-foot sc-foot">
        <button type="button" className="sc-ghost" onClick={() => onPerf(student)}>
          View performance
        </button>
        <button type="button" className="dc-action" onClick={() => onAllocate(student)}>
          Manage access <span aria-hidden="true">→</span>
        </button>
      </div>
    </article>
  );
}
