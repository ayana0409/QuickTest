import Cookies from 'js-cookie';

export const AUTH_COOKIE_NAME = 'quick-test-access-token';

/**
 * Clean up legacy client-readable auth cookies left over from pre-HttpOnly sessions.
 */
export const removeLegacyAuthCookies = (): void => {
  if (typeof window === 'undefined') return;
  Cookies.remove('access_token', { path: '/' });
  Cookies.remove('refresh_token', { path: '/' });
};
