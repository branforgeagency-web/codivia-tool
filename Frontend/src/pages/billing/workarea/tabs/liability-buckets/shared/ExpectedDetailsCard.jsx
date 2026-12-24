import { LinkText, Money, SectionCard, date, fill } from '../../../../components/index.js';
import { ServiceLineTable } from './ServiceLineTable.jsx';

// What the contract expects for this bucket's claim, line by line. Shared by bucket tabs
// (Follow-up now, Reimbursement next). card = { label, icon, tone } from the config.
export function ExpectedDetailsCard({ card, bucket, meta }) {
  const t = meta.text;
  const e = bucket.expected || {};
  const row = bucket.rows?.[0] || {};
  return (
    <SectionCard tone={card.tone} icon={card.icon} title={card.label} collapsible labels={t.aria} className="bl-ov-card">
      <div className="bl-split">
        <div>
          {row.invoice && <div className="bl-strong-line">{fill(t.invoiceForm, { invoice: row.invoice, form: e.form || row.form })}</div>}
          {e.contract && (
            <div className="bl-muted">
              {t.contract}: {e.contract}
            </div>
          )}
          {e.asOf && (
            <div className="bl-muted">
              {t.expectedAsOf}: {date(e.asOf)}
            </div>
          )}
          {row.invoice && <LinkText external>{fill(t.invoiceLink, { invoice: row.invoice })}</LinkText>}
        </div>
        {e.allowed != null && (
          <div className="bl-split-right">
            <span className="bl-muted">{t.expectedAllowedShort}: </span>
            <Money value={e.allowed} strong className="lg" />
          </div>
        )}
      </div>
      <ServiceLineTable lines={e.lines || []} meta={meta} />
    </SectionCard>
  );
}
