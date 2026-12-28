import { Modal } from '../ui/Modal.jsx';
import { formatDate } from './PurchaseTable.jsx';
import './purchases.css';

// ---- The packs behind one department's charts, in a panel on the right (eye button on My Charts).
// packs: the same shape as PackStrip. ----

const rowsOf = (p) => {
  const picks = p.mode === 'picks';
  return [
    ['Charts in the package', p.chartCount],
    picks && ['Chosen so far', `${p.available} of ${p.chartCount}`],
    picks && ['In this department', p.inDept],
    !picks && p.available != null && ['Ready', `${p.available} of ${p.chartCount}`],
    p.levelLabel && ['Difficulty', p.levelLabel],
    p.state === 'refunded' ? ['Refunded on', formatDate(p.refundedAt)] : [p.state === 'expired' ? 'Ended on' : 'Access until', p.expiresAt ? formatDate(p.expiresAt) : 'No expiry'],
    p.state === 'active' && p.daysLeft != null && ['Days left', p.daysLeft],
  ].filter(Boolean);
};

export function PackDetails({ packs, deptName, onClose }) {
  return (
    <Modal side inPage title="Package details" subtitle={deptName} onClose={onClose}>
      <ul className="pu-details">
        {packs.map((p) => (
          <li key={p.id} className={p.state}>
            <header>
              <i className="bi bi-bag-check" aria-hidden="true" />
              <b>{p.name || 'Package'}</b>
              <span className={'dc-badge ' + p.tone}>{p.label}</span>
            </header>
            <dl>
              {rowsOf(p).map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
