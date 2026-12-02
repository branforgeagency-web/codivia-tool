/* CODIVIA platform — My Orders (student): every order with its status, charts and payment.
   Data: GET /orders (paged; status tabs with counts from the API). */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { PageLoader } from '../../../components/ui/PageLoader.jsx';
import { Pagination } from '../../../components/ui/Pagination.jsx';
import { OrderCard, ShopEmpty } from '../../../components/shop/index.js';
import { useApiList } from '../../../hooks/useApiList.js';
import { useShopCatalog } from '../../../hooks/useShop.js';
import { ORDERS } from '../../../services/endpoints.js';
import { PATHS } from '../../../routes/paths.js';

export default function MyOrders() {
  const shop = useShopCatalog();
  const [status, setStatus] = useState('all');
  const list = useApiList(ORDERS, { params: { status } });
  const filters = (list.data && list.data.filters) || [];

  return (
    <div className="shop-page">
      <div className="page-head shop-head">
        <div>
          <h1>My Orders</h1>
          <p>Your chart purchases and their payment status.</p>
        </div>
        <Link to={PATHS.store} className="shop-btn">
          <i className="bi bi-bag-plus" aria-hidden="true" /> Chart Store
        </Link>
      </div>

      {filters.length > 0 && (
        <div className="shop-seg" role="tablist" aria-label="Order status">
          {filters.map((f) => (
            <button key={f.key} type="button" role="tab" aria-selected={status === f.key} className={status === f.key ? 'on' : ''} onClick={() => setStatus(f.key)}>
              {f.label}
              <small>{f.count}</small>
            </button>
          ))}
        </div>
      )}

      {list.error && !list.data ? (
        <div className="cvx-msg err" role="alert">
          {list.error}
        </div>
      ) : !list.data || !shop.settings ? (
        <PageLoader variant="inline" label="Loading your orders" />
      ) : !list.results.length ? (
        <ShopEmpty icon="bi-receipt" title="No orders here" text={status === 'all' ? 'Charts you buy will be listed here.' : 'Nothing with this status.'} />
      ) : (
        <div>
          <div className="shop-orders">
            {list.results.map((o) => (
              <OrderCard key={o.id} order={o} money={shop.money} difficultyLabel={shop.difficultyLabel} />
            ))}
          </div>
          <Pagination {...list.pagerProps} itemLabel="orders" />
        </div>
      )}
    </div>
  );
}
