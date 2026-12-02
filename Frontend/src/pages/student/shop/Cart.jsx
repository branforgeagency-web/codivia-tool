/* CODIVIA platform — Cart (student). The server prices the cart (POST /shop/cart/quote) every time it
   changes; the total shown and charged is always the server's. Pay = server order → Razorpay →
   server verification (useCheckout / store/checkoutSlice.js). */
import { useCallback, useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { Link } from 'react-router-dom';
import { PageLoader } from '../../../components/ui/PageLoader.jsx';
import { CheckoutStatus, DifficultyBadge, PriceTag, ShopEmpty } from '../../../components/shop/index.js';
import { useReference, workTypeInfo } from '../../../hooks/useReference.js';
import { useCart, useCheckout, useShopCatalog } from '../../../hooks/useShop.js';
import { post } from '../../../services/apiHelper.js';
import { SHOP_CART_QUOTE } from '../../../services/endpoints.js';
import { cartRepriced } from '../../../store/cartSlice.js';
import { PATHS } from '../../../routes/paths.js';

export default function Cart() {
  const dispatch = useDispatch();
  const shop = useShopCatalog();
  const cart = useCart();
  const checkout = useCheckout();
  const { ref } = useReference();
  const [quote, setQuote] = useState(null);
  const [quoteError, setQuoteError] = useState('');
  const idsKey = cart.ids.join(',');

  const requote = useCallback(async () => {
    const ids = idsKey ? idsKey.split(',') : [];
    if (!ids.length) return setQuote(null);
    setQuoteError('');
    try {
      const q = await post(SHOP_CART_QUOTE, { charts: ids });
      setQuote(q);
      dispatch(cartRepriced(q.items.filter((i) => !i.problem)));
    } catch (e) {
      setQuoteError(e.message || 'Could not price your cart.');
    }
  }, [idsKey, dispatch]);

  useEffect(() => {
    requote();
  }, [requote]);
  // A refused order (cart changed on the server, e.g. a chart was assigned meanwhile): price again.
  useEffect(() => {
    if (checkout.phase === 'error' && checkout.details) requote();
  }, [checkout.phase, checkout.details, requote]);
  useEffect(() => () => checkout.reset(), []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!shop.catalog) return <PageLoader label="Loading your cart" />;
  const { settings } = shop;
  const problemOf = new Map(((quote && quote.problems) || []).map((p) => [p.id, p]));
  const fresh = quote && quote.items.length === cart.count;
  const canPay = settings.enabled && fresh && !problemOf.size && quote.count > 0 && !checkout.busy;
  const pay = () => checkout.start(cart.ids);

  return (
    <div className="shop-page">
      <div className="page-head shop-head">
        <div>
          <h1>Your Cart</h1>
          <p>Prices are confirmed by the server before you pay.</p>
        </div>
        <Link to={PATHS.store} className="shop-btn ghost">
          <i className="bi bi-arrow-left" aria-hidden="true" /> Continue shopping
        </Link>
      </div>

      {!cart.count ? (
        <ShopEmpty
          icon="bi-cart3"
          title="Your cart is empty"
          text="Browse the Chart Store to add charts."
          action={
            <Link to={PATHS.store} className="shop-btn">
              Open the Chart Store
            </Link>
          }
        />
      ) : (
        <div className="shop-cart">
          <section className="card shop-cart-items">
            <div className="card-h">
              <h3>{cart.count + ' chart' + (cart.count === 1 ? '' : 's')}</h3>
              <button type="button" className="shop-btn ghost sm" onClick={cart.clear} disabled={checkout.busy}>
                Clear cart
              </button>
            </div>
            <ul>
              {cart.items.map((item) => {
                const problem = problemOf.get(item.id);
                return (
                  <li key={item.id} className={problem ? 'problem' : ''}>
                    <div className="shop-cart-main">
                      <b>{item.id}</b>
                      <span>{item.deptName}</span>
                      <DifficultyBadge value={item.difficulty} label={shop.difficultyLabel(item.difficulty)} />
                      <span className="shop-cart-type">{workTypeInfo(ref, item.workType).label + ' · ' + item.encounterType}</span>
                      {problem && <span className="shop-cart-problem">{problem.message}</span>}
                    </div>
                    <PriceTag amount={problem ? null : item.amount} money={shop.money} />
                    <button type="button" className="shop-icon-btn" onClick={() => cart.remove(item.id)} disabled={checkout.busy} aria-label={'Remove ' + item.id}>
                      <i className="bi bi-x-lg" aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>

          <aside className="card shop-summary">
            <h3>Order summary</h3>
            {quoteError && (
              <div className="cvx-msg err" role="alert">
                {quoteError}{' '}
                <button type="button" className="shop-link" onClick={requote}>
                  Retry
                </button>
              </div>
            )}
            {!quote ? (
              <PageLoader variant="inline" label="Pricing your cart" />
            ) : (
              <>
                <dl>
                  <div>
                    <dt>Charts</dt>
                    <dd>{quote.count}</dd>
                  </div>
                  <div className="total">
                    <dt>Total</dt>
                    <dd>{shop.money(quote.total)}</dd>
                  </div>
                </dl>
                {problemOf.size > 0 && (
                  <div className="cvx-msg err" role="status">
                    {problemOf.size + ' chart' + (problemOf.size === 1 ? '' : 's') + ' cannot be bought. '}
                    <button type="button" className="shop-link" onClick={() => problemOf.forEach((_, id) => cart.remove(id))}>
                      Remove {problemOf.size === 1 ? 'it' : 'them'}
                    </button>
                  </div>
                )}
                {!settings.enabled && <div className="cvx-msg err">{settings.messages.disabled}</div>}
                <button type="button" className="shop-btn block" onClick={pay} disabled={!canPay}>
                  {checkout.busy ? <span className="shop-spin sm" aria-hidden="true" /> : <i className="bi bi-shield-lock" aria-hidden="true" />}
                  {'Pay ' + shop.money(quote.total)}
                </button>
                <p className="shop-secure">
                  <i className="bi bi-lock-fill" aria-hidden="true" /> Secure payment by Razorpay. Card and UPI details never reach CODIVIA.
                </p>
              </>
            )}
          </aside>
        </div>
      )}

      <CheckoutStatus checkout={checkout} money={shop.money} onClose={checkout.reset} onRetry={{ pay, refresh: checkout.refresh }} />
    </div>
  );
}
