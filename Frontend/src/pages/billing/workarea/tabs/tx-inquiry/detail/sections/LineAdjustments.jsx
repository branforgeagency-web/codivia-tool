import { Money } from '../../../../../components/index.js';

// Opened service line: each 835 adjustment (group + reason code, meaning, amount) and remark codes.
export function LineAdjustments({ line, meta }) {
  const t = meta.text;
  return (
    <div className="bl-txd-more">
      <div className="bl-subhead first">{t.lineAdjustments}</div>
      {!line.adjustments?.length && <span className="bl-muted">{t.none}</span>}
      {(line.adjustments || []).map((a, i) => (
        <div key={i} className="bl-txd-mini wide">
          <b>
            {a.group}-{a.code}
          </b>
          <span>{meta.remitGroups[a.group]}</span>
          <Money value={a.amount} />
        </div>
      ))}
      {!!line.remarks?.length && (
        <div className="bl-muted">
          {t.remarkCodes}: {line.remarks.join(', ')}
        </div>
      )}
    </div>
  );
}
