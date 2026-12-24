import { LinkText, Money } from '../../../../../components/index.js';
import { OverviewCard } from './OverviewCard.jsx';

// What the contract says the payer should allow (sum of the claim lines), against what was billed.
export function ExpectedCard({ card, bucket, meta }) {
  const t = meta.text;
  const e = bucket.expected || {};
  return (
    <OverviewCard card={card} meta={meta} aside={<LinkText external>{t.viewReimbursement}</LinkText>}>
      {e.allowed == null ? (
        <div className="bl-muted">{t.none}</div>
      ) : (
        <>
          <div className="bl-exp">
            <div className="bl-exp-main">
              <span className="bl-muted">{t.expectedAllowed}</span>
              <Money value={e.allowed} className="huge" />
            </div>
            <div className="bl-exp-side">
              <span className="bl-muted">{t.billed}</span>
              <Money value={e.billed} />
            </div>
            <div className="bl-exp-side">
              <span className="bl-muted">{t.notAllowed}</span>
              <Money value={e.notAllowed} />
            </div>
          </div>
          {e.contract && (
            <div className="bl-exp-contract">
              {t.contract}: {e.contract}
            </div>
          )}
        </>
      )}
    </OverviewCard>
  );
}
