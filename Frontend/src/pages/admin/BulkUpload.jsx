/* CODIVIA platform — admin Bulk Upload: one file with many patients' charts → one chart each, all in one
   department.
     POST /admin/uploads/bulk/extract   the file → its charts, for review (nothing is saved)
     POST /admin/uploads/bulk           saves reviewed charts, a few per request; a result per chart
   The same chart is never saved twice in a department (the server skips it), so "Try again" is always safe.
   Saved charts are edited, published or deleted on the Upload Charts page like any other. */
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog.jsx';
import { DiseasePicker, SystemPicker } from '../../components/diseases/DiseasePicker.jsx';
import { useAdmin } from '../../context/AdminContext.jsx';
import { useDiseases } from '../../hooks/useDiseases.js';
import { useReference } from '../../hooks/useReference.js';
import { useSingleFlight } from '../../hooks/useSingleFlight.js';
import { get, post } from '../../services/apiHelper.js';
import { ADMIN_UPLOADS_BULK, ADMIN_UPLOADS_BULK_EXTRACT, DEPARTMENTS } from '../../services/endpoints.js';
import { checkMediaFile, uploadMedia } from '../../services/media.service.js';
import { PATHS } from '../../routes/paths.js';
import { errorText } from '../../utils/apiError.js';
import { scanPHI } from '../../utils/phi.js';
import './bulkUpload.css';

const VISITS = [
  { value: 'OP', label: 'Outpatient (OP)' },
  { value: 'IP/facility', label: 'Inpatient – hospital facility' },
  { value: 'IP/professional', label: 'Inpatient – professional' },
];
const splitVisit = (v) => {
  const [encounterType, billingType = ''] = v.split('/');
  return { encounterType, billingType };
};
const BATCH_CHARS = 5e6; // text per request, well under the server's limit
const RESULT = { saved: ['ok', 'Saved'], skipped: ['muted', 'Skipped'], failed: ['danger', 'Failed'] };

const toRow = (c, i) => {
  const { encounterType, billingType, ...fields } = c.fields;
  const p = fields.patient || {};
  return {
    key: i,
    on: true,
    record: c.record,
    fields,
    patientId: c.patientId,
    name: p.name || '',
    title: fields.title || '',
    age: p.age == null ? '' : String(p.age),
    sex: p.sex || '',
    visit: encounterType ? (encounterType === 'IP' ? `IP/${billingType || 'facility'}` : 'OP') : '', // '' = not found in the chart: must be chosen
    visitFrom: c.visitFrom || '',
    admitted: c.admitted,
    warnings: c.warnings || [],
    result: null, // { status, chart, mrn, message } once sent
  };
};
const isDone = (r) => Boolean(r.result && r.result.status !== 'failed');
const badAge = (r) => !/^\d{1,3}$/.test(r.age) || Number(r.age) > 130;
const incomplete = (r) => !r.title.trim() || badAge(r) || !r.sex || !r.visit;
const withRead = (r) => ({ ...r, readVisit: r.visit }); // what the chart says, to go back to
const toChart = (r) => ({
  ...r.fields,
  record: r.record,
  title: r.title.trim(),
  patient: { ...r.fields.patient, age: Number(r.age), sex: r.sex },
  ...splitVisit(r.visit),
});

const batchesOf = (rows, size) => {
  const out = [];
  let chars = 0;
  rows.forEach((r) => {
    const cur = out[out.length - 1];
    if (!cur || cur.length >= size || chars + r.record.length > BATCH_CHARS) {
      out.push([r]);
      chars = r.record.length;
    } else {
      cur.push(r);
      chars += r.record.length;
    }
  });
  return out;
};

export default function BulkUpload() {
  const { version, refreshAll } = useAdmin();
  const { ref: lists } = useReference();
  const [departments, setDepartments] = useState([]);
  const [dept, setDept] = useState('');
  const [systemPick, setSystemPick] = useState('');
  const [diseasePick, setDiseasePick] = useState('');
  const [level, setLevel] = useState('');
  const [visitPick, setVisitPick] = useState(''); // '' = each chart's own
  const [file, setFile] = useState(null);
  const [fileKey, setFileKey] = useState(0);
  const [info, setInfo] = useState(null); // the preview without its charts
  const [rows, setRows] = useState([]);
  const [open, setOpen] = useState(null); // row whose text is shown
  const [err, setErr] = useState('');
  const [fileNote, setFileNote] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [progress, setProgress] = useState(null); // { done, total }
  const [reading, setReading] = useState(false);
  const [run, saving] = useSingleFlight();
  const stop = useRef(false);
  const stored = useRef(null); // the original file in S3, shared by its charts

  useEffect(() => {
    get(DEPARTMENTS)
      .then((r) => setDepartments(r.results || []))
      .catch((e) => setErr('Could not load the departments: ' + errorText(e)));
  }, []);
  // Leaving the page would stop the upload half way.
  useEffect(() => {
    if (!saving) return undefined;
    const warn = (e) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [saving]);
  useEffect(() => () => { stop.current = true; }, []);

  const diseases = useDiseases(dept, version);
  const data = diseases.data;
  const picked = data && data.results.find((d) => d.id === diseasePick);
  const disease = picked ? picked.id : '';
  const systems = data ? data.systems : [];
  const system = picked ? picked.system : systems.length === 1 ? systems[0].id : systems.some((s) => s.id === systemPick) ? systemPick : '';

  const department = departments.find((d) => (d.key || d.id) === dept);

  const selected = rows.filter((r) => r.on && !isDone(r));
  const missing = selected.filter(incomplete);
  const count = (s) => rows.filter((r) => r.result && r.result.status === s).length;
  const counts = { saved: count('saved'), skipped: count('skipped'), failed: count('failed') };
  const started = counts.saved + counts.skipped + counts.failed > 0;
  const phi = useMemo(() => [...new Set(rows.flatMap((r) => scanPHI(r.record).map((p) => p.label)))], [rows]);
  const setRow = (key, patch) => setRows((list) => list.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  // keepInput: a new file was just chosen, so the file box keeps showing its name.
  const reset = ({ keepInput = false } = {}) => {
    setFile(null);
    if (!keepInput) setFileKey((k) => k + 1);
    setInfo(null);
    setRows([]);
    setOpen(null);
    setErr('');
    setFileNote('');
    setProgress(null);
    stored.current = null;
  };

  const readFile = async (f) => {
    reset({ keepInput: true });
    setFile(f);
    setReading(true);
    try {
      checkMediaFile(f, 'charts');
      const form = new FormData();
      form.append('file', f);
      const { charts, ...rest } = await post(ADMIN_UPLOADS_BULK_EXTRACT, form);
      setInfo(rest);
      setRows(charts.map(toRow).map(withRead).map((r) => (visitPick ? { ...r, visit: visitPick } : r)));
    } catch (e) {
      setErr(errorText(e, 'Could not read the file.'));
    } finally {
      setReading(false);
    }
  };

  const problem = !dept
    ? 'Choose the department.'
    : !selected.length
      ? 'Select at least one chart.'
      : missing.length
        ? `${missing.length} selected chart(s) need a title, age, sex or encounter type. Fill the fields marked in red, or untick them.`
        : '';
  const publishProblem = problem || (!disease ? 'Choose the disease to publish. Drafts can be saved without one.' : '');

  const save = (status) =>
    run(async () => {
      const list = selected;
      stop.current = false;
      setErr('');
      setFileNote('');
      setProgress({ done: 0, total: list.length });
      if (!stored.current) {
        try {
          const m = await uploadMedia(file, { folder: 'charts' });
          stored.current = { key: m.key, size: m.size, mimeType: m.mimeType };
        } catch (e) {
          setFileNote('The original file could not be stored (' + errorText(e) + '). The charts are saved without it.');
        }
      }
      let done = 0;
      for (const batch of batchesOf(list, info.batch || 10)) {
        if (stop.current) break;
        try {
          const out = await post(ADMIN_UPLOADS_BULK, {
            dept,
            disease,
            ...splitVisit(batch[0].visit), // required by the API; every chart below sends its own
            ...(level ? { difficulty: level } : {}),
            status,
            sourceName: file.name.slice(-255),
            sourceFile: stored.current,
            charts: batch.map(toChart),
          });
          const byKey = new Map(out.results.map((r) => [batch[r.index].key, r]));
          setRows((all) => all.map((r) => (byKey.has(r.key) ? { ...r, result: byKey.get(r.key) } : r)));
        } catch (e) {
          // The whole request failed (offline, signed out …): stop here, the rest stays selected.
          setErr(errorText(e) + ' The charts not marked as saved are still selected: press the button again to continue.');
          break;
        }
        done += batch.length;
        setProgress({ done, total: list.length });
      }
      setProgress(null);
      refreshAll();
    });

  const busy = reading || saving;
  const allOn = rows.some((r) => !isDone(r)) && rows.every((r) => isDone(r) || r.on);
  const n = selected.length;

  return (
    <div className="bu">
      <div className="page-head">
        <h1>Bulk Upload</h1>
        <p>Upload one file with many patients. Each patient becomes a separate chart in the department you choose.</p>
      </div>

      <div className="card bu-card">
        <div className="bu-note">
          <b>De-identify before uploading.</b> Students can see the full text of published charts. MRNs are replaced automatically; names, addresses, phone numbers and dates of birth are not.
        </div>
        <h3>1. Where the charts go</h3>
        <div className="bu-fields">
          <label>
            <span>Department</span>
            <select value={dept} disabled={busy} onChange={(e) => { setDept(e.target.value); setSystemPick(''); setDiseasePick(''); }}>
              <option value="">Choose…</option>
              {departments.map((d) => (
                <option key={d.key || d.id} value={d.key || d.id}>{d.name}</option>
              ))}
            </select>
          </label>
          {dept && (
            <>
              <div className="bu-wide">
                <span>System</span>
                <SystemPicker dept={dept} diseases={diseases} value={system} onChange={(id) => { setSystemPick(id); setDiseasePick(''); }} />
              </div>
              <div className="bu-wide">
                <span>Disease (for all charts)</span>
                <DiseasePicker dept={dept} system={system} diseases={diseases} value={disease} onChange={setDiseasePick} required />
              </div>
            </>
          )}
          <label>
            <span>Difficulty</span>
            <select value={level || (lists && lists.chartLevelDefault) || ''} disabled={busy} onChange={(e) => setLevel(e.target.value)}>
              {((lists && lists.chartLevels) || []).map((x) => (
                <option key={x.key} value={x.key}>{x.label}</option>
              ))}
            </select>
          </label>
          <label>
            <span>Encounter type</span>
            <select
              value={visitPick}
              disabled={busy}
              onChange={(e) => {
                const v = e.target.value;
                setVisitPick(v);
                setRows((l) => l.map((r) => (isDone(r) ? r : { ...r, visit: v || r.readVisit })));
              }}
            >
              <option value="">From each chart (automatic)</option>
              {VISITS.map((v) => (
                <option key={v.value} value={v.value}>All: {v.label}</option>
              ))}
            </select>
          </label>
        </div>

        <h3>2. The file</h3>
        <input key={fileKey} type="file" aria-label="File with many charts" accept=".pdf,.doc,.docx,.txt" disabled={busy} onChange={(e) => e.target.files && e.target.files[0] && readFile(e.target.files[0])} />
        <p className="bu-hint">PDF, DOC, DOCX or TXT, up to 10 MB (PDFs up to 300 pages). Nothing is saved until you press a button in step 3.</p>
        {reading && <p role="status"><span className="btn-spin" aria-hidden="true" />Reading the file and finding the charts…</p>}
        {err && !rows.length && <div className="cvx-msg err" role="alert">{err}</div>}
      </div>

      {info && (
        <div className="card bu-card">
          <h3>3. Check and save</h3>
          <p role="status">
            <b>{rows.length} {rows.length === 1 ? 'chart' : 'charts'} found</b> in {info.fileName}{info.pages ? ` (${info.pages} pages)` : ''}.
          </p>
          {info.note && <div className="cvx-msg warn">{info.note}</div>}
          {info.skipped && (
            <details className="cvx-msg warn">
              <summary>Text before the first chart is left out. Show it</summary>
              <pre>{info.skipped}</pre>
            </details>
          )}
          {phi.length > 0 && <div className="cvx-msg warn">Possible identifiers in the text: {phi.join(', ')}. Check that this is not real patient data before publishing.</div>}
          {fileNote && <div className="cvx-msg warn">{fileNote}</div>}

          <div className="bu-table">
            <table>
              <thead>
                <tr>
                  <th><input type="checkbox" aria-label="Select all charts" checked={allOn} disabled={busy} onChange={(e) => setRows((l) => l.map((r) => (isDone(r) ? r : { ...r, on: e.target.checked })))} /></th>
                  <th>#</th>
                  <th>Patient</th>
                  <th>Age</th>
                  <th>Sex</th>
                  <th>Chart title</th>
                  <th>Encounter</th>
                  <th>Status</th>
                  <th><span className="bu-sr">Text</span></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => {
                  const locked = busy || isDone(r);
                  const who = r.name || r.patientId || 'chart ' + (i + 1);
                  const need = r.on && !isDone(r);
                  const [tone, label] = r.result ? RESULT[r.result.status] : [];
                  return (
                    <Fragment key={r.key}>
                      <tr className={r.on || isDone(r) ? '' : 'off'}>
                        <td><input type="checkbox" aria-label={'Upload ' + who} checked={r.on && !isDone(r)} disabled={locked} onChange={(e) => setRow(r.key, { on: e.target.checked })} /></td>
                        <td>{i + 1}</td>
                        <td><b>{r.name || '—'}</b>{r.patientId && <small>{r.patientId}</small>}</td>
                        <td><input className="bu-age" inputMode="numeric" aria-label={'Age of ' + who} value={r.age} disabled={locked} aria-invalid={need && badAge(r)} onChange={(e) => setRow(r.key, { age: e.target.value.replace(/\D/g, '').slice(0, 3) })} /></td>
                        <td className="bu-sex">
                          <select aria-label={'Sex of ' + who} value={r.sex} disabled={locked} aria-invalid={need && !r.sex} onChange={(e) => setRow(r.key, { sex: e.target.value })}>
                            <option value="">—</option>
                            <option value="F">F</option>
                            <option value="M">M</option>
                          </select>
                        </td>
                        <td className="bu-title">
                          <input aria-label={'Title of ' + who} value={r.title} maxLength={200} disabled={locked} aria-invalid={need && !r.title.trim()} onChange={(e) => setRow(r.key, { title: e.target.value })} />
                          {r.warnings.length > 0 && !isDone(r) && <small className="warn">{r.warnings.join(' · ')}</small>}
                        </td>
                        <td>
                          <select aria-label={'Encounter type of ' + who} value={r.visit} disabled={locked} aria-invalid={need && !r.visit} onChange={(e) => setRow(r.key, { visit: e.target.value })}>
                            <option value="">Choose…</option>
                            {VISITS.map((v) => (
                              <option key={v.value} value={v.value}>{v.label}</option>
                            ))}
                          </select>
                          {r.visitFrom && r.visit === r.readVisit && <small>Chart says: {r.visitFrom}</small>}
                          {r.admitted && <small className="warn" title="The note says the patient was admitted. The emergency visit itself is usually coded as outpatient.">Patient was admitted</small>}
                        </td>
                        <td>
                          {r.result ? (
                            <>
                              <span className={'dc-badge ' + tone}>{label}</span>
                              <small>{[r.result.chart, r.result.mrn, r.result.message].filter(Boolean).join(' · ')}</small>
                            </>
                          ) : (
                            <small>Not saved</small>
                          )}
                        </td>
                        <td><button type="button" className="sc-ghost" aria-expanded={open === r.key} aria-label={'Text of ' + who} onClick={() => setOpen(open === r.key ? null : r.key)}>{open === r.key ? 'Hide' : 'View'}</button></td>
                      </tr>
                      {open === r.key && (
                        <tr><td colSpan={9}><pre>{r.record}</pre></td></tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>

          {err && <div className="cvx-msg err" role="alert">{err}</div>}
          {progress && (
            <div className="bu-progress" role="status">
              <progress max={progress.total} value={progress.done} />
              <span>{progress.done} of {progress.total} charts done. Keep this page open.</span>
              <button type="button" className="sc-ghost" onClick={() => { stop.current = true; }}>Stop</button>
            </div>
          )}
          {started && !saving && (
            <div className={'cvx-msg ' + (counts.failed ? 'warn' : 'ok')} role="status">
              {[`${counts.saved} saved`, counts.skipped && `${counts.skipped} skipped (already in this department)`, counts.failed && `${counts.failed} failed: correct them and press the button again`].filter(Boolean).join(' · ')}.{' '}
              <Link to={PATHS.adminUpload}>See the uploaded charts</Link>
            </div>
          )}
          {n > 0 && !saving && (problem || publishProblem) && <p className="bu-hint">{publishProblem}</p>}
          <div className="bu-actions">
            {n > 0 && (
              <>
                <button type="button" className="btn btn-teal" disabled={busy || !!publishProblem} onClick={() => setConfirm(true)}>
                  {saving ? 'Saving…' : `Publish ${n} ${n === 1 ? 'chart' : 'charts'}`}
                </button>
                <button type="button" className="btn bu-plain" disabled={busy || !!problem} onClick={() => save('draft')}>
                  Save {n} as {n === 1 ? 'draft' : 'drafts'}
                </button>
              </>
            )}
            <button type="button" className="btn bu-plain" disabled={busy} onClick={() => reset()}>{started ? 'Upload another file' : 'Clear'}</button>
          </div>
        </div>
      )}

      {confirm && (
        <ConfirmDialog
          title={`Publish ${n} ${n === 1 ? 'chart' : 'charts'}`}
          subtitle={department ? department.name : dept}
          tone="warn"
          warning={<><b>{n} {n === 1 ? 'chart' : 'charts'}</b> will be added to {department ? department.name : dept}, where students can open them. Charts without an answer key are scored by the AI analysis or an auditor.</>}
          confirmLabel="Publish"
          onConfirm={() => { save('published'); }}
          onClose={() => setConfirm(false)}
        />
      )}
    </div>
  );
}
