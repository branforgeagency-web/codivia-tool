import { date } from '../../components/index.js';
import { PatientCard } from './PatientCard.jsx';
import { SideBalances } from './SideBalances.jsx';
import { SideBlock } from './SideBlock.jsx';
import { SideCoverages } from './SideCoverages.jsx';
import { SideEncounter } from './SideEncounter.jsx';
import { SideFlag } from './SideFlag.jsx';

// Left patient / account banner of the workarea. Shows only what the account holds.
export function AccountSidebar({ account, meta }) {
  const t = meta.text;
  return (
    <aside className="bl-side" aria-label={t.aria.account}>
      <PatientCard account={account} text={t} />
      <SideEncounter encounter={account.encounter} />
      <SideBalances account={account} parts={meta.sideBalances} text={t} />
      <SideCoverages coverages={account.coverages} title={t.coverages} />
      {account.guarantor?.name && (
        <SideBlock title={t.guarantor}>
          <div className="bl-side-line">
            {account.guarantor.name}
            {account.guarantor.id ? ` [${account.guarantor.id}]` : ''}
          </div>
        </SideBlock>
      )}
      {account.notifDate && (
        <SideBlock title={t.notifDate}>
          <div className="bl-side-line strong">{date(account.notifDate)}</div>
        </SideBlock>
      )}
      {account.flags?.map((f) => (
        <SideFlag key={f._id || f.label} flag={f} />
      ))}
      {account.encounter?.dischargeDept && (
        <SideBlock title={t.dischargeDept}>
          <div className="bl-side-line">{account.encounter.dischargeDept}</div>
        </SideBlock>
      )}
    </aside>
  );
}
