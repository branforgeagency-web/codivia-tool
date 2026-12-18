// Number / date / text helpers shared by every billing screen.

const MONEY = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const money = (n) => (n === null || n === undefined || n === '' ? '' : MONEY.format(Number(n) || 0));

const asDate = (v) => (v ? new Date(v) : null);
const pad = (n) => String(n).padStart(2, '0');

// Stored dates are calendar days (UTC noon), so read them in UTC.
export const date = (v) => {
  const d = asDate(v);
  return d ? `${pad(d.getUTCMonth() + 1)}/${pad(d.getUTCDate())}/${d.getUTCFullYear()}` : '';
};
export const shortDate = (v) => {
  const d = asDate(v);
  return d ? `${d.getUTCMonth() + 1}/${d.getUTCDate()}/${d.getUTCFullYear()}` : '';
};
export const time = (v) => {
  const d = asDate(v);
  return d ? d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }) : '';
};
// "October 11, 2026"
export const longDay = (v) => {
  const d = asDate(v);
  return d ? d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : '';
};
export const dayLabel = (v) => {
  const d = asDate(v);
  return d ? d.toLocaleDateString('en-US', { month: 'long', day: 'numeric' }) : '';
};

// Real moments (notes, history entries) in the user's own time: "05/26/2026 11:42 AM".
export const localDate = (v) => {
  const d = asDate(v);
  return d && !Number.isNaN(d.getTime()) ? `${pad(d.getMonth() + 1)}/${pad(d.getDate())}/${d.getFullYear()}` : '';
};
export const dateTime = (v) => {
  const day = localDate(v);
  return day ? `${day} ${time(v)}` : '';
};

// "{n} of {total}" → filled from vars.
export const fill = (text, vars = {}) => String(text || '').replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));

export const initials = (name = '') =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');

export const ageOf = (dob) => {
  const d = asDate(dob);
  if (!d) return '';
  const now = new Date();
  let a = now.getUTCFullYear() - d.getUTCFullYear();
  if (now.getUTCMonth() < d.getUTCMonth() || (now.getUTCMonth() === d.getUTCMonth() && now.getUTCDate() < d.getUTCDate())) a -= 1;
  return `${a} y.o.`;
};
