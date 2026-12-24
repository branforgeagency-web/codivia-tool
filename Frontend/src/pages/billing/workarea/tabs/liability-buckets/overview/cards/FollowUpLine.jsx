import { KvLine, LinkText, Money, date, fill } from '../../../../../components/index.js';
import { followUpStatusOf } from '../../bucketModel.js';

// One open variance in the Open Follow-Ups card.
export function FollowUpLine({ followUp: f, meta }) {
  const t = meta.text;
  const st = followUpStatusOf(meta, f.status);
  return (
    <div className="bl-split">
      <div>
        <LinkText external>{f.kind}</LinkText>
        {f.created && <div className="bl-muted">{fill(t.statusCreated, { status: st.label, date: date(f.created) })}</div>}
      </div>
      <div className="bl-split-right">
        <KvLine label={`${t.varianceAmt}:`} right>
          <Money value={f.amount} />
        </KvLine>
        {f.appealDays != null && (
          <KvLine label={`${t.daysAppealLabel}:`} right>
            {f.appealDays}
          </KvLine>
        )}
      </div>
    </div>
  );
}
