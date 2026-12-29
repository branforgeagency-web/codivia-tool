/* CODIVIA platform — department card shell: icon, name, optional meta line and badge,
 * any body content, and an optional footer. Build specific department cards on top of it.
 *
 * <DeptCard deptKey="CARDIO" name="Cardiology" meta="CARDIO · Specialty"
 *           badge={{ label: 'Available', tone: 'ok' }} footer={<button…/>}>
 *   …body…
 * </DeptCard>
 *
 * icon: the department's saved icon (used when the key has no built-in icon). tools: buttons on the right (the badge then goes under the name).
 * badge tones: ok | warn | danger | brand | muted. Styles: .dc-* in styles/refinements.css
 */
import { DeptIcon } from './DeptIcon.jsx';

export function DeptCard({ deptKey, icon, name, meta, badge, tools, footer, className = '', children }) {
  const chip = badge && <span className={'dc-badge ' + (badge.tone || 'muted')}>{badge.label}</span>;
  return (
    <article className={'dc-card ' + className}>
      <div className="dc-top">
        <span className="dc-ico" aria-hidden="true">
          <DeptIcon dept={deptKey} icon={icon} />
        </span>
        <div className="dc-title">
          <h3>{name}</h3>
          {meta && <span className="dc-meta">{meta}</span>}
          {tools && chip /* with buttons beside it the badge would cover the name */}
        </div>
        {!tools && chip}
        {tools}
      </div>
      {children}
      {footer && <div className="dc-foot">{footer}</div>}
    </article>
  );
}
