/* CODIVIA platform — one chart in the store: preview fields only (ID, department, difficulty, work
   type, OP/IP), price and the cart action. `chart.problem` (from the API) says why it can't be
   bought: owned | allocated | unavailable | noPrice, with `chart.message` as the wording. */
import { DifficultyBadge, PriceTag } from './ShopBits.jsx';

export function ShopChartCard({ chart, inCart, cartFull, money, difficultyLabel, workTypeLabel, onAdd, onRemove }) {
  const blocked = Boolean(chart.problem);
  return (
    <article className={'shop-card' + (inCart ? ' in-cart' : '') + (blocked ? ' blocked' : '')}>
      <header>
        <span className="shop-card-id">{chart.id}</span>
        <DifficultyBadge value={chart.difficulty} label={difficultyLabel(chart.difficulty)} />
      </header>
      <div className="shop-card-dept">{chart.deptName}</div>
      <ul className="shop-card-meta">
        <li>
          <i className="bi bi-briefcase" aria-hidden="true" /> {workTypeLabel(chart.workType)}
        </li>
        <li>
          <i className="bi bi-hospital" aria-hidden="true" /> {chart.encounterType}
        </li>
      </ul>
      <footer>
        <PriceTag amount={chart.amount} money={money} />
        {blocked ? (
          <span className="shop-card-note">{chart.message}</span>
        ) : inCart ? (
          <button type="button" className="shop-btn ghost sm" onClick={() => onRemove(chart.id)}>
            <i className="bi bi-check2" aria-hidden="true" /> In cart
          </button>
        ) : (
          <button type="button" className="shop-btn sm" onClick={() => onAdd(chart)} disabled={cartFull} title={cartFull ? 'Your cart is full' : undefined}>
            <i className="bi bi-cart-plus" aria-hidden="true" /> Add
          </button>
        )}
      </footer>
    </article>
  );
}
