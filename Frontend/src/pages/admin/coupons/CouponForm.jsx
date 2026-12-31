import { useState } from 'react';
import { Modal } from '../../../components/ui/Modal.jsx';
import { patch, post } from '../../../services/apiHelper.js';
import { ADMIN_COUPON, ADMIN_COUPONS } from '../../../services/endpoints.js';
import { errorText } from '../../../utils/apiError.js';

// ---- Admin: create or edit a coupon. POST /admin/coupons · PATCH /admin/coupons/:id with only the
// changed fields. Types, limits and wording come from GET /admin/coupons/meta. ----

const NUMBERS = ['value', 'minAmount', 'maxUses', 'maxUsesPerStudent'];

const text = (v) => (v == null ? '' : String(v));
// Local calendar day of a saved time, for <input type="date">.
const dayOf = (at) => (at ? new Date(new Date(at).getTime() - new Date(at).getTimezoneOffset() * 60000).toISOString().slice(0, 10) : '');
// The first day starts at midnight; the last day is included.
const startOf = (day) => (day ? new Date(`${day}T00:00:00`).toISOString() : null);
const endOf = (day) => (day ? new Date(`${day}T23:59:59.999`).toISOString() : null);

const formOf = (c, defaults) => ({
  code: c ? c.code : '',
  note: c ? c.note : '',
  type: c ? c.type : defaults.type,
  value: c ? text(c.value) : '',
  minAmount: c ? text(c.minAmount) : '',
  startsAt: c ? dayOf(c.startsAt) : '',
  endsAt: c ? dayOf(c.endsAt) : '',
  noExpiry: !(c && c.endsAt), // form only: saved as endsAt = null
  maxUses: c ? text(c.maxUses) : '',
  maxUsesPerStudent: c ? text(c.maxUsesPerStudent) : text(defaults.maxUsesPerStudent),
  isActive: c ? c.isActive : true,
});

const bodyOf = ({ noExpiry, ...f }) => ({
  ...f,
  code: f.code.trim().toUpperCase(),
  note: f.note.trim(),
  startsAt: startOf(f.startsAt),
  endsAt: noExpiry ? null : endOf(f.endsAt),
  ...Object.fromEntries(NUMBERS.map((k) => [k, f[k].trim() === '' ? null : Number(f[k])])),
});

export function CouponForm({ coupon, meta, onClose, onSaved }) {
  const { limits: L, types, currency, defaults, text: words } = meta;
  const [f, setF] = useState(() => formOf(coupon, defaults));
  const [errs, setErrs] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const type = types.find((t) => t.key === f.type);
  const set = (k) => (ev) => {
    const v = ev.target.type === 'checkbox' ? ev.target.checked : ev.target.value;
    setF((cur) => ({ ...cur, [k]: v }));
  };

  const body = bodyOf(f);
  const before = coupon && bodyOf(formOf(coupon, defaults));
  const changed = coupon ? Object.fromEntries(Object.entries(body).filter(([k, v]) => v !== before[k])) : body;
  const needsLastDay = !f.noExpiry && !f.endsAt;
  const dirty = Object.keys(changed).length > 0 || needsLastDay;

  const check = () => {
    const e = {};
    if (!body.code) e.code = 'Enter a code.';
    if (!Number.isInteger(body.value) || body.value < 1 || body.value > type.max) e.value = `Enter a whole number from 1 to ${type.max}.`;
    if (needsLastDay) e.endsAt = 'Choose the last day, or tick No expiry.';
    if (body.startsAt && body.endsAt && body.endsAt <= body.startsAt) e.endsAt = 'The last day must be after the first day.';
    return e;
  };

  const submit = async (ev) => {
    ev.preventDefault();
    if (busy || !dirty) return;
    setError('');
    const e = check();
    setErrs(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      await (coupon ? patch(ADMIN_COUPON(coupon.id), changed) : post(ADMIN_COUPONS, body));
      onSaved();
      onClose();
    } catch (err) {
      const details = (err.data && err.data.details) || [];
      if (details.length) setErrs(Object.fromEntries(details.map((d) => [d.field, d.message])));
      else setError(errorText(err, 'Could not save the coupon.'));
      setBusy(false);
    }
  };

  const Err = ({ k }) => (errs[k] ? <em>{errs[k]}</em> : null);
  const number = (k, label, hint, max) => (
    <label className="as-field">
      <span>{label}</span>
      <input type="number" min={1} max={max} step={1} value={f[k]} onChange={set(k)} aria-invalid={Boolean(errs[k])} />
      {hint && <small>{hint}</small>}
      <Err k={k} />
    </label>
  );

  return (
    <Modal
      title={coupon ? 'Edit coupon' : 'New coupon'}
      subtitle={coupon ? coupon.code : 'Works on the website and in My Purchases'}
      size="lg"
      onClose={busy ? () => {} : onClose}
      footer={
        <>
          <button type="button" className="sc-ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" form="coupon-form" className="dc-action" disabled={busy || !dirty}>
            {busy ? 'Saving…' : coupon ? 'Save changes' : 'Create coupon'}
          </button>
        </>
      }
    >
      <form id="coupon-form" className="as-form co-form" onSubmit={submit} noValidate>
        <div className="co-row">
          <label className="as-field">
            <span>Code</span>
            <input value={f.code} maxLength={L.code} autoFocus onChange={(e) => setF((cur) => ({ ...cur, code: e.target.value.toUpperCase().replace(/\s/g, '') }))} placeholder="WELCOME10" aria-invalid={Boolean(errs.code)} />
            <small>{words.codeHint}</small>
            <Err k="code" />
          </label>
          <label className="as-field">
            <span>Note</span>
            <input value={f.note} maxLength={L.note} onChange={set('note')} placeholder="e.g. New year offer" />
            <small>Only admins see this (optional).</small>
            <Err k="note" />
          </label>
        </div>
        <div className="co-row">
          <label className="as-field">
            <span>Discount type</span>
            <select value={f.type} onChange={set('type')}>
              {types.map((t) => (
                <option key={t.key} value={t.key}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>
          {number('value', `Discount (${type.unit})`, f.type === 'percent' && Number(f.value) === 100 ? words.minimumNote : '', type.max)}
        </div>
        <div className="co-row">
          <label className="as-field">
            <span>First day</span>
            <input type="date" value={f.startsAt} onChange={set('startsAt')} />
            <small>Empty = works at once.</small>
            <Err k="startsAt" />
          </label>
          <div className="as-field">
            <span>
              <label htmlFor="co-ends">Last day</label>
            </span>
            <input id="co-ends" type="date" value={f.noExpiry ? '' : f.endsAt} min={f.startsAt || undefined} onChange={set('endsAt')} disabled={f.noExpiry} aria-invalid={Boolean(errs.endsAt)} />
            <label className="co-check">
              <input type="checkbox" checked={f.noExpiry} onChange={set('noExpiry')} /> No expiry
            </label>
            <small>{f.noExpiry ? 'Works until you disable it or its uses run out.' : 'This day is included.'}</small>
            <Err k="endsAt" />
          </div>
        </div>
        <div className="co-row three">
          {number('minAmount', `Minimum order (${currency.symbol})`, 'Empty = any order.', L.amount)}
          {number('maxUses', 'Total uses', 'Empty = no limit.', L.uses)}
          {number('maxUsesPerStudent', 'Uses per student', 'Empty = no limit.', L.uses)}
        </div>
        <label className="df-switch">
          <input type="checkbox" checked={f.isActive} onChange={set('isActive')} />
          <span>
            <b>Active</b>: students can use this code.
          </span>
        </label>
        {error && (
          <div className="cvx-msg err" role="alert">
            {error}
          </div>
        )}
      </form>
    </Modal>
  );
}
