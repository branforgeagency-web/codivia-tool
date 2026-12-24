import { LinkText, StatusMark, date, fill } from '../../../../../components/index.js';
import { statusOf } from '../../bucketModel.js';
import { OverviewCard } from './OverviewCard.jsx';

// Claim status, invoice, accepted / received dates, payer, and days left to appeal.
export function BucketOverviewCard({ card, bucket, meta }) {
  const t = meta.text;
  const o = bucket.overview || {};
  const row = bucket.rows?.[0] || {};
  const st = statusOf(meta, row.status);
  const received = o.received && [fill(t.receivedOn, { date: date(o.received) }), o.channel && fill(t.channel, { channel: o.channel })].filter(Boolean).join(' ');
  const sent = [o.accepted && fill(t.acceptedOn, { date: date(o.accepted) }), received].filter(Boolean).join(' | ');
  return (
    <OverviewCard card={card} meta={meta}>
      <div className="bl-ovb">
        {o.variance && <StatusMark icon="bi-x-circle-fill" label={o.variance} tone="bad" />}
        <div className="bl-ovb-text">
          <div>{o.title || st.label}</div>
          {row.invoice && <LinkText external>{fill(t.invoiceLink, { invoice: row.invoice })}</LinkText>}
          {sent && <div className="bl-muted">{sent}</div>}
          {o.payerLine && <div>{o.payerLine}</div>}
        </div>
      </div>
      {o.appealDays != null && (
        <>
          <div className="bl-subhead">{t.deadlines}</div>
          <div>{fill(t.daysToAppeal, { n: o.appealDays })}</div>
        </>
      )}
    </OverviewCard>
  );
}
