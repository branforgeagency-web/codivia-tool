import { Money, SectionCard, fill } from '../../../components/index.js';

// Claim Summary: the claim's state (big mark), total charges, invoice line and mailing address.
export function ClaimSummaryCard({ claim, meta }) {
  const c = meta.claimEdit;
  const t = c.text;
  const s = claim.state || {};
  return (
    <SectionCard tone={c.cards.summary.tone} icon={c.cards.summary.icon} title={c.cards.summary.label} aside={<span>{claim.bucketType}</span>}>
      <div className="bl-ce-sum">
        <div className="bl-ce-sum-left">
          <div className={`bl-ce-stamp tone-${s.tone}`}>
            <i className={`bi ${s.icon}`} aria-hidden />
            <span>{s.label}</span>
          </div>
          <div className="bl-ce-total" data-ce-key="totalCharges">
            <span className="bl-muted">
              <i className="bi bi-cash-stack" aria-hidden /> {t.totalCharges}
            </span>
            <b>
              <Money value={claim.totalCharges} />
            </b>
          </div>
        </div>
        <div className="bl-ce-sum-right">
          <div data-ce-key="invoice">
            <b className="bl-ce-inv">{fill(t.invoiceLine, { invoice: claim.invoice })}</b>
            <span className="bl-muted"> | {claim.formCode} | TOB {claim.tob}</span>
          </div>
          <div>{[claim.payer, claim.plan].filter(Boolean).join(' | ')}</div>
          {claim.claimClass && <div data-ce-key="claimClass">{fill(t.claimClass, { value: claim.claimClass })}</div>}
          {!!claim.mailing.length && (
            <div className="bl-ce-mail">
              <span className="bl-muted">
                <i className="bi bi-geo-alt-fill" aria-hidden /> {t.mailingAddress}
              </span>
              {claim.mailing.map((l) => (
                <div key={l}>{l}</div>
              ))}
            </div>
          )}
        </div>
      </div>
    </SectionCard>
  );
}
