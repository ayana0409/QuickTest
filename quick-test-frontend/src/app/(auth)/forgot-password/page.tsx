'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Mail, ArrowLeft, CheckCircle2, AlertCircle, Send } from 'lucide-react';
import { Input } from '@/components/common/Input';
import { Button } from '@/components/common/Button';
import { apiClient } from '@/lib/axios';
import type { ApiResponse } from '@/types/auth';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | undefined>(undefined);
  const [generalError, setGeneralError] = useState<string | undefined>(undefined);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim();

    if (!trimmed) {
      setEmailError('Vui lòng nhập địa chỉ email của bạn');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setEmailError('Địa chỉ email không đúng định dạng');
      return;
    }

    setEmailError(undefined);
    setGeneralError(undefined);
    setIsSubmitting(true);

    try {
      await apiClient.post<ApiResponse<void>>(
        '/auth/forgot-password',
        { email: trimmed },
        {
          showSuccessToast: false,
          showErrorToast: false,
        }
      );
      setIsSubmitted(true);
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 429) {
        setGeneralError('Bạn đang thao tác quá nhanh. Vui lòng đợi một lát rồi thử lại.');
      } else {
        setGeneralError('Không thể gửi yêu cầu lúc này. Vui lòng thử lại sau.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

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
            Quên mật khẩu
          </h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1">
            Nhập email tài khoản để nhận hướng dẫn đặt lại mật khẩu
          </p>
        </div>

        <div className="bg-white dark:bg-zinc-900 p-8 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-sm">
          {isSubmitted ? (
            <div className="text-center space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto border border-emerald-100 dark:border-emerald-900/50">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <div className="space-y-2">
                <h3 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">
                  Kiểm tra hộp thư của bạn
                </h3>
                <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  Nếu địa chỉ email này đã được đăng ký, chúng tôi đã gửi liên kết đặt lại mật khẩu. Liên kết có hiệu lực trong 15 phút.
                </p>
                <p className="text-xs text-zinc-500 dark:text-zinc-500">
                  Nếu chưa thấy thư, bạn hãy kiểm tra thêm mục Thư rác hoặc Quảng cáo.
                </p>
              </div>
              <div className="pt-2 space-y-2.5">
                <Link href="/login" className="block w-full">
                  <Button
                    variant="primary"
                    size="lg"
                    className="w-full"
                    leftIcon={<ArrowLeft className="w-4 h-4" />}
                  >
                    Quay lại trang đăng nhập
                  </Button>
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <Input
                label="Địa chỉ email"
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (emailError) setEmailError(undefined);
                  if (generalError) setGeneralError(undefined);
                }}
                error={emailError}
                placeholder="name@example.com"
                leftIcon={<Mail className="w-4 h-4" />}
                autoComplete="email"
                autoFocus
                disabled={isSubmitting}
              />

              {generalError && (
                <p className="text-xs text-red-600 dark:text-red-400 flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{generalError}</span>
                </p>
              )}

              <Button
                type="submit"
                size="lg"
                isLoading={isSubmitting}
                className="w-full"
                leftIcon={<Send className="w-4 h-4" />}
              >
                Gửi liên kết đặt lại mật khẩu
              </Button>

              <div className="pt-3 text-center">
                <Link
                  href="/login"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-indigo-600 transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Quay lại trang đăng nhập</span>
                </Link>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
