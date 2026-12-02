/* CODIVIA platform — student dashboard card: charts bought, amount spent, latest orders and a link
   to the store. Data: GET /orders/summary. */
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { get } from '../../services/apiHelper.js';
import { ORDERS_SUMMARY } from '../../services/endpoints.js';
import { PATHS } from '../../routes/paths.js';
import { useShopCatalog } from '../../hooks/useShop.js';
import { OrderCard } from './OrderCard.jsx';

export function PurchasesCard() {
  const { money, settings } = useShopCatalog();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    get(ORDERS_SUMMARY)
      .then(setData)
      .catch((e) => setError(e.message || 'Could not load your purchases.'));
  }, []);
  if (error) return null; // the dashboard still works without this card
  if (!data || !settings) return null;

  return (
    <section className="card shop-dash">
      <div className="card-h">
        <h3>My Purchases</h3>
        <Link to={PATHS.store} className="shop-btn sm">
          <i className="bi bi-bag-plus" aria-hidden="true" /> Buy more charts
        </Link>
      </div>
      <div className="shop-dash-stats">
        <div>
          <span>Charts bought</span>
          <b>{data.chartsBought}</b>
        </div>
        <div>
          <span>Paid orders</span>
          <b>{data.paidOrders}</b>
        </div>
        <div>
          <span>Total spent</span>
          <b>{money(data.spent)}</b>
        </div>
      </div>
      {data.recent.length > 0 ? (
        <div className="shop-dash-list">
          {data.recent.map((o) => (
            <OrderCard key={o.id} order={o} money={money} compact />
          ))}
          <Link to={PATHS.orders} className="shop-link">
            All orders <i className="bi bi-arrow-right" aria-hidden="true" />
          </Link>
        </div>
      ) : (
        <p className="shop-dash-empty">Pick charts from any department and difficulty in the Chart Store. They join My Charts as soon as payment is confirmed.</p>
      )}
    </section>
  );
}
