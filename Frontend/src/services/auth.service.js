/* Backend authentication: sign in, sign up, current user, sign out. */
import { get, post } from './apiHelper';
import { LOGIN, LOGOUT, ME, REGISTER, SSO } from './endpoints';
import { clearTokens, getAccessToken, getRefreshToken, saveTokens } from './tokenCookies';
import { clearLocalDrafts } from '../offline/draftStore.js';

// Returns { user, tokens }; the tokens are stored, so later API calls are signed in.
export async function login(email, password) {
  const result = await post(LOGIN, { email, password }, { auth: false });
  saveTokens(result.tokens);
  return result;
}

// One-click sign-in from the ThoughtFlows portal: the page opens with ?sso=<ticket> (single use,
// 60 s). The ticket is removed from the address bar first, then traded for a normal session.
export async function signInFromSsoLink() {
  const url = new URL(window.location.href);
  const ticket = url.searchParams.get('sso');
  if (!ticket) return false;
  url.searchParams.delete('sso');
  window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
  // A different student may have been signed in on this device (shared lab PC): end that session.
  const previous = await getCurrentUser().catch(() => null);
  await logout();
  const result = await post(SSO, { ticket }, { auth: false });
  saveTokens(result.tokens);
  // Same as sign-out: the previous student's unsynced drafts must not stay on the device.
  if (previous && previous.id && previous.id !== result.user?.id) clearLocalDrafts(previous.id);
  return true;
}

// Sign-up only creates the student account ({ user }); they sign in afterwards.
// result.user.studentId is their Student ID.
export function register(name, email, password, phone, organization, organizationType) {
  return post(REGISTER, { name, email, password, phone, organization, organizationType }, { auth: false });
}

// The signed-in user, or null when there is no session (or it can't be renewed).
export async function getCurrentUser() {
  if (!getAccessToken() && !getRefreshToken()) return null;
  try {
    return await get(ME);
  } catch (err) {
    if (err.status === 401 || err.status === 403) {
      clearTokens();
      return null;
    }
    throw err;
  }
}

// Revokes the refresh token on the server, then forgets both tokens locally.
export async function logout() {
  const refreshToken = getRefreshToken();
  clearTokens();
  if (!refreshToken) return;
  try {
    await post(LOGOUT, { refreshToken }, { auth: false });
  } catch {
    /* already expired or revoked: nothing left to end */
  }
}
