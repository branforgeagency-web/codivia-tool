import { ageOf, initials } from '../../components/index.js';

// Top of the sidebar: initials avatar, name, sex · age · MRN, financial class, account status.
export function PatientCard({ account, text }) {
  const p = account.patient || {};
  const sub = [p.sex, ageOf(p.dob), p.mrn].filter(Boolean).join(' · ');
  return (
    <div className="bl-side-id">
      <div className="bl-avatar" aria-hidden>
        {initials(p.name)}
      </div>
      <strong className="bl-side-name">{p.name}</strong>
      {sub && <span className="bl-side-sub">{sub}</span>}
      {account.finClass && (
        <span className="bl-side-line">
          {text.finClass}: <b>{account.finClass}</b>
        </span>
      )}
      {account.accountStatus && <span className="bl-side-status">{account.accountStatus}</span>}
    </div>
  );
}
