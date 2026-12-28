// Readable message for a failed API call. The server's own message is used when it answered; offline,
// unreachable-server and server-crash cases get a message here, because the server's wording cannot
// arrive when the server cannot be reached.
export function errorText(e, fallback = 'Something went wrong. Please try again.') {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return 'You are offline. Reconnect and try again.';
  if (!e) return fallback;
  if (e.status == null && e instanceof TypeError) return 'Cannot reach the server. Check your connection and try again.';
  if (e.status >= 500) return 'The server had a problem. Please try again in a moment.';
  const detail = e.data && Array.isArray(e.data.details) && e.data.details[0] && e.data.details[0].message;
  return (detail && e.message === 'Validation failed' ? detail : e.message) || detail || fallback;
}

// Buy Charts: a 503 there carries a message written for the student ("You have not been charged …").
export const storeErrorText = (e, fallback) => (e && e.status === 503 && e.message ? e.message : errorText(e, fallback));

// 409: the screen is out of date (already sent, answered elsewhere, resubmitted …).
export const isConflict = (e) => Boolean(e && e.status === 409);
