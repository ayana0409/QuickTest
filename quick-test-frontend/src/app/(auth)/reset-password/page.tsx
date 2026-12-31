'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Lock, CheckCircle2, AlertCircle, ArrowLeft, Loader2, KeyRound } from 'lucide-react';
import { Input } from '@/components/common/Input';
import { Button } from '@/components/common/Button';
import { apiClient } from '@/lib/axios';
import type { ApiResponse } from '@/types/auth';

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const [token] = useState<string>(() => searchParams.get('token')?.trim() || '');

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | undefined>(undefined);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  useEffect(() => {
    // Remove sensitive token from browser history and Referer headers immediately
    if (typeof window !== 'undefined' && window.location.search.includes('token=')) {
      window.history.replaceState({}, '', '/reset-password');
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      setErrorMessage('Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn.');
      return;
    }
    if (!newPassword || newPassword.length < 6) {
      setErrorMessage('Mật khẩu mới phải có ít nhất 6 ký tự.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMessage('Mật khẩu xác nhận không khớp.');
      return;
    }

    setErrorMessage(undefined);
    setIsSubmitting(true);

    try {
      await apiClient.post<ApiResponse<void>>(
        '/auth/reset-password',
        {
          token,
          newPassword,
          confirmPassword,
        },
        {
          showSuccessToast: false,
          showErrorToast: false,
        }
      );
      setIsSuccess(true);
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 429) {
        setErrorMessage('Bạn đang thao tác quá nhanh. Vui lòng đợi một lát rồi thử lại.');
      } else {
        setErrorMessage('Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn. Vui lòng yêu cầu lại.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="bg-white dark:bg-zinc-900 p-8 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-sm">
      {isSuccess ? (
        <div className="text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto border border-emerald-100 dark:border-emerald-900/50">
            <CheckCircle2 className="w-7 h-7" />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">
              Đặt lại mật khẩu thành công!
            </h3>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
              Mật khẩu mới của bạn đã được cập nhật. Bạn có thể đăng nhập lại ngay bây giờ.
            </p>
          </div>
          <div className="pt-2">
            <Link href="/login" className="block w-full">
              <Button variant="primary" size="lg" className="w-full">
                Đăng nhập ngay
              </Button>
            </Link>
          </div>
        </div>
      ) : !token ? (
        <div className="text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 flex items-center justify-center mx-auto border border-red-100 dark:border-red-900/50">
            <AlertCircle className="w-7 h-7" />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">
              Liên kết không hợp lệ
            </h3>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
              Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn. Vui lòng gửi yêu cầu mới.
            </p>
          </div>
          <div className="pt-2 space-y-2.5">
            <Link href="/forgot-password" className="block w-full">
              <Button variant="primary" size="lg" className="w-full">
                Yêu cầu liên kết mới
              </Button>
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-indigo-600 transition-colors pt-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Quay lại trang đăng nhập</span>
            </Link>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <Input
            label="Mật khẩu mới"
            type="password"
            showPasswordToggle
            value={newPassword}
            onChange={(e) => {
              setNewPassword(e.target.value);
              if (errorMessage) setErrorMessage(undefined);
            }}
            placeholder="Nhập mật khẩu mới (tối thiểu 6 ký tự)"
            leftIcon={<Lock className="w-4 h-4" />}
            autoComplete="new-password"
            autoFocus
            disabled={isSubmitting}
          />

          <Input
            label="Xác nhận mật khẩu mới"
            type="password"
            showPasswordToggle
            value={confirmPassword}
            onChange={(e) => {
              setConfirmPassword(e.target.value);
              if (errorMessage) setErrorMessage(undefined);
            }}
            placeholder="Nhập lại mật khẩu mới"
            leftIcon={<KeyRound className="w-4 h-4" />}
            autoComplete="new-password"
            disabled={isSubmitting}
          />

          {errorMessage && (
            <p className="text-xs text-red-600 dark:text-red-400 flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{errorMessage}</span>
            </p>
          )}

          <Button type="submit" size="lg" isLoading={isSubmitting} className="w-full">
            Cập nhật mật khẩu
          </Button>
        </form>
      )}
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12 bg-zinc-50 dark:bg-zinc-950">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex items-center gap-2.5 mb-4 group">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo.png"
              alt="QuickTest Logo"
              className="w-11 h-11 object-contain rounded-xl shadow-md shadow-indigo-600/20 group-hover:scale-105 transition-transform"
            />
            <span className="font-bold text-2xl tracking-tight text-zinc-900 dark:text-zinc-100">
              Quick<span className="text-indigo-600">Test</span>
            </span>
          </Link>
          <h2 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
            Đặt lại mật khẩu
          </h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1">
            Tạo mật khẩu mới để tiếp tục sử dụng tài khoản QuickTest
          </p>
        </div>

        <Suspense
          fallback={
            <div className="p-8 text-center bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800">
              <Loader2 className="w-6 h-6 animate-spin text-indigo-600 mx-auto" />
            </div>
          }
        >
          <ResetPasswordForm />
        </Suspense>
      </div>
    </div>
  );
}
