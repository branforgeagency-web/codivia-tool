import { useEffect, useState } from 'react';
import { PurchaseTable } from '../../components/purchases/PurchaseTable.jsx';
import { PageLoader } from '../../components/ui/PageLoader.jsx';
import { StatTile, StatTiles } from '../../components/ui/StatTile.jsx';
import { get } from '../../services/apiHelper.js';
import { errorText } from '../../utils/apiError.js';
import { MY_PURCHASES } from '../../services/endpoints.js';

// ---- Student: My Purchases (route /my-purchases). Packages bought on the home site; data GET /my-purchases. ----

const ICON = {
  cart: 'M6 6h15l-1.5 9h-12zM6 6 5 3H2M9 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM18 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2z',
  check: 'M20 6 9 17l-5-5',
  clock: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 6v6l4 2',
};

export default function MyPurchases() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let live = true;
    get(MY_PURCHASES)
      .then((r) => live && setData(r))
      .catch((e) => live && setError(errorText(e, 'Could not load your purchases.')));
    return () => {
      live = false;
    };
  }, []);

  if (error) {
    return (
      <div className="cvx-msg err" role="alert">
        {error}
      </div>
    );
  }
  if (!data) return <PageLoader variant="inline" label="Loading purchases" />;

  const s = data.statistics;
  return (
    <div className="pu-page">
      <div className="page-head">
        <h1>{data.text.myTitle}</h1>
        <p>{data.text.mySubtitle}</p>
      </div>
      <StatTiles>
        <StatTile lead icon={ICON.cart} label="Packages" value={s.all} caption="bought" />
        <StatTile icon={ICON.check} label="Active" value={s.active} caption="access open" />
        <StatTile icon={ICON.clock} label="Expired" value={s.expired} caption={s.refunded ? `${s.refunded} refunded` : 'access ended'} />
      </StatTiles>
      <div className="pu-section">
        <PurchaseTable rows={data.results} states={data.states} currency={data.currency} text={data.text} />
      </div>
    </div>
  );
}
