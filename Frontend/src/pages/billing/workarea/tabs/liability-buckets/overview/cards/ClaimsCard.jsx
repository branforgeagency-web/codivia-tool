import { KvLine, LinkText, Money, date, fill } from '../../../../../components/index.js';
import { OverviewCard } from './OverviewCard.jsx';

// The bucket's claim: invoice, form, type of bill, billed amount, claim class, other invoices.
export function ClaimsCard({ card, bucket, meta }) {
  const t = meta.text;
  const row = bucket.rows?.[0] || {};
  const line = [row.form, bucket.tob && `TOB ${bucket.tob}`].filter(Boolean).join(' | ');
  return (
    <OverviewCard card={card} meta={meta}>
      <div className="bl-split">
        <div>
          {row.invoice ? <LinkText external>{fill(t.invoiceLink, { invoice: row.invoice })}</LinkText> : <span className="bl-muted">{t.none}</span>}
          {line && <span> | {line}</span>}
          {bucket.overview?.accepted && <div className="bl-muted">{fill(t.acceptedOn, { date: date(bucket.overview.accepted) })}</div>}
        </div>
        <div className="bl-split-right">
          <KvLine label={`${t.billedAmt}:`} right>
            <Money value={row.charges} />
          </KvLine>
          {bucket.claimClass && (
            <KvLine label={`${t.claimClass}:`} right>
              {bucket.claimClass}
            </KvLine>
          )}
        </div>
      </div>
      {!!bucket.associatedInvoices?.length && (
        <>
          <div className="bl-subhead">{t.associatedInvoices}</div>
          {bucket.associatedInvoices.map((n) => (
            <div key={n}>{n}</div>
          ))}
        </>
      )}
    </OverviewCard>
  );
}
