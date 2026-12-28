// Razorpay's payment window. The script is loaded the first time it is needed.
const SCRIPT_URL = 'https://checkout.razorpay.com/v1/checkout.js';
const LOAD_TIMEOUT_MS = 15000;

let loading = null;

export function loadRazorpay() {
  if (typeof window.Razorpay === 'function') return Promise.resolve(window.Razorpay);
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      const fail = () => {
        clearTimeout(timer);
        script.remove();
        loading = null; // the next click tries again
        reject(new Error('Could not load the secure payment window. Check your connection and try again.'));
      };
      const timer = setTimeout(fail, LOAD_TIMEOUT_MS);
      script.src = SCRIPT_URL;
      script.async = true;
      script.onerror = fail;
      script.onload = () => {
        if (typeof window.Razorpay !== 'function') return fail();
        clearTimeout(timer);
        resolve(window.Razorpay);
      };
      document.body.appendChild(script);
    });
  }
  return loading;
}

// Opens the window for an order made by the server. Resolves once: { response } = paid (still checked by
// the server) or { failure } = closed (failure = the last failed attempt, or null). A failed attempt
// does not close the window: the student can try another method.
export function openRazorpay(Razorpay, checkout) {
  return new Promise((resolve) => {
    let failure = null;
    const razorpay = new Razorpay({
      key: checkout.key,
      order_id: checkout.orderId,
      amount: checkout.amount,
      currency: checkout.currency,
      name: checkout.name,
      description: checkout.description,
      ...(checkout.image ? { image: checkout.image } : {}),
      prefill: checkout.prefill,
      theme: { color: checkout.themeColor },
      timeout: checkout.timeoutSeconds,
      retry: { enabled: true },
      modal: { confirm_close: true, escape: false, backdropclose: false, ondismiss: () => resolve({ failure }) },
      handler: (response) => resolve({ response }),
    });
    razorpay.on('payment.failed', ({ error = {} } = {}) => {
      failure = { code: error.code || null, reason: error.description || error.reason || null };
    });
    razorpay.open();
  });
}
