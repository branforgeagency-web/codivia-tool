/* CODIVIA platform — admin chart prices. One price per difficulty (default row), optionally
   overridden per department; an empty department cell uses the default. Prices are typed in the
   main currency unit and sent in the smallest unit (paise). Data: GET / PUT /admin/shop/pricing. */
import { useEffect, useMemo, useState } from 'react';
import { PageLoader } from '../../components/ui/PageLoader.jsx';
import { get, put } from '../../services/apiHelper.js';
import { ADMIN_PRICING } from '../../services/endpoints.js';
import { formatMoney, fromMinor, toMinor } from '../../utils/money.js';

const cellKey = (dept, difficulty) => (dept || '*') + '|' + difficulty;

export default function AdminPricing() {
  const [grid, setGrid] = useState(null);
  const [draft, setDraft] = useState({}); // { 'DEPT|level': '49.00' } edited cells only
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    get(ADMIN_PRICING)
      .then(setGrid)
      .catch((e) => setError(e.message));
  }, []);

  const changes = useMemo(() => {
    if (!grid) return [];
    return Object.entries(draft)
      .map(([key, text]) => {
        const [d, difficulty] = key.split('|');
        const dept = d === '*' ? null : d;
        const row = grid.rows.find((r) => r.dept === dept);
        return { dept, difficulty, text, amount: toMinor(text, grid.minorUnits), before: row.prices[difficulty].amount };
      })
      .filter((c) => c.amount !== c.before); // an emptied cell = null = remove that price
  }, [draft, grid]);
  const invalid = changes.filter((c) => Number.isNaN(c.amount) || c.amount > grid.maxPrice);

  const save = async () => {
    setBusy(true);
    setError('');
    setSaved('');
    try {
      const next = await put(ADMIN_PRICING, { prices: changes.map(({ dept, difficulty, amount }) => ({ dept, difficulty, amount })) });
      setGrid(next);
      setDraft({});
      setSaved(changes.length + ' price' + (changes.length === 1 ? '' : 's') + ' saved.');
    } catch (e) {
      setError(e.message);
    }
    setBusy(false);
  };

  if (error && !grid) return <div className="cvx-msg err" role="alert">{error}</div>;
  if (!grid) return <PageLoader label="Loading prices" />;
  const money = (v) => formatMoney(v, grid);
  const valueOf = (dept, difficulty, cell) => {
    const k = cellKey(dept, difficulty);
    return k in draft ? draft[k] : fromMinor(cell.amount, grid.minorUnits);
  };

  return (
    <div className="shop-page">
      <div className="page-head">
        <h1>Chart Prices</h1>
        <p>
          {'Set a price per difficulty in ' + grid.currency + '. A department left empty uses the default row. Leave the default empty to stop selling that difficulty. Paid orders keep the price they were bought at.'}
        </p>
      </div>
      {error && (
        <div className="cvx-msg err" role="alert">
          {error}
        </div>
      )}
      {saved && (
        <div className="cvx-msg ok" role="status">
          {saved}
        </div>
      )}
      <section className="card">
        <div className="shop-pricing-wrap">
          <table className="shop-pricing">
            <thead>
              <tr>
                <th scope="col">Department</th>
                {grid.difficulties.map((d) => (
                  <th key={d.key} scope="col">
                    {d.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {grid.rows.map((row) => (
                <tr key={row.dept || 'default'} className={row.dept ? (row.isActive ? '' : 'inactive') : 'default'}>
                  <th scope="row">
                    {row.name}
                    {row.dept && !row.isActive && <small> (inactive)</small>}
                  </th>
                  {grid.difficulties.map((d) => {
                    const cell = row.prices[d.key];
                    const k = cellKey(row.dept, d.key);
                    const value = valueOf(row.dept, d.key, cell);
                    const bad = invalid.some((c) => cellKey(c.dept, c.difficulty) === k);
                    return (
                      <td key={d.key}>
                        <input
                          inputMode="decimal"
                          value={value}
                          placeholder={cell.inherited && cell.effective !== null ? money(cell.effective) : '—'}
                          onChange={(e) => setDraft((m) => ({ ...m, [k]: e.target.value }))}
                          aria-label={row.name + ' ' + d.label + ' price'}
                          aria-invalid={bad || undefined}
                          className={(bad ? 'bad' : '') + (k in draft ? ' edited' : '')}
                        />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="shop-pricing-foot">
          <span>{invalid.length ? 'Enter amounts like 49 or 49.50 (max ' + money(grid.maxPrice) + ').' : changes.length ? changes.length + ' unsaved change' + (changes.length === 1 ? '' : 's') : 'No changes'}</span>
          <button type="button" className="shop-btn ghost" onClick={() => setDraft({})} disabled={!changes.length || busy}>
            Undo
          </button>
          <button type="button" className="shop-btn" onClick={save} disabled={!changes.length || invalid.length > 0 || busy}>
            {busy ? 'Saving…' : 'Save prices'}
          </button>
        </div>
      </section>
    </div>
  );
}
