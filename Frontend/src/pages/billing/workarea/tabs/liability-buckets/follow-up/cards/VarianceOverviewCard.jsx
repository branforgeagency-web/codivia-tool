import { Field, LinkText, Money, StatusMark, date, fill } from '../../../../../components/index.js';
import { followUpStatusOf } from '../../bucketModel.js';
import { OverviewCard } from '../../overview/cards/OverviewCard.jsx';

// The selected variance: status, days left to appeal, ownership, payment links, invoice, ICN, dates.
export function VarianceOverviewCard({ card, followUp: f, meta }) {
  const t = meta.text;
  const st = followUpStatusOf(meta, f.status);
  return (
    <OverviewCard
      card={card}
      meta={meta}
      title={fill(card.label, { kind: f.kind })}
      aside={
        <span className="bl-muted">
          {t.varianceAmount}: <Money value={f.amount} strong className="accent" />
        </span>
      }
    >
      <div className="bl-vo">
        <StatusMark icon={st.icon} label={st.label} sub={f.appealDays != null && fill(t.daysToAppealShort, { n: f.appealDays })} tone={st.open ? 'open' : ''} />
        <div className="bl-vo-col">
          <span className="bl-muted">
            {t.currentOwningArea}: {f.owningArea || t.dash}
          </span>
          <span className="bl-muted">
            {t.owningUser}: {f.owningUser || t.dash}
          </span>
          {(f.hasPayment || f.hasRemitImage) && (
            <span>
              {f.hasPayment && <LinkText>{t.payment}</LinkText>}
              {f.hasPayment && f.hasRemitImage && ' | '}
              {f.hasRemitImage && <LinkText external>{t.remittanceImage}</LinkText>}
            </span>
          )}
          {f.created && <span className="bl-muted">{fill(t.createdOn, { date: date(f.created) })}</span>}
        </div>
        <div className="bl-vo-col">
          <Field label={t.invoiceNo} value={f.invoice && <LinkText external>{f.invoice}</LinkText>} fallback={t.dash} />
          <Field label={t.source} value={f.source} fallback={t.dash} />
        </div>
        <div className="bl-vo-col">
          <Field label={t.icn} value={f.icn} fallback={t.dash} />
          <Field label={t.dateReceived} value={f.dateReceived && date(f.dateReceived)} fallback={t.dash} />
        </div>
      </div>
    </OverviewCard>
  );
}
