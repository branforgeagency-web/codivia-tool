import { Money } from '../../../../../components/index.js';

// Opened remit code: its group meaning and the service lines that carry it.
export function RemitCodeDetail({ code, lines, meta }) {
  const t = meta.text;
  return (
    <div className="bl-txd-more">
      <div className="bl-muted">
        {code.group} = {code.groupLabel}
      </div>
      <div className="bl-subhead first">{t.linesUsing}</div>
      {code.lines.map((i) => {
        const l = lines[i];
        const adj = (l.adjustments || []).filter((a) => a.group === code.group && a.code === code.code).reduce((s, a) => s + a.amount, 0);
        return (
          <div key={i} className="bl-txd-mini">
            <span>{l.revCode}</span>
            <span>{l.hcpcs}</span>
            <Money value={adj} />
          </div>
        );
      })}
    </div>
  );
}
