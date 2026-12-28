import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PurchaseTable } from '../../components/purchases/PurchaseTable.jsx';
import { ErrorState } from '../../components/ui/ErrorState.jsx';
import { PageTabs } from '../../components/ui/PageTabs.jsx';
import { PageLoader } from '../../components/ui/PageLoader.jsx';
import { StatTile, StatTiles } from '../../components/ui/StatTile.jsx';
import { get } from '../../services/apiHelper.js';
import { errorText } from '../../utils/apiError.js';
import { MY_PURCHASES } from '../../services/endpoints.js';
import { PATHS } from '../../routes/paths.js';
import { BuyCharts } from './store/BuyCharts.jsx';

// ---- Student: My Purchases, two tabs: /my-purchases and /my-purchases/buy (store/BuyCharts.jsx, as on Choose Charts). Lists everything bought here or on the website (GET /my-purchases). ----

const ICON = {
  cart: 'M6 6h15l-1.5 9h-12zM6 6 5 3H2M9 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM18 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2z',
  check: 'M20 6 9 17l-5-5',
  clock: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 6v6l4 2',
};

const TABS = [
  { value: 'bought', label: 'My purchases', path: PATHS.myPurchases },
  { value: 'buy', label: 'Buy charts', path: PATHS.myPurchasesBuy },
];

export default function MyPurchases({ tab = 'bought' }) {
  return (
    <div className="my-charts">
      <div className="page-head">
        <div className="charts-eyebrow">Your practice workspace</div>
        <h1>My Purchases</h1>
        <p>The packages you bought and when they end, or buy more charts.</p>
      </div>
      <PageTabs tabs={TABS} value={tab} label="My purchases or buy charts">
        {tab === 'buy' ? <BuyCharts /> : <Bought />}
      </PageTabs>
    </div>
  );
}

function Bought() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    setError('');
    get(MY_PURCHASES)
      .then((r) => live && setData(r))
      .catch((e) => live && setError(errorText(e, 'Could not load your purchases.')));
    return () => {
      live = false;
    };
  }, [attempt]);

  if (error) return <ErrorState variant="inline" title="Couldn't load your purchases" message={error} onRetry={() => setAttempt((n) => n + 1)} />;
  if (!data) return <PageLoader variant="inline" label="Loading purchases" />;

  const s = data.statistics;
  return (
    <div className="pu-page">
      <StatTiles>
        <StatTile lead icon={ICON.cart} label="Purchases" value={s.all} caption="bought" />
        <StatTile icon={ICON.check} label="Active" value={s.active} caption="access open" />
        <StatTile icon={ICON.clock} label="Expired" value={s.expired} caption={s.refunded ? `${s.refunded} refunded` : 'access ended'} />
      </StatTiles>
      <div className="charts-section-head">
        <div>
          <h2>{data.text.myTitle}</h2>
          <p>{data.text.mySubtitle}</p>
        </div>
        <Link className="btn btn-teal pu-buy" to={PATHS.myPurchasesBuy}>
          Buy more
        </Link>
      </div>
      <div className="pu-section">
        <PurchaseTable rows={data.results} states={data.states} currency={data.currency} text={data.text} />
      </div>
    </div>
  );
}
