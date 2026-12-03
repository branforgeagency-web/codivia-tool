/* CODIVIA Grouper (inpatient): the MS-DRG of the codes on screen, the DRG family with its weights
   (impact meter), what each CC / MCC is worth, and what-if principal diagnoses. Wording comes from
   the chart (`chart.grouper`, backend config/msdrg.js); the result from POST …/group. */

const rw = (w) => (w == null ? '—' : Number(w).toFixed(4));
const days = (n) => (n == null ? '—' : Number(n).toFixed(1));

// Small CC / MCC badge for a diagnosis row (also used by the storyboard).
export function SevBadge({ s }) {
  if (!s) return null;
  return s.counted ? (
    <span
      className={'grp-sev ' + s.label.toLowerCase()}
      title={s.label + (s.hac ? ` · HAC ${s.hac}` : '')}
    >
      {s.label}
    </span>
  ) : (
    <span className="grp-sev off" title={s.reason}>
      {s.label} excluded
    </span>
  );
}

// Left storyboard card.
export function WorkingDrg({ g, busy, info }) {
  if (!info) return null;
  const body = info.hidden ? (
    <div className="kv muted">{info.hiddenNote}</div>
  ) : !g || g.empty ? (
    <div className="kv muted">{busy ? 'Grouping…' : info.needPdx}</div>
  ) : g.hidden ? (
    <div className="kv muted">{g.message}</div>
  ) : !g.available ? (
    <div className="kv muted">{info.unavailable}</div>
  ) : (
    <div className={'grp-card' + (busy ? ' busy' : '')}>
      <b>DRG {g.drg}</b>
      <span>{g.title}</span>
      <small>
        RW {rw(g.weight)} · GMLOS {days(g.gmlos)} · {g.severity}
      </small>
    </div>
  );
  return (
    <>
      <div className="sect pink">Working DRG</div>
      <div className="blk">{body}</div>
    </>
  );
}

// Step 5 panel. Returns null when the grouper is off, so the manual DRG picker shows instead.
export function GrouperPanel({ g, busy, info }) {
  if (!info || info.hidden) return null;
  if (g && g.hidden) return <div className="grp-note">{g.message}</div>;
  if (!g || g.empty) return <div className="grp-note">{busy ? 'Grouping…' : info.needPdx}</div>;
  if (!g.available) return null;
  const max = Math.max(...g.family.map((f) => f.weight || 0), g.weight || 0, 0.0001);
  return (
    <div className={'sec grp' + (busy ? ' busy' : '')}>
      <div className="sh">
        <h3>{info.name}</h3>
        <span className="hint">
          MS-DRG {g.version} (FY {g.fy}) · regroups as you code
        </span>
      </div>
      <div className="grp-head">
        <div className="grp-drg">
          <small>MS-DRG</small>
          <b>{g.drg}</b>
        </div>
        <div className="grp-main">
          <div className="grp-title">{g.title}</div>
          <div className="grp-kv">
            {g.mdc && (
              <span>
                MDC {g.mdc} · {g.mdcTitle}
              </span>
            )}
            {g.type && <span>{g.type}</span>}
            <span>Severity: {g.severity}</span>
            {g.postAcute && <span>Post-acute transfer DRG</span>}
          </div>
          {g.reason && <div className="grp-reason">{g.reason}</div>}
        </div>
        <div className="grp-nums">
          <span>
            <small>Relative weight</small>
            {rw(g.weight)}
          </span>
          <span>
            <small>GMLOS</small>
            {days(g.gmlos)}
          </span>
          <span>
            <small>AMLOS</small>
            {days(g.amlos)}
          </span>
        </div>
      </div>
      {g.warnings.map((w) => (
        <div className="ehr-validate warn" key={w}>
          <span>{w}</span>
        </div>
      ))}

      {g.family.length > 1 && (
        <>
          <h4 className="grp-h">{info.impact}</h4>
          <div className="grp-meter">
            {g.family.map((f) => (
              <div className={'grp-bar' + (f.current ? ' on' : '')} key={f.drg}>
                <span className="n">{f.drg}</span>
                <span className="t" title={f.title}>
                  {f.title}
                </span>
                <span className="track">
                  <i style={{ width: `${((f.weight || 0) / max) * 100}%` }} />
                </span>
                <span className="w">{rw(f.weight)}</span>
              </div>
            ))}
          </div>
          {g.impact.length > 0 && (
            <ul className="grp-impact">
              {g.impact.map((x) => (
                <li key={x.code}>
                  <b>{x.code}</b> ({x.label}){' '}
                  {x.changes ? (
                    <>
                      drives this DRG: without it the claim groups to <b>DRG {x.without}</b>
                    </>
                  ) : (
                    'counts, but another CC / MCC holds the same level'
                  )}
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {g.whatIf.length > 0 && (
        <>
          <h4 className="grp-h">{info.whatIf}</h4>
          <table className="wsx-lines grp-whatif">
            <thead>
              <tr>
                <th>If principal were</th>
                <th>MS-DRG</th>
                <th>Title</th>
                <th>RW</th>
              </tr>
            </thead>
            <tbody>
              {g.whatIf.map((w) => (
                <tr key={w.pdx}>
                  <td className="code">{w.pdx}</td>
                  <td className="code">{w.drg}</td>
                  <td>{w.title}</td>
                  <td className={(w.weight || 0) > (g.weight || 0) ? 'up' : 'dn'}>
                    {rw(w.weight)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      <p className="grp-disc">{info.disclaimer}</p>
    </div>
  );
}
