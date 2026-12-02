/* CODIVIA platform — money formatting. Amounts from the API are integers in the currency's
   smallest unit (paise); `settings` = { currency, minorUnits, locale } from the API (never hard-coded). */

const formatters = new Map();
const formatterOf = (currency, locale) => {
  const key = currency + '|' + locale;
  if (!formatters.has(key)) formatters.set(key, new Intl.NumberFormat(locale, { style: 'currency', currency, maximumFractionDigits: 2 }));
  return formatters.get(key);
};

// formatMoney(4900, { currency: 'INR', minorUnits: 100, locale: 'en-IN' }) -> "₹49"
export function formatMoney(amount, settings) {
  if (amount === null || amount === undefined || !settings || !settings.currency) return '—';
  return formatterOf(settings.currency, settings.locale).format(amount / (settings.minorUnits || 1));
}

// Admin price inputs: "49.50" <-> 4950 (integers only, so no floating-point drift).
export const toMinor = (text, minorUnits) => {
  const t = String(text ?? '').trim();
  if (t === '') return null;
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return NaN;
  return Math.round(Number(t) * minorUnits);
};
export const fromMinor = (amount, minorUnits) => (amount === null || amount === undefined ? '' : String(amount / minorUnits));
