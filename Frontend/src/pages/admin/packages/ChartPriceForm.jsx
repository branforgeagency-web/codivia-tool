import { useCallback, useEffect, useState } from 'react';
import { Modal } from '../../../components/ui/Modal.jsx';
import { useSingleFlight } from '../../../hooks/useSingleFlight.js';
import { get, put } from '../../../services/apiHelper.js';
import { ADMIN_CHART_PRICES } from '../../../services/endpoints.js';
import { errorText } from '../../../utils/apiError.js';

// ---- Admin: price of one chart per difficulty, for the cart on Buy Charts.
// GET / PUT /admin/chart-prices. An empty price = that difficulty is not sold on its own. ----

const whole = (v, max) => /^\d+$/.test(v) && Number(v) >= 1 && Number(v) <= max;

export function ChartPriceForm({ onClose, onSaved }) {
  const [data, setData] = useState(null);
  const [f, setF] = useState(null); // { [level]: '20', accessDays: '30' }
  const [error, setError] = useState('');
  const [run, busy] = useSingleFlight();

  const load = useCallback(async () => {
    setError('');
    try {
      const r = await get(ADMIN_CHART_PRICES);
      setData(r);
      setF({ ...Object.fromEntries(r.levels.map((l) => [l.key, r.prices[l.key] == null ? '' : String(r.prices[l.key])])), accessDays: String(r.accessDays) });
    } catch (e) {
      setError(errorText(e, 'Could not load the prices.'));
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const set = (k) => (e) => setF((cur) => ({ ...cur, [k]: e.target.value.trim() }));
  const save = (ev) => {
    ev.preventDefault();
    const { levels, limits } = data;
    if (levels.some((l) => f[l.key] && !whole(f[l.key], limits.price))) return setError(`Enter whole prices from 1 to ${limits.price}, or leave them empty.`);
    if (!whole(f.accessDays, limits.accessDays)) return setError(`Enter the access days, 1 to ${limits.accessDays}.`);
    return run(async () => {
      setError('');
      try {
        await put(ADMIN_CHART_PRICES, { prices: Object.fromEntries(levels.map((l) => [l.key, f[l.key] ? Number(f[l.key]) : null])), accessDays: Number(f.accessDays) });
        onSaved();
        onClose();
      } catch (e) {
        setError(errorText(e, 'Could not save the prices.'));
      }
    });
  };

  return (
    <Modal
      title="Price per chart"
      subtitle="Single charts students add to their cart on Buy Charts"
      onClose={busy ? () => {} : onClose}
      footer={
        <>
          <button type="button" className="sc-ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" form="chart-price-form" className="dc-action" disabled={!data || busy}>
            {busy ? 'Saving…' : 'Save prices'}
          </button>
        </>
      }
    >
      {!f && !error && <p role="status">Loading the prices…</p>}
      {f && (
        <form id="chart-price-form" className="as-form" onSubmit={save} noValidate>
          {data.levels.map((l) => (
            <label key={l.key} className="as-field">
              <span>
                {l.label} ({data.currency.symbol} per chart)
              </span>
              <input type="number" min={1} max={data.limits.price} value={f[l.key]} onChange={set(l.key)} placeholder="Not sold on its own" />
            </label>
          ))}
          <label className="as-field">
            <span>Access days</span>
            <input type="number" min={1} max={data.limits.accessDays} value={f.accessDays} onChange={set('accessDays')} />
            <small>Counted from the day of payment. Charts already bought do not change.</small>
          </label>
        </form>
      )}
      {error && (
        <div className="cvx-msg err" role="alert">
          {error}{' '}
          {!f && (
            <button type="button" className="sc-ghost" onClick={load}>
              Try again
            </button>
          )}
        </div>
      )}
    </Modal>
  );
}
