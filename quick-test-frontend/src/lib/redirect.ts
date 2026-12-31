import type { User } from '@/types/auth';

const DISALLOWED_CALLBACK_PREFIXES = [
  '/login',
  '/register',
  '/signin-oidc',
  '/forgot-password',
  '/reset-password',
];

/**
 * Verify that a redirect target is a safe internal application path.
 * Blocks protocol-relative URLs (//evil.com), backslashes, and control characters.
 */
export function isSafeInternalPath(rawPath?: string | null): rawPath is string {
  if (!rawPath) {
    return false;
  }

  const trimmed = rawPath.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) {
    return false;
  }

  if (trimmed.includes('\\') || /[\r\n]/.test(trimmed)) {
    return false;
  }

  return !DISALLOWED_CALLBACK_PREFIXES.some((prefix) => trimmed.startsWith(prefix));
}

/**
 * Resolve the post-authentication destination while enforcing role boundaries
 * and preventing open redirects.
 */
export function resolveAuthDestination(
  user: User | null | undefined,
  rawCallbackUrl?: string | null
): string {
  const userRoles: string[] =
    Array.isArray(user?.roles) && user.roles.length > 0
      ? user.roles
      : user?.role
        ? [user.role]
        : [];

  const normalizedRoles = userRoles.map((r) => r.replace(/^ROLE_/, '').toUpperCase());
  const isAdmin = normalizedRoles.includes('ADMIN');
  const isTeacher = normalizedRoles.includes('TEACHER');
  const defaultHome = isAdmin ? '/admin' : isTeacher ? '/teacher' : '/student';

  if (!isSafeInternalPath(rawCallbackUrl)) {
    return defaultHome;
  }

  const safeCallback = rawCallbackUrl.trim();
  if (safeCallback.startsWith('/admin')) {
    return isAdmin ? safeCallback : defaultHome;
  }
  if (safeCallback.startsWith('/teacher')) {
    return isAdmin || isTeacher ? safeCallback : defaultHome;
  }

  return safeCallback;
}
