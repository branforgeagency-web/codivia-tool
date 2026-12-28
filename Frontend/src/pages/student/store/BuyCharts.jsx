import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatMoney } from '../../../components/purchases/PurchaseTable.jsx';
import { ErrorState } from '../../../components/ui/ErrorState.jsx';
import { PageLoader } from '../../../components/ui/PageLoader.jsx';
import { useSession } from '../../../context/SessionContext.jsx';
import { useCheckout } from '../../../hooks/useCheckout.js';
import { PATHS } from '../../../routes/paths.js';
import { get } from '../../../services/apiHelper.js';
import { STORE } from '../../../services/endpoints.js';
import { errorText } from '../../../utils/apiError.js';
import { PackageCard } from '../../admin/packages/PackageCard.jsx';
import '../../admin/packages/packages.css';
import '../choose-charts.css';
import { CheckoutDialog } from './CheckoutDialog.jsx';
import './store.css';

// ---- Student: packages on sale, the Buy charts tab of Choose Charts and My Purchases; the charts are chosen after
// paying. Prices and wording come from GET /store; payment: hooks/useCheckout.js. ----

const STEP_TEXT = {
  preparing: 'Opening the secure payment window…',
  paying: 'Complete the payment in the Razorpay window.',
  verifying: 'Checking your payment. Please keep this page open.',
  confirming: 'Waiting for your bank to confirm the payment…',
};

export function BuyCharts() {
  const { session, refreshAllocations } = useSession();
  const userId = session.user.uid;
  const [store, setStore] = useState(null);
  const [error, setError] = useState('');
  const [order, setOrder] = useState(null); // item shown in the checkout dialog

  const load = useCallback(async () => {
    setError('');
    try {
      setStore(await get(STORE));
    } catch (e) {
      setError(errorText(e, 'Could not load the store.'));
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const checkout = useCheckout({
    userId,
    onPaid: () => {
      load();
      refreshAllocations();
    },
  });
  const { step } = checkout;
  // The payment messages are at the top; the student may have paid from further down.
  const top = useRef(null);
  useEffect(() => {
    if (step !== 'idle' && top.current) top.current.scrollIntoView({ block: 'center' });
  }, [step]);
  // A refused or cancelled payment may mean the page is out of date.
  useEffect(() => {
    if (step === 'failed') load();
  }, [step, load]);

  if (error && !store) return <ErrorState variant="inline" title="Couldn't load the packages" message={error} onRetry={load} />;
  if (!store) return <PageLoader variant="inline" label="Loading packages" />;

  const { text, currency, balance, packages } = store;
  const locked = checkout.busy || !store.ready;
  const paidFor = checkout.payment;

  const buy = (item) => {
    checkout.reset();
    setOrder(item);
  };

  return (
    <div className="st-page">
      <div ref={top} />
      {!store.ready && (
        <div className="cvx-msg err" role="alert">
          {text.off}
        </div>
      )}
      {checkout.busy && (
        <div className="cc-banner" role="status">
          <span className="st-working">
            <i className="bi bi-arrow-repeat" aria-hidden="true" /> {checkout.message || STEP_TEXT[step]}
          </span>
        </div>
      )}
      {step === 'failed' && (
        <div className="cvx-msg err" role="alert">
          {checkout.message}
        </div>
      )}
      {step === 'paid' && paidFor && (
        <div className="cc-banner st-paid" role="status">
          <span>
            <b>Payment received.</b> {paidFor.packageName} · {formatMoney(paidFor.amount, currency)}.
          </span>
          <Link className="btn btn-teal" to={PATHS.chooseCharts}>
            Choose my charts
          </Link>
        </div>
      )}
      {balance.left > 0 && step !== 'paid' && (
        <div className="cc-banner" role="status">
          <span>{text.freeBalance.replace('{left} chart(s)', `${balance.left} chart${balance.left === 1 ? '' : 's'}`)}</span>
          <Link className="btn btn-ghost" to={PATHS.chooseCharts}>
            Choose charts
          </Link>
        </div>
      )}

      <section aria-labelledby="st-packages">
        <h2 id="st-packages">{text.packagesTitle}</h2>
        <p className="cc-note">{packages.length ? text.packagesNote : text.noPackages}</p>
        <div className="st-packages">
          {packages.map((p) => (
            <PackageCard key={p.id} pkg={p} currency={currency} disabled={locked} onBuy={() => buy({ packageId: p.id })} />
          ))}
        </div>
      </section>

      {order && (
        <CheckoutDialog
          item={order}
          currency={currency}
          onClose={() => setOrder(null)}
          onPay={(item) => {
            setOrder(null);
            checkout.pay(item);
          }}
        />
      )}
    </div>
  );
}
