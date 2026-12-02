/* CODIVIA platform — Chart Store (student). Pick a department, filter by difficulty and work type,
   add charts to the cart. Data: GET /shop/catalog (departments, prices, settings) and
   GET /shop/charts (paged previews — never records, titles or answer keys). */
import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { PageLoader } from '../../../components/ui/PageLoader.jsx';
import { Pagination } from '../../../components/ui/Pagination.jsx';
import { CartLink, ShopChartCard, ShopEmpty } from '../../../components/shop/index.js';
import { useApiList } from '../../../hooks/useApiList.js';
import { useReference, workTypeInfo } from '../../../hooks/useReference.js';
import { useCart, useShopCatalog } from '../../../hooks/useShop.js';
import { SHOP_CHARTS } from '../../../services/endpoints.js';
import { PATHS } from '../../../routes/paths.js';

// Lowest and highest price of a department (null prices = not for sale).
const priceRange = (levels) => {
  const prices = levels.filter((l) => l.count && l.amount !== null).map((l) => l.amount);
  return prices.length ? [Math.min(...prices), Math.max(...prices)] : null;
};

export default function ChartStore() {
  const shop = useShopCatalog();
  const cart = useCart();
  const { ref } = useReference();
  const [params, setParams] = useSearchParams();
  const departments = (shop.catalog && shop.catalog.departments) || [];
  const dept = params.get('dept') || (departments[0] && departments[0].key) || '';
  const difficulty = params.get('level') || '';
  const workType = params.get('type') || '';
  const available = params.get('available') !== '0';
  const setParam = (key, value) =>
    setParams(
      (p) => {
        const next = new URLSearchParams(p);
        if (value === '' || value === null) next.delete(key);
        else next.set(key, value);
        return next;
      },
      { replace: true },
    );

  const list = useApiList(SHOP_CHARTS, { params: { dept, difficulty, workType, available }, limit: 12, enabled: Boolean(dept) });
  const current = departments.find((d) => d.key === dept);
  const workTypes = (ref && ref.workTypes) || [];
  const workTypeLabel = (key) => workTypeInfo(ref, key).label;
  const addable = useMemo(() => list.results.filter((c) => !c.problem && !cart.has(c.id)), [list.results, cart]);

  if (shop.error && !shop.catalog) return <div className="cvx-msg err" role="alert">{shop.error}</div>;
  if (!shop.catalog) return <PageLoader label="Loading the chart store" />;
  const { settings } = shop;

  return (
    <div className="shop-page">
      <div className="page-head shop-head">
        <div>
          <h1>Chart Store</h1>
          <p>Choose practice charts from any department and difficulty. Bought charts join My Charts as soon as your payment is confirmed.</p>
        </div>
        <CartLink count={cart.count} />
      </div>

      {!settings.enabled && (
        <div className="cvx-msg err" role="status">
          {settings.messages.disabled}
        </div>
      )}

      {!departments.length ? (
        <ShopEmpty icon="bi-shop" title="No charts for sale yet" text="Check back soon." />
      ) : (
        <>
          <div className="shop-depts" role="tablist" aria-label="Department">
            {departments.map((d) => {
              const range = priceRange(d.levels);
              return (
                <button
                  key={d.key}
                  type="button"
                  role="tab"
                  aria-selected={d.key === dept}
                  className={'shop-dept' + (d.key === dept ? ' on' : '')}
                  onClick={() => setParams(d.key === departments[0].key ? {} : { dept: d.key }, { replace: true })}
                >
                  <b>{d.name}</b>
                  <small>
                    {d.total + ' charts'}
                    {range ? ' · ' + (range[0] === range[1] ? shop.money(range[0]) : shop.money(range[0]) + '–' + shop.money(range[1])) : ' · not for sale'}
                  </small>
                </button>
              );
            })}
          </div>

          <div className="shop-filters">
            <div className="shop-seg" role="group" aria-label="Difficulty">
              <button type="button" className={!difficulty ? 'on' : ''} onClick={() => setParam('level', '')}>
                All levels
              </button>
              {(current ? current.levels : []).map((l) => (
                <button key={l.difficulty} type="button" className={difficulty === l.difficulty ? 'on' : ''} onClick={() => setParam('level', l.difficulty)} disabled={!l.count}>
                  {shop.difficultyLabel(l.difficulty)}
                  <small>{l.amount !== null ? shop.money(l.amount) : '—'}</small>
                </button>
              ))}
            </div>
            <select className="shop-select" value={workType} onChange={(e) => setParam('type', e.target.value)} aria-label="Work type">
              <option value="">All work types</option>
              {workTypes.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
            <label className="shop-check">
              <input type="checkbox" checked={available} onChange={(e) => setParam('available', e.target.checked ? '' : '0')} />
              Hide charts I already have
            </label>
            {addable.length > 0 && (
              <button
                type="button"
                className="shop-btn ghost sm"
                disabled={cart.isFull}
                onClick={() => addable.slice(0, cart.max - cart.count).forEach((c) => cart.add(c))}
              >
                <i className="bi bi-cart-plus" aria-hidden="true" /> Add all on this page
              </button>
            )}
          </div>

          {list.error && !list.data ? (
            <div className="cvx-msg err" role="alert">
              {list.error}
            </div>
          ) : !list.data ? (
            <PageLoader variant="inline" label="Loading charts" />
          ) : !list.results.length ? (
            <ShopEmpty icon="bi-search" title="No charts match" text="Try another difficulty or work type." />
          ) : (
            <div>
              <div className="shop-grid">
                {list.results.map((c) => (
                  <ShopChartCard
                    key={c.id}
                    chart={c}
                    inCart={cart.has(c.id)}
                    cartFull={cart.isFull}
                    money={shop.money}
                    difficultyLabel={shop.difficultyLabel}
                    workTypeLabel={workTypeLabel}
                    onAdd={cart.add}
                    onRemove={cart.remove}
                  />
                ))}
              </div>
              <Pagination {...list.pagerProps} itemLabel="charts" />
            </div>
          )}
        </>
      )}

      {cart.count > 0 && (
        <div className="shop-cartbar" role="region" aria-label="Cart">
          <span>
            <b>{cart.count}</b>
            {' chart' + (cart.count === 1 ? '' : 's') + ' in your cart'}
            {cart.isFull ? ' (full)' : ''}
          </span>
          <Link to={PATHS.cart} className="shop-btn">
            Go to cart <i className="bi bi-arrow-right" aria-hidden="true" />
          </Link>
        </div>
      )}
    </div>
  );
}
