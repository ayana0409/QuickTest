import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { isSafeInternalPath } from './lib/redirect';

const AUTH_COOKIE_NAME = 'quick-test-access-token';
const REFRESH_COOKIE_NAME = 'quick-test-refresh-token';

// Protected routes requiring authentication
const PROTECTED_PREFIXES = ['/admin', '/teacher', '/student', '/profile'];

// Guest-only auth routes
const AUTH_ROUTES = ['/login', '/register'];

/**
 * Next.js Edge Middleware for Server-side Route Protection.
 * Allows silent token refresh when the refresh cookie is still present.
 */
export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const accessToken = request.cookies.get(AUTH_COOKIE_NAME)?.value;
  const refreshToken = request.cookies.get(REFRESH_COOKIE_NAME)?.value;
  const hasAccessCookie = Boolean(accessToken && accessToken.trim().length > 0);
  const hasRefreshCookie = Boolean(refreshToken && refreshToken.trim().length > 0);
  const hasSessionCookie = hasAccessCookie || hasRefreshCookie;

  // 1. Check if user is accessing protected routes without any session cookie
  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );

  if (isProtected && !hasSessionCookie) {
    const loginUrl = new URL('/login', request.url);
    const callbackUrl = `${pathname}${search}`;
    loginUrl.searchParams.set('callbackUrl', callbackUrl);
    return NextResponse.redirect(loginUrl);
  }

  // 2. Auth routes (/login, /register):
  // Only auto-redirect away when an active access cookie is already present
  if (AUTH_ROUTES.includes(pathname) && hasAccessCookie) {
    const rawCallback =
      request.nextUrl.searchParams.get('callbackUrl') ||
      request.nextUrl.searchParams.get('redirect');

    if (isSafeInternalPath(rawCallback)) {
      return NextResponse.redirect(new URL(rawCallback.trim(), request.url));
    }
  }

  return NextResponse.next();
}

/**
 * Configure paths that trigger this middleware.
 */
export const config = {
  matcher: [
    '/admin/:path*',
    '/teacher/:path*',
    '/student/:path*',
    '/profile/:path*',
    '/profile',
    '/exam/:path*',
    '/login',
    '/register',
  ],
};
