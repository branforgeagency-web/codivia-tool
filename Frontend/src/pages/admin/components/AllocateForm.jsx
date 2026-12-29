import { useEffect, useState } from 'react';
import { DeptIcon } from '../../../components/ui/DeptIcon.jsx';
import { Modal } from '../../../components/ui/Modal.jsx';
import { PageLoader } from '../../../components/ui/PageLoader.jsx';
import { DiseaseSelect } from '../../../components/diseases/DiseaseSelect.jsx';
import { SystemSelect } from '../../../components/diseases/SystemSelect.jsx';
import { diseaseChoices, emptyRange, poolsOf, subsetName } from '../../../utils/allocationPool.js';
import { get } from '../../../services/apiHelper.js';
import { ADMIN_STUDENT_ALLOCATIONS } from '../../../services/endpoints.js';

// ---- Admin: Manage Access for one student. A chart range (From–To) per department; blank = no
// access. A level (Beginner / Moderate / Advanced) makes the range count only that difficulty's charts
// (1–20 = the first 20 beginner charts); "All levels" counts every chart. A disease does the same for that
// disease's charts. Ranges that overlap another student at the same disease and level are flagged. Styles: .md-* and .ma-* in refinements.css
// Charts given here are free: they never use the student's own balance (shown for information).
// Data: GET /admin/students/:id/allocations -> { student, levels, balance, departments: [{ key, name, pool, pools, diseases, range, bought, others }] }.
// Saved by onSave(student, { DEPT: {start,end,level,disease} }) -> PUT /admin/students/:id/allocations. ----

export function AllocateForm({ student, onSave, onClose }) {
  const [departments, setDepartments] = useState(null);
  const [levels, setLevels] = useState([]); // [{ key, label }] from the server
  const [balance, setBalance] = useState(null); // bought + free charts: { total, picked, left, free }
  const [error, setError] = useState('');
  const [drafts, setDrafts] = useState({}); // { DEPT: { from, to, level, disease } }

  useEffect(() => {
    let cancelled = false;
    get(ADMIN_STUDENT_ALLOCATIONS(student.uid))
      .then((r) => {
        if (cancelled) return;
        setDepartments(r.departments);
        setLevels(r.levels || []);
        setBalance(r.balance || null);
        setDrafts(
          Object.fromEntries(
            r.departments.map((d) => [
              d.key,
              d.range ? { from: String(d.range.start), to: String(d.range.end), level: d.range.level, disease: d.range.disease } : emptyRange(d, r.levels || []),
            ]),
          ),
        );
      })
      .catch((e) => !cancelled && setError(e.message || 'Could not load departments.'));
    return () => {
      cancelled = true;
    };
  }, [student.uid]);

  const dr = (dk) => drafts[dk];
  const setF = (dk, f, v) => setDrafts((x) => ({ ...x, [dk]: { ...dr(dk), [f]: v.replace(/[^0-9]/g, '') } }));
  const setPart = (dk, part) => setDrafts((x) => ({ ...x, [dk]: { ...dr(dk), ...part } }));
  // Charts the range can count in: the department's charts of the chosen disease and level.
  const poolOf = (d) => poolsOf(d, dr(d.key).disease)[dr(d.key).level] || 0;
  const subset = (d) => subsetName(d, levels, dr(d.key));

  // Per-department validation + overlap with the other students' ranges (same disease and level only).
  const rowInfo = (d) => {
    const { from: f, to: t, level, disease } = dr(d.key);
    if (f === '' && t === '') return { state: 'empty' };
    const pool = poolOf(d);
    const fi = parseInt(f, 10),
      ti = parseInt(t, 10);
    if (!pool) return { state: 'error', msg: 'No ' + (subset(d) + ' charts').trim() + ' in this department' };
    if (isNaN(fi) || isNaN(ti)) return { state: 'error', msg: 'Enter both From and To' };
    if (fi < 1) return { state: 'error', msg: 'From must be at least 1' };
    if (ti < fi) return { state: 'error', msg: 'To must be ≥ From' };
    if (ti > pool) return { state: 'error', msg: 'To exceeds pool (' + pool + ')' };
    const clashes = d.others
      .filter((o) => o.level === level && o.disease === disease)
      .map((o) => ({ name: o.name, lo: Math.max(fi, o.start), hi: Math.min(ti, o.end) }))
      .filter((o) => o.lo <= o.hi)
      .map((o) => o.name + ' (' + o.lo + '–' + o.hi + ')');
    return { state: clashes.length ? 'warn' : 'ok', count: ti - fi + 1, msg: clashes.length ? 'overlaps ' + clashes.join(', ') : null };
  };

  const hasErrors = departments ? departments.some((d) => rowInfo(d).state === 'error') : true;

  // { DEPT: {start,end} } for the filled, valid rows.
  const save = () => {
    const out = {};
    departments.forEach((d) => {
      const info = rowInfo(d);
      if (info.state === 'ok' || info.state === 'warn') {
        out[d.key] = { start: parseInt(dr(d.key).from, 10), end: parseInt(dr(d.key).to, 10), level: dr(d.key).level, disease: dr(d.key).disease };
      }
    });
    onSave(student, out);
  };

  return (
    <Modal
      size="lg"
      title={'Manage Access — ' + student.name}
      closeButton={false}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="sc-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="dc-action" onClick={save} disabled={hasErrors}>
            Save Allocation
          </button>
        </>
      }
    >
      <p className="ma-note">
        Assign each student a CHART RANGE per department (e.g. 1–25). Pick a level to count only that difficulty's
        charts (Beginner 1–20 = the first 20 beginner charts), or a system or disease to count only its charts. Leave blank for no access. Ranges that overlap another
        student at the same disease and level are flagged. Charts you give here are free and do not use the student's own balance.
      </p>
      {balance && balance.total > 0 && (
        <p className="ma-note" role="status">
          <b>Student's own charts:</b> {balance.free} free, {balance.total - balance.free} bought, {balance.picked} chosen by the student, {balance.left} left.
        </p>
      )}
      {error ? (
        <div className="cvx-msg err" role="alert">
          {error}
        </div>
      ) : !departments ? (
        <PageLoader variant="inline" label="Loading departments" />
      ) : (
        <div className="ma-list">
          {departments.map((d) => {
            const info = rowInfo(d);
            return (
              <div key={d.key} className={'ma-row ' + info.state}>
                <span className="ma-ico">
                  <DeptIcon dept={d.key} />
                </span>
                <div className="ma-name">
                  <b>{d.name}</b>
                  <span>{'pool 1–' + poolOf(d) + (subset(d) ? ' ' + subset(d) : '') + (d.free ? ' · ' + d.free + ' free' : '') + (d.bought ? ' · ' + d.bought + ' bought' : '')}</span>
                </div>
                <div className="ma-range">
                  <SystemSelect
                    className="ma-level ma-disease"
                    aria-label={d.name + ' system'}
                    diseases={diseaseChoices(d, dr(d.key).level)}
                    value={dr(d.key).disease}
                    onChange={(disease) => setPart(d.key, { disease })}
                  />
                  <DiseaseSelect
                    className="ma-level ma-disease"
                    aria-label={d.name + ' disease'}
                    diseases={diseaseChoices(d, dr(d.key).level)}
                    value={dr(d.key).disease}
                    onChange={(disease) => setPart(d.key, { disease })}
                  />
                  {levels.length > 0 && (
                    <select aria-label={d.name + ' level'} className="ma-level" value={dr(d.key).level} onChange={(ev) => setPart(d.key, { level: ev.target.value })}>
                      {levels.map((l) => (
                        <option key={l.key} value={l.key}>
                          {l.label + ' (' + (poolsOf(d, dr(d.key).disease)[l.key] || 0) + ')'}
                        </option>
                      ))}
                    </select>
                  )}
                  <span className="ma-fromto">
                    <span>From</span>
                    <input aria-label={d.name + ' from'} inputMode="numeric" value={dr(d.key).from} placeholder="1" onChange={(ev) => setF(d.key, 'from', ev.target.value)} />
                    <span>To</span>
                    <input aria-label={d.name + ' to'} inputMode="numeric" value={dr(d.key).to} placeholder={String(poolOf(d))} onChange={(ev) => setF(d.key, 'to', ev.target.value)} />
                  </span>
                </div>
                <span className="ma-count">{info.count ? info.count + ' chts' : ''}</span>
                {info.msg && (
                  <p className="ma-msg">
                    <i className={'bi ' + (info.state === 'error' ? 'bi-exclamation-circle' : 'bi-exclamation-triangle')} aria-hidden="true" /> {info.msg}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </Modal>
  );
}
