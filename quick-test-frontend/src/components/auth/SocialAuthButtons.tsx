'use client';

import React, { useState } from 'react';
import { Loader2, ShieldCheck } from 'lucide-react';
import { useAuthStore } from '@/stores/authStore';
import { GoogleSignInCancelledError, signInWithGoogle } from '@/services/googleAuth.service';
import { redirectToQuickBiteLogin } from '@/services/quickBiteAuth.service';
import type { User } from '@/types/auth';

interface SocialAuthButtonsProps {
  mode: 'login' | 'register';
  callbackUrl?: string | null;
  disabled?: boolean;
  onError?: (message: string) => void;
}

function getDestination(user: User | null | undefined, rawCallbackUrl?: string | null): string {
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

  if (
    rawCallbackUrl &&
    rawCallbackUrl.startsWith('/') &&
    !rawCallbackUrl.startsWith('/login') &&
    !rawCallbackUrl.startsWith('/register') &&
    !rawCallbackUrl.startsWith('/signin-oidc')
  ) {
    if (rawCallbackUrl.startsWith('/admin')) {
      return isAdmin ? rawCallbackUrl : defaultHome;
    }
    if (rawCallbackUrl.startsWith('/teacher')) {
      return isAdmin || isTeacher ? rawCallbackUrl : defaultHome;
    }
    return rawCallbackUrl;
  }

  return defaultHome;
}

/**
 * Shared Google & linked-account authentication buttons for login and registration pages.
 */
export function SocialAuthButtons({
  mode,
  callbackUrl,
  disabled = false,
  onError,
}: SocialAuthButtonsProps) {
  const { login } = useAuthStore();
  const [pendingProvider, setPendingProvider] = useState<'google' | 'linked' | null>(null);
  const isBusy = disabled || pendingProvider !== null;

  const handleGoogleClick = async () => {
    if (isBusy) return;
    setPendingProvider('google');
    try {
      const data = await signInWithGoogle();
      login(data.accessToken, data.refreshToken, data.userInfo);
      const destination = getDestination(data.userInfo, callbackUrl);
      window.location.replace(destination);
    } catch (err) {
      setPendingProvider(null);
      if (err instanceof GoogleSignInCancelledError) {
        return;
      }
      // Keep error message generic to avoid leaking account or configuration details
      onError?.('Không thể hoàn tất đăng nhập. Vui lòng thử lại hoặc sử dụng phương thức đăng nhập khác.');
    }
  };

  const handleLinkedAccountClick = async () => {
    if (isBusy) return;
    setPendingProvider('linked');
    try {
      await redirectToQuickBiteLogin(callbackUrl);
    } catch {
      setPendingProvider(null);
      onError?.('Không thể kết nối đến hệ thống đăng nhập. Vui lòng thử lại sau!');
    }
  };

  return (
    <div className="space-y-2.5">
      <button
        type="button"
        onClick={handleGoogleClick}
        disabled={isBusy}
        className="w-full min-h-[44px] flex items-center justify-center gap-2.5 py-2.5 px-4 rounded-xl border border-zinc-200 dark:border-zinc-700/80 bg-white hover:bg-zinc-50 dark:bg-zinc-900 dark:hover:bg-zinc-800/80 text-zinc-800 dark:text-zinc-100 font-medium text-xs sm:text-sm transition-all shadow-sm hover:shadow active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 disabled:opacity-50 disabled:pointer-events-none group"
      >
        {pendingProvider === 'google' ? (
          <Loader2 className="w-4 h-4 animate-spin text-zinc-500 shrink-0" />
        ) : (
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="w-4 h-4 shrink-0 group-hover:scale-105 transition-transform"
          >
            <path
              fill="#4285F4"
              d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.08.73-2.46 1.16-4.22 1.16-3.24 0-5.99-2.19-6.97-5.13H1.03v3.14C3.05 21.18 7.21 24 12 24Z"
            />
            <path
              fill="#FBBC05"
              d="M5.03 14.02c-.25-.73-.39-1.51-.39-2.32s.14-1.59.39-2.32V6.24H1.03A11.98 11.98 0 0 0 0 11.7c0 1.94.46 3.77 1.03 5.46l4-3.14Z"
            />
            <path
              fill="#EA4335"
              d="M12 4.58c1.8 0 3.41.62 4.68 1.83l3.51-3.51C18.07 1.09 15.3 0 12 0 7.21 0 3.05 2.82 1.03 6.24l4 3.14C6.01 6.77 8.76 4.58 12 4.58Z"
            />
          </svg>
        )}
        <span>Tiếp tục với Google</span>
      </button>

      <button
        type="button"
        onClick={handleLinkedAccountClick}
        disabled={isBusy}
        className="w-full min-h-[44px] flex items-center justify-center gap-2.5 py-2.5 px-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 hover:bg-zinc-100/90 dark:bg-zinc-800/40 dark:hover:bg-zinc-800/80 text-zinc-700 dark:text-zinc-200 font-medium text-xs sm:text-sm transition-all shadow-sm hover:shadow active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 disabled:opacity-50 disabled:pointer-events-none group"
      >
        {pendingProvider === 'linked' ? (
          <Loader2 className="w-4 h-4 animate-spin text-indigo-600 dark:text-indigo-400 shrink-0" />
        ) : (
          <ShieldCheck className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0 group-hover:scale-105 transition-transform" />
        )}
        <span>
          {mode === 'login' ? 'Đăng nhập bằng tài khoản liên kết' : 'Tiếp tục bằng tài khoản liên kết'}
        </span>
      </button>

      {mode === 'register' && (
        <p className="text-[11px] text-center text-zinc-500 dark:text-zinc-400 pt-0.5 leading-relaxed">
          Tài khoản mới tạo bằng Google sẽ mặc định ở vai trò Người học.
        </p>
      )}
    </div>
  );
}
