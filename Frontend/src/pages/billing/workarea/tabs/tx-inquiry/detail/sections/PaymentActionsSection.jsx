import { DetailSection } from './DetailSection.jsx';

// Posting actions the payment triggered ("1-Not Allowed Adjustment", "7-Allowance Discrepancy")
// and what each one did, worked out by the server from the remittance and the contract.
export function PaymentActionsSection({ tx, meta, ...frame }) {
  const t = meta.text;
  const actions = tx.detail?.actions || [];
  return (
    <DetailSection meta={meta} {...frame}>
      {!actions.length ? (
        <span className="bl-muted">{t.noActions}</span>
      ) : (
        <div className="bl-txd-actions">
          <span className="bl-field-label">{t.actionsPerformed}</span>
          <span className="bl-field-label">{t.actionResult}</span>
          {actions.map((a) => [
            <span key={`${a.code}l`}>
              {a.code}-{a.label}
            </span>,
            <span key={`${a.code}r`} className="bl-muted">
              {a.result}
            </span>,
          ])}
        </div>
      )}
    </DetailSection>
  );
}
