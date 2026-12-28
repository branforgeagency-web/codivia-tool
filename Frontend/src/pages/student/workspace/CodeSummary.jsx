/* Code Summary / abstract (inpatient step 5): everything on the claim in one place before Submit, as
   the code summary screen of a hospital encoder. Print opens it alone in a new window. */
import { mrnLabel } from '../../../utils/mrn.js';
import { useRef, useState } from 'react';
import { norm } from './model.js';

const rw = (w) => (w == null ? '—' : Number(w).toFixed(4));
const DAY = 24 * 60 * 60 * 1000;
const losOf = (e) => {
  const a = Date.parse(e.admit);
  const d = Date.parse(e.discharge);
  return !Number.isNaN(a) && !Number.isNaN(d) && d >= a ? Math.round((d - a) / DAY) : (e.los ?? '');
};

export function CodeSummary({ chart, draft, set, grp, grouper, edits = [], describe = () => '' }) {
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  const e = chart.encounter || {};
  const p = chart.patient || {};
  const abs = draft.abs || {};
  const P = set.firstListed;
  const dx = [...draft.dx.filter((x) => x.cls === P), ...draft.dx.filter((x) => x.cls !== P)];
  const sev = Object.fromEntries(((grp && grp.codes) || []).map((c) => [c.code, c]));
  const errs = edits.filter((x) => x.sev === 'err');
  const warns = edits.filter((x) => x.sev === 'warn' && !(draft.acks || []).includes(x.key));
  const showDrg = grp && grp.available && grp.drg && !grp.hidden;
  const [drgNum, ...drgTitle] = String(draft.drg || '').split(' — ');

  const print = () => {
    const w = window.open('', '_blank', 'width=900,height=700');
    if (!w) return;
    w.document.write(
      `<!DOCTYPE html><html><head><title>Code Summary ${chart.id}</title><style>
      body{font:13px Segoe UI,Arial,sans-serif;color:#222;margin:24px}h2{margin:0 0 4px}h3{margin:18px 0 6px;font-size:14px}
      table{border-collapse:collapse;width:100%}th,td{border:1px solid #ccc;padding:4px 6px;text-align:left;vertical-align:top}
      th{background:#f3f3f3}.kv{display:grid;grid-template-columns:repeat(3,1fr);gap:4px 16px}.kv b{display:block;font-size:11px;color:#666}
      button{display:none}</style></head><body>${box.current.innerHTML}</body></html>`,
    );
    w.document.close();
    w.focus();
    w.print();
  };

  return (
    <div className="sec csum">
      <div className="sh">
        <h3>Code Summary</h3>
        <span className="hint">
          Review every code, POA, procedure, abstract field and edit before you submit.
        </span>
        <span className="r">
          <button
            type="button"
            className={'btn sm' + (open ? ' primary' : '')}
            onClick={() => setOpen((x) => !x)}
          >
            {open ? 'Hide summary' : 'Show summary'}
          </button>
          {open && (
            <button type="button" className="btn sm" onClick={print} style={{ marginLeft: 6 }}>
              Print
            </button>
          )}
        </span>
      </div>
      {open && (
        <div ref={box}>
          <h2 style={{ fontSize: 15, margin: '0 0 6px' }}>
            {p.name} · {mrnLabel(e.mrn) || 'MRN —'}
            {e.acct ? ' · Acct ' + e.acct : ''}
          </h2>
          <div className="kv">
            <div>
              <b>Admit → Discharge</b>
              {e.admit || '—'} → {e.discharge || '—'} ({losOf(e) === '' ? '—' : losOf(e) + ' days'})
            </div>
            <div>
              <b>Attending</b>
              {abs.attending || e.provider || '—'}
            </div>
            <div>
              <b>Payer</b>
              {e.payer || '—'}
            </div>
            <div>
              <b>Admission type</b>
              {abs.admitType || '—'}
            </div>
            <div>
              <b>Point of origin</b>
              {abs.admitSrc || '—'}
            </div>
            <div>
              <b>Discharge disposition</b>
              {abs.disp || '—'}
            </div>
            <div>
              <b>Admitting diagnosis</b>
              {abs.admitDx ? `${abs.admitDx} ${describe(abs.admitDx)}` : '—'}
            </div>
          </div>

          <h3>Diagnoses ({dx.length})</h3>
          <table className="wsx-lines">
            <thead>
              <tr>
                <th>#</th>
                <th>ICD-10-CM</th>
                <th>Description</th>
                <th>Type</th>
                <th>POA</th>
                <th>CC / MCC</th>
              </tr>
            </thead>
            <tbody>
              {dx.map((x, i) => {
                const s = sev[norm(x.code)];
                return (
                  <tr key={x.id}>
                    <td>{i + 1}</td>
                    <td className="code">{x.code}</td>
                    <td>
                      {x.desc}
                      {x.note && <div className="muted">Comment: {x.note}</div>}
                    </td>
                    <td>{x.cls === P ? 'Principal' : 'Secondary'}</td>
                    <td>{x.poa || '—'}</td>
                    <td>
                      {x.cls === P || !s || !s.level
                        ? ''
                        : s.counted
                          ? s.label
                          : `${s.label} (excluded)`}
                    </td>
                  </tr>
                );
              })}
              {!dx.length && (
                <tr>
                  <td colSpan={6}>No diagnoses</td>
                </tr>
              )}
            </tbody>
          </table>

          <h3>Procedures ({draft.pcs.length})</h3>
          <table className="wsx-lines">
            <thead>
              <tr>
                <th>#</th>
                <th>ICD-10-PCS</th>
                <th>Description</th>
                <th>Date</th>
                <th>Operating physician</th>
              </tr>
            </thead>
            <tbody>
              {draft.pcs.map((x, i) => (
                <tr key={x.id}>
                  <td>{i === 0 ? 'Principal' : i + 1}</td>
                  <td className="code">{x.code}</td>
                  <td>
                    {x.desc}
                    {x.note && <div className="muted">Comment: {x.note}</div>}
                  </td>
                  <td>{x.date || '—'}</td>
                  <td>{x.surgeon || '—'}</td>
                </tr>
              ))}
              {!draft.pcs.length && (
                <tr>
                  <td colSpan={5}>No procedures</td>
                </tr>
              )}
            </tbody>
          </table>

          <h3>MS-DRG</h3>
          {showDrg ? (
            <p style={{ margin: 0 }}>
              <b>{grp.drg}</b> {grp.title} · MDC {grp.mdc} · {grp.type} · RW {rw(grp.weight)} ·
              GMLOS {grp.gmlos ?? '—'} · AMLOS {grp.amlos ?? '—'}
            </p>
          ) : draft.drg ? (
            <p style={{ margin: 0 }}>
              <b>{drgNum}</b> {drgTitle.join(' — ')}
            </p>
          ) : (
            <p style={{ margin: 0 }}>{(grouper && grouper.hiddenNote) || 'Not assigned'}</p>
          )}

          <h3>
            Validation: {errs.length} error{errs.length === 1 ? '' : 's'}, {warns.length} open
            warning{warns.length === 1 ? '' : 's'}
          </h3>
          {errs.length + warns.length > 0 ? (
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {[...errs, ...warns].map((x) => (
                <li key={x.key}>
                  <b>{x.sev === 'err' ? 'Error' : 'Warning'}:</b> {x.title} — {x.msg}
                </li>
              ))}
            </ul>
          ) : (
            <p style={{ margin: 0 }}>No open edits.</p>
          )}
        </div>
      )}
    </div>
  );
}
