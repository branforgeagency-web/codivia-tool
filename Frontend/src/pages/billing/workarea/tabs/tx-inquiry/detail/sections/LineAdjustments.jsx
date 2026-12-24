import { Money } from '../../../../../components/index.js';

// Opened service line: each 835 adjustment (group + reason code, its meaning, amount) and the
// remark codes with their meaning (meta.carc / meta.rarc).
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
          <span>
            {meta.remitGroups[a.group]}
            {meta.carc?.[a.code] && <span className="bl-muted"> - {meta.carc[a.code]}</span>}
          </span>
          <Money value={a.amount} />
        </div>
      ))}
      {!!line.remarks?.length && (
        <>
          <div className="bl-subhead">{t.remarkCodes}</div>
          {line.remarks.map((r) => (
            <div key={r} className="bl-txd-mini wide">
              <b>{r}</b>
              <span className="bl-muted">{meta.rarc?.[r] || ''}</span>
            </div>
          ))}
        </>
      )}
    </div>
  );
}
