import { useEffect, useState } from 'react';
import { Loader } from '../../../components/ui/Loader.jsx';
import { Modal } from '../../../components/ui/Modal.jsx';
import { formatMoney } from '../../../components/purchases/PurchaseTable.jsx';
import { useSingleFlight } from '../../../hooks/useSingleFlight.js';
import { post } from '../../../services/apiHelper.js';
import { STORE_QUOTE } from '../../../services/endpoints.js';
import { storeErrorText } from '../../../utils/apiError.js';

// ---- Price check before paying: the server's price, an optional coupon, then Pay.
// item: { packageId }. Closes itself through onPay({ …item, couponCode }). ----

export function CheckoutDialog({ item, currency, onPay, onClose }) {
  const [quote, setQuote] = useState(null);
  const [error, setError] = useState('');
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState('');
  const [run, busy] = useSingleFlight();

  // A refused coupon keeps the last good price on screen.
  const load = (couponCode, onError) =>
    run(async () => {
      setError('');
      setCodeError('');
      try {
        const r = await post(STORE_QUOTE, { ...item, couponCode });
        setQuote(r.quote);
        setCode(r.quote.couponCode || '');
      } catch (e) {
        onError(storeErrorText(e, 'Could not load the price.'));
      }
    });
  const start = () => load('', setError);

  useEffect(() => {
    start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const money = (n) => formatMoney(n, currency);
  const applied = quote && quote.couponCode;

  const apply = (ev) => {
    ev.preventDefault();
    if (code.trim()) load(code.trim(), setCodeError);
  };

  return (
    <Modal
      title="Your order"
      subtitle={quote ? quote.name : ''}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="sc-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="dc-action" disabled={!quote || busy} onClick={() => onPay({ ...item, couponCode: quote.couponCode || '' })}>
            {quote ? `Pay ${money(quote.amount)}` : 'Pay'}
          </button>
        </>
      }
    >
      {error ? (
        <div className="cvx-msg err" role="alert">
          {error}{' '}
          <button type="button" className="sc-ghost" onClick={start} disabled={busy}>
            Try again
          </button>
        </div>
      ) : !quote ? (
        <Loader label="Checking the price…" />
      ) : (
        <>
          <dl className="st-sum">
            <div>
              <dt>Charts</dt>
              <dd>{quote.chartCount}</dd>
            </div>
            <div>
              <dt>Access</dt>
              <dd>{quote.accessDays} days from payment</dd>
            </div>
            <div>
              <dt>Price</dt>
              <dd>{money(quote.price)}</dd>
            </div>
            {applied && (
              <div className="off">
                <dt>Coupon {quote.couponCode}</dt>
                <dd>−{money(quote.discount)}</dd>
              </div>
            )}
            <div className="total">
              <dt>To pay</dt>
              <dd>{money(quote.amount)}</dd>
            </div>
          </dl>
          <form className="st-coupon" onSubmit={apply}>
            <label htmlFor="st-code">Coupon code (optional)</label>
            <div>
              <input id="st-code" value={code} maxLength={30} autoComplete="off" disabled={Boolean(applied) || busy} aria-invalid={Boolean(codeError)} onChange={(e) => setCode(e.target.value.toUpperCase())} />
              {applied ? (
                <button type="button" className="sc-ghost" disabled={busy} onClick={start}>
                  Remove
                </button>
              ) : (
                <button type="submit" className="sc-ghost" disabled={busy || !code.trim()}>
                  {busy ? 'Checking…' : 'Apply'}
                </button>
              )}
            </div>
            {codeError && <em role="alert">{codeError}</em>}
          </form>
        </>
      )}
    </Modal>
  );
}
