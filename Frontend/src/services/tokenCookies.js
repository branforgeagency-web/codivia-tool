// Inside the ThoughtFlows portal (an iframe on another site) browsers block this site's cookies, so
// the access token is kept in sessionStorage there instead. `?embed=<id>` on the iframe address
// names the portal student: a different student on the same device starts signed out.
const FRAMED = (() => {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
})();
const ACCESS_STORE = 'codivia_access';
const EMBED_KEY = 'codivia_embed';

const store = () => {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
};

const ACCESS_COOKIE = 'codivia_access_token';
const REFRESH_KEY = 'codivia_refresh_token';

export function getAccessToken() {
  if (FRAMED) {
    try {
      const saved = JSON.parse(store()?.getItem(ACCESS_STORE) || 'null');
      return saved && saved.token && new Date(saved.expiresAt) > new Date() ? saved.token : null;
    } catch {
      return null;
    }
  }
  const cookie = document.cookie.split('; ').find(value => value.startsWith(`${ACCESS_COOKIE}=`));
  return cookie ? decodeURIComponent(cookie.slice(ACCESS_COOKIE.length + 1)) : null;
}

export function setAccessToken(token, expiresAt) {
  const expiry = new Date(expiresAt);
  if (typeof token !== 'string' || !token || !Number.isFinite(expiry.getTime()) || expiry <= new Date()) {
    throw new Error('A valid access token and future expiry are required');
  }
  if (FRAMED) {
    try {
      store()?.setItem(ACCESS_STORE, JSON.stringify({ token, expiresAt: expiry.toISOString() }));
    } catch {
      /* storage unavailable: the API asks the user to sign in again */
    }
    return;
  }
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${ACCESS_COOKIE}=${encodeURIComponent(token)}; Path=/; Expires=${expiry.toUTCString()}; SameSite=Lax${secure}`;
}

export function clearAccessToken() {
  try {
    store()?.removeItem(ACCESS_STORE);
  } catch {
    /* ignore */
  }
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${ACCESS_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax${secure}`;
}

// The refresh token keeps the user signed in after the 15-minute access token expires.
// It is never sent as a cookie; only POST /auth/refresh-tokens and /auth/logout receive it.
// TODO: move it to an HttpOnly cookie set by the backend so page scripts cannot read it.
export function getRefreshToken() {
  try {
    return localStorage.getItem(REFRESH_KEY);
  } catch {
    return null;
  }
}

export function setRefreshToken(token) {
  try {
    localStorage.setItem(REFRESH_KEY, token);
  } catch {
    /* storage unavailable (private mode): the session lasts until the access token expires */
  }
}

export function clearRefreshToken() {
  try {
    localStorage.removeItem(REFRESH_KEY);
  } catch {
    /* ignore */
  }
}

// Store both tokens from a login / register / refresh response.
export function saveTokens(tokens) {
  setAccessToken(tokens.access.token, tokens.access.expiresAt);
  if (tokens.refresh?.token) setRefreshToken(tokens.refresh.token);
}

export function clearTokens() {
  clearAccessToken();
  clearRefreshToken();
}

// Portal student changed on this device (iframe ?embed=<id>): forget the previous student's session.
if (FRAMED) {
  try {
    const embed = new URLSearchParams(window.location.search).get('embed');
    const s = store();
    if (embed && s && s.getItem(EMBED_KEY) !== embed) {
      clearTokens();
      s.setItem(EMBED_KEY, embed);
    }
  } catch {
    /* ignore */
  }
}
