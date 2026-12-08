import { useMemo, useState } from 'react';
import { Modal } from '../../../components/ui/Modal.jsx';
import { useDepartments } from '../../../context/SessionContext.jsx';
import { patch, post } from '../../../services/apiHelper.js';
import { ADMIN_PACKAGE, ADMIN_PACKAGES } from '../../../services/endpoints.js';
import { PackageCard } from './PackageCard.jsx';

// ---- Admin: create or edit a chart package, with a live card preview beside the form.
// Create: POST /admin/packages · Edit: PATCH /admin/packages/:id with only the changed fields.
// Limits, defaults, badge suggestions and currency come from GET /admin/packages/meta. ----

const NUMBER_FIELDS = ['chartCount', 'price', 'mrp', 'accessDays'];
const OPTIONAL_NUMBERS = ['mrp']; // empty = null

const formOf = (pkg, defaults) => ({
  name: pkg ? pkg.name : '',
  badge: pkg ? pkg.badge : '',
  dept: pkg ? pkg.dept : '',
  chartCount: pkg ? String(pkg.chartCount) : '',
  level: pkg ? pkg.level || defaults.level : defaults.level,
  price: pkg ? String(pkg.price) : '',
  mrp: pkg && pkg.mrp != null ? String(pkg.mrp) : '',
  description: pkg ? pkg.description : '',
  highlightNote: pkg ? pkg.highlightNote : defaults.highlightNote,
  features: pkg && pkg.features.length ? [...pkg.features] : [''],
  accessDays: pkg ? String(pkg.accessDays) : String(defaults.accessDays),
  ctaLabel: pkg ? pkg.ctaLabel : defaults.ctaLabel,
  footnote: pkg ? pkg.footnote : defaults.footnote,
  featured: pkg ? pkg.featured : false,
  status: pkg ? pkg.status : 'active',
});

// Form strings → API body.
const bodyOf = (f) => {
  const b = { ...f, features: f.features.map((x) => x.trim()).filter(Boolean) };
  NUMBER_FIELDS.forEach((k) => {
    const v = String(f[k]).trim();
    b[k] = v === '' ? (OPTIONAL_NUMBERS.includes(k) ? null : undefined) : Number(v);
  });
  ['name', 'badge', 'description', 'highlightNote', 'ctaLabel', 'footnote'].forEach((k) => (b[k] = f[k].trim()));
  return b;
};

export function PackageForm({ pkg, meta, onClose, onSaved }) {
  const editing = !!pkg;
  const { limits: L, defaults, badges, currency, statuses, levels } = meta;
  const departments = useDepartments();
  const deptList = useMemo(() => Object.values(departments).sort((a, b) => a.name.localeCompare(b.name)), [departments]);
  const [f, setF] = useState(() => formOf(pkg, defaults));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [errs, setErrs] = useState({});

  const set = (k) => (ev) => setF((cur) => ({ ...cur, [k]: ev.target.type === 'checkbox' ? ev.target.checked : ev.target.value }));
  const setFeature = (i, v) => setF((cur) => ({ ...cur, features: cur.features.map((x, j) => (j === i ? v : x)) }));
  const addFeature = () => setF((cur) => ({ ...cur, features: [...cur.features, ''] }));
  const removeFeature = (i) => setF((cur) => ({ ...cur, features: cur.features.filter((_, j) => j !== i) }));
  const moveFeature = (i, d) =>
    setF((cur) => {
      const list = [...cur.features];
      [list[i], list[i + d]] = [list[i + d], list[i]];
      return { ...cur, features: list };
    });

  // Edit sends only what changed.
  const changes = () => {
    const now = bodyOf(f);
    const before = bodyOf(formOf(pkg, defaults));
    return Object.fromEntries(Object.entries(now).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(before[k])));
  };
  const dirty = !editing || Object.keys(changes()).length > 0;

  const validate = (b) => {
    const e = {};
    if (!b.name) e.name = 'Enter the package name.';
    if (!b.dept) e.dept = 'Choose a department.';
    if (!(b.chartCount >= 1)) e.chartCount = 'Enter how many charts (1 or more).';
    if (b.price == null || !(b.price >= 0)) e.price = 'Enter the selling price.';
    if (b.mrp != null && b.mrp <= b.price) e.mrp = 'Must be higher than the selling price.';
    if (!(b.accessDays >= 1)) e.accessDays = 'Enter the access days (1 or more).';
    return e;
  };

  const submit = async (ev) => {
    ev.preventDefault();
    if (busy || !dirty) return;
    setError('');
    const full = bodyOf(f);
    const e = validate(full);
    setErrs(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      const saved = editing ? await patch(ADMIN_PACKAGE(pkg.id), changes()) : await post(ADMIN_PACKAGES, full);
      onSaved && onSaved(saved);
      onClose();
    } catch (err) {
      const details = (err.data && err.data.details) || [];
      if (details.length) setErrs(Object.fromEntries(details.map((d) => [d.field.split('.')[0], d.message])));
      else setError(err.message || 'Could not save the package.');
      setBusy(false);
    }
  };

  const dept = departments[f.dept];
  const preview = { ...bodyOf(f), department: dept ? { id: dept.key, name: dept.name } : null };
  const Err = ({ k }) => (errs[k] ? <em>{errs[k]}</em> : null);

  return (
    <Modal
      title={editing ? 'Edit package' : 'New package'}
      subtitle={editing ? pkg.name : 'Shown on the home page once it is active'}
      icon={
        <span className="md-avatar" aria-hidden="true">
          📦
        </span>
      }
      size="xl"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="sc-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="package-form" className="dc-action" disabled={busy || !dirty}>
            {busy ? 'Saving…' : editing ? 'Save changes' : 'Create package'}
          </button>
        </>
      }
    >
      <div className="pk-form-wrap">
        <form id="package-form" className="as-form pk-form" onSubmit={submit} noValidate>
          <div className="pk-row">
            <label className="as-field">
              <span>Package name</span>
              <input value={f.name} maxLength={L.name} autoFocus onChange={set('name')} placeholder="e.g. 50 Charts Pack" aria-invalid={!!errs.name} />
              <Err k="name" />
            </label>
            <label className="as-field">
              <span>Badge</span>
              <input value={f.badge} maxLength={L.badge} onChange={set('badge')} list="pk-badges" placeholder="e.g. Starter" />
              <datalist id="pk-badges">
                {badges.map((b) => (
                  <option key={b} value={b} />
                ))}
              </datalist>
              <small>Small label above the card (optional).</small>
            </label>
          </div>

          <div className="pk-row">
            <label className="as-field">
              <span>Department</span>
              <select value={f.dept} onChange={set('dept')} aria-invalid={!!errs.dept}>
                <option value="">Choose a department…</option>
                {deptList.map((d) => (
                  <option key={d.key} value={d.key}>
                    {d.name} ({d.key})
                  </option>
                ))}
              </select>
              <Err k="dept" />
            </label>
            <label className="as-field">
              <span>Number of charts</span>
              <input type="number" min={1} max={L.chartCount} value={f.chartCount} onChange={set('chartCount')} placeholder="50" aria-invalid={!!errs.chartCount} />
              <Err k="chartCount" />
            </label>
          </div>

          <label className="as-field">
            <span>Difficulty level</span>
            <select value={f.level} onChange={set('level')} aria-invalid={!!errs.level}>
              {levels.map((l) => (
                <option key={l.key} value={l.key}>
                  {l.label}
                </option>
              ))}
            </select>
            <small>Which charts a buyer gets: only this difficulty, or any level.</small>
            <Err k="level" />
          </label>

          <div className="pk-row">
            <label className="as-field">
              <span>Selling price ({currency.symbol})</span>
              <input type="number" min={0} max={L.price} value={f.price} onChange={set('price')} placeholder="499" aria-invalid={!!errs.price} />
              <Err k="price" />
            </label>
            <label className="as-field">
              <span>Original price ({currency.symbol})</span>
              <input type="number" min={0} max={L.price} value={f.mrp} onChange={set('mrp')} placeholder="999" aria-invalid={!!errs.mrp} />
              <small>Shown struck through (optional).</small>
              <Err k="mrp" />
            </label>
          </div>

          <label className="as-field">
            <span>Description</span>
            <textarea rows={2} value={f.description} maxLength={L.description} onChange={set('description')} placeholder="Quick practice pack to test your coding accuracy…" />
            <Err k="description" />
          </label>

          <label className="as-field">
            <span>Highlight box note</span>
            <input value={f.highlightNote} maxLength={L.highlightNote} onChange={set('highlightNote')} />
            <small>Under “{f.chartCount || 0} {dept ? dept.name : 'Department'} charts”.</small>
          </label>

          <div className="pk-row">
            <label className="as-field">
              <span>Access days</span>
              <input type="number" min={1} max={L.accessDays} value={f.accessDays} onChange={set('accessDays')} aria-invalid={!!errs.accessDays} />
              <small>How long the simulator workspace stays open.</small>
              <Err k="accessDays" />
            </label>
            <label className="as-field">
              <span>Status</span>
              <select value={f.status} onChange={set('status')}>
                {statuses.map((s) => (
                  <option key={s} value={s}>
                    {s[0].toUpperCase() + s.slice(1)}
                  </option>
                ))}
              </select>
              <small>Disabled packages are hidden from the home page.</small>
            </label>
          </div>

          <fieldset className="as-field">
            <legend>
              Features ({f.features.filter((x) => x.trim()).length}/{L.features})
            </legend>
            <div className="pk-feature-list">
              {f.features.map((x, i) => (
                <div key={i} className="pk-feature">
                  <input value={x} maxLength={L.feature} onChange={(ev) => setFeature(i, ev.target.value)} placeholder="e.g. 50 authentic de-identified hospital charts" />
                  <button type="button" className="sc-ghost" onClick={() => moveFeature(i, -1)} disabled={i === 0} aria-label="Move up">
                    <i className="bi bi-arrow-up" aria-hidden="true" />
                  </button>
                  <button type="button" className="sc-ghost" onClick={() => moveFeature(i, 1)} disabled={i === f.features.length - 1} aria-label="Move down">
                    <i className="bi bi-arrow-down" aria-hidden="true" />
                  </button>
                  <button type="button" className="sc-ghost" onClick={() => removeFeature(i)} aria-label="Remove feature">
                    <i className="bi bi-x-lg" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
            {f.features.length < L.features && (
              <button type="button" className="sc-ghost pk-add" onClick={addFeature}>
                <i className="bi bi-plus-lg" aria-hidden="true" /> Add feature
              </button>
            )}
            <Err k="features" />
          </fieldset>

          <div className="pk-row">
            <label className="as-field">
              <span>Button text</span>
              <input value={f.ctaLabel} maxLength={L.ctaLabel} onChange={set('ctaLabel')} />
            </label>
            <label className="as-field">
              <span>Text under the button</span>
              <input value={f.footnote} maxLength={L.footnote} onChange={set('footnote')} />
            </label>
          </div>

          <label className="df-switch">
            <input type="checkbox" checked={f.featured} onChange={set('featured')} />
            <span>
              <b>Featured</b> — draw it as the dark, highlighted card (e.g. “Most popular”).
            </span>
          </label>

          {error && (
            <div className="cvx-msg err" role="alert">
              {error}
            </div>
          )}
        </form>

        <aside className="pk-preview" aria-label="Card preview">
          <span className="pk-preview-label">Home-page preview</span>
          <PackageCard pkg={preview} currency={currency} />
        </aside>
      </div>
    </Modal>
  );
}
