'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  User as UserIcon,
  Mail,
  Shield,
  Calendar,
  Clock,
  Key,
  Copy,
  Check,
  LogOut,
  BookOpen,
  FileCheck,
  Sparkles,
  CheckCircle2,
  Lock,
  ChevronRight,
  Edit3,
  KeyRound,
  AlertCircle,
  Users,
  History,
  MonitorOff,
} from 'lucide-react';
import { Button } from '@/components/common/Button';
import { Modal } from '@/components/common/Modal';
import { Input } from '@/components/common/Input';
import { useAuthStore } from '@/stores/authStore';
import { apiClient } from '@/lib/axios';
import { formatDateTime } from '@/lib/utils';
import type { ApiResponse, AuthResponse } from '@/types/auth';
import toast from 'react-hot-toast';

interface DetailedProfile {
  id: string;
  username: string;
  email: string;
  fullName: string;
  roles?: string[];
  role?: string;
  authProvider?: string;
  ssoLinked?: boolean;
  googleLinked?: boolean;
  hasPassword?: boolean;
  isActive?: boolean;
  createdAt?: string;
  lastLoginAt?: string | null;
}

export default function TeacherProfilePage() {
  const router = useRouter();
  const { user, activeRole, login, logout, setUser } = useAuthStore();
  const [profile, setProfile] = useState<DetailedProfile | null>(user as DetailedProfile | null);
  const [isLoading, setIsLoading] = useState(false);
  const [isCopiedId, setIsCopiedId] = useState(false);

  // Edit Profile Modal State
  const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);
  const [fullNameInput, setFullNameInput] = useState('');
  const [isUpdatingProfile, setIsUpdatingProfile] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  // Change Password Modal State
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  // Revoke other active sessions modal state
  const [isRevokeSessionsOpen, setIsRevokeSessionsOpen] = useState(false);
  const [isRevokingSessions, setIsRevokingSessions] = useState(false);
  const [revokeSessionsError, setRevokeSessionsError] = useState<string | null>(null);

  // Fetch current user details from API
  useEffect(() => {
    async function fetchMe() {
      setIsLoading(true);
      try {
        const res = await apiClient.get<ApiResponse<DetailedProfile>>('/auth/me', {
          silent: true,
        });
        if (res.data?.data) {
          setProfile(res.data.data);
        }
      } catch {
        // Fallback to local user from authStore
      } finally {
        setIsLoading(false);
      }
    }
    fetchMe();
  }, []);

  const handleCopyId = () => {
    if (!profile?.id) return;
    navigator.clipboard.writeText(profile.id);
    setIsCopiedId(true);
    toast.success('Đã sao chép mã tài khoản!');
    setTimeout(() => setIsCopiedId(false), 2000);
  };

  const handleLogout = async () => {
    await logout();
    toast.success('Đăng xuất thành công');
    router.push('/login');
  };

  // Open Edit Profile modal with current name
  const handleOpenEditProfile = () => {
    setFullNameInput(profile?.fullName || user?.fullName || '');
    setProfileError(null);
    setIsEditProfileOpen(true);
  };

  // Submit profile update (full name)
  const handleUpdateProfileSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = fullNameInput.trim();
    if (!trimmed || trimmed.length < 2) {
      setProfileError('Họ và tên phải có ít nhất 2 ký tự');
      return;
    }
    if (trimmed.length > 150) {
      setProfileError('Họ và tên không được vượt quá 150 ký tự');
      return;
    }

    setIsUpdatingProfile(true);
    setProfileError(null);
    try {
      const res = await apiClient.put<ApiResponse<DetailedProfile>>(
        '/auth/profile',
        { fullName: trimmed },
        { successMessage: 'Cập nhật thông tin thành công!' }
      );
      if (res.data?.data) {
        const updated = res.data.data;
        setProfile(updated);
        // Sync with global authStore so Header, Sidebar and Avatar update immediately
        if (user) {
          setUser({
            ...user,
            fullName: updated.fullName,
          });
        }
      }
      setIsEditProfileOpen(false);
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } };
      const msg = axiosErr?.response?.data?.message || 'Không thể cập nhật thông tin cá nhân';
      setProfileError(msg);
    } finally {
      setIsUpdatingProfile(false);
    }
  };

  // Open Change Password modal
  const handleOpenChangePassword = () => {
    setOldPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setPasswordError(null);
    setIsChangePasswordOpen(true);
  };

  const handleOpenRevokeSessions = () => {
    setRevokeSessionsError(null);
    setIsRevokeSessionsOpen(true);
  };

  const handleRevokeOtherSessions = async () => {
    setIsRevokingSessions(true);
    setRevokeSessionsError(null);
    try {
      const res = await apiClient.post<ApiResponse<AuthResponse>>(
        '/auth/sessions/revoke-others',
        {},
        {
          showErrorToast: false,
          successMessage: 'Đã đăng xuất khỏi tất cả thiết bị khác!',
        }
      );

      const authData = res.data?.data;
      if (authData?.userInfo) {
        login(authData.accessToken, authData.refreshToken, authData.userInfo);
      }

      setIsRevokeSessionsOpen(false);
    } catch {
      setRevokeSessionsError('Không thể hoàn tất thao tác. Vui lòng thử lại.');
    } finally {
      setIsRevokingSessions(false);
    }
  };

  const isGoogleLinked = Boolean(profile?.googleLinked ?? (profile?.authProvider === 'GOOGLE'));
  const isLinkedAccount = Boolean(profile?.ssoLinked ?? (profile?.authProvider === 'QUICK_BITE_SSO'));
  const hasLocalPassword = Boolean(
    profile?.hasPassword ?? (!profile?.authProvider || profile.authProvider === 'LOCAL')
  );

  // Submit password change or initial password setup
  const handleUpdatePasswordSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (hasLocalPassword && !oldPassword) {
      setPasswordError('Vui lòng nhập mật khẩu hiện tại');
      return;
    }
    if (!newPassword || newPassword.length < 6) {
      setPasswordError('Mật khẩu mới phải có ít nhất 6 ký tự');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Mật khẩu xác nhận không khớp');
      return;
    }
    if (hasLocalPassword && newPassword === oldPassword) {
      setPasswordError('Mật khẩu mới không được trùng với mật khẩu hiện tại');
      return;
    }

    setIsUpdatingPassword(true);
    setPasswordError(null);
    try {
      const payload = hasLocalPassword
        ? { oldPassword, newPassword, confirmPassword }
        : { newPassword, confirmPassword };

      const res = await apiClient.put<ApiResponse<AuthResponse>>(
        '/auth/password',
        payload,
        {
          showErrorToast: false,
          successMessage: hasLocalPassword
            ? 'Đổi mật khẩu thành công!'
            : 'Thiết lập mật khẩu thành công!',
        }
      );

      const authData = res.data?.data;
      if (authData?.accessToken) {
        // Refresh the active browser session with the new tokenVersion while keeping other devices invalidated
        login(authData.accessToken, authData.refreshToken, authData.userInfo);
        setProfile((prev) => ({
          ...(prev ?? authData.userInfo),
          ...authData.userInfo,
          hasPassword: true,
        }));
      } else {
        setProfile((prev) => (prev ? { ...prev, hasPassword: true } : prev));
        if (user) {
          setUser({
            ...user,
            hasPassword: true,
          });
        }
      }

      setIsChangePasswordOpen(false);
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } };
      const rawMsg = (axiosErr?.response?.data?.message || '').toLowerCase();
      if (rawMsg.includes('current password is incorrect')) {
        setPasswordError('Mật khẩu hiện tại không chính xác');
      } else if (rawMsg.includes('same as current password')) {
        setPasswordError('Mật khẩu mới không được trùng với mật khẩu hiện tại');
      } else if (rawMsg.includes('do not match')) {
        setPasswordError('Mật khẩu xác nhận không khớp');
      } else {
        setPasswordError('Không thể cập nhật mật khẩu. Vui lòng thử lại.');
      }
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  const displayName = profile?.fullName || user?.fullName || 'Người dùng';
  const displayEmail = profile?.email || user?.email || 'Chưa cập nhật';
  const displayUsername = profile?.username || user?.username || 'user';
  const rawRole = activeRole || (user?.role ? user.role.replace(/^ROLE_/, '') : 'STUDENT');
  const roleName = rawRole.toUpperCase();

  const roleMeta: Record<
    string,
    {
      label: string;
      code: string;
      badgeClass: string;
      homeUrl: string;
      actionLabel: string;
      actionUrl: string;
      permissions: string[];
      quickLinksTitle: string;
      quickLinks: Array<{ title: string; desc: string; url: string; isExam?: boolean; isGrading?: boolean; isHistory?: boolean; isUsers?: boolean; isAi?: boolean }>;
    }
  > = {
    ADMIN: {
      label: 'Quản trị viên',
      code: 'ROLE_ADMIN',
      badgeClass: 'bg-purple-50 dark:bg-purple-950/70 text-purple-600 dark:text-purple-400 border-purple-200/80 dark:border-purple-800/80',
      homeUrl: '/admin',
      actionLabel: 'Bảng quản trị',
      actionUrl: '/admin',
      permissions: [
        'Quản trị toàn bộ người dùng, cấp quyền và quản lý trạng thái tài khoản',
        'Cấu hình mô hình AI chấm điểm và kiểm duyệt nội dung câu hỏi toàn hệ thống',
        'Quản lý toàn bộ bộ câu hỏi, ngân hàng câu hỏi và kết quả làm bài',
        'Giám sát nhật ký bảo mật, phân quyền và thiết lập giới hạn truy cập an toàn',
      ],
      quickLinksTitle: 'Các khu vực dành cho quản trị viên',
      quickLinks: [
        { title: 'Quản lý người dùng', desc: 'Danh sách tài khoản, phân quyền và khóa', url: '/admin/users', isUsers: true },
        { title: 'Cấu hình AI & Hệ thống', desc: 'Quản lý API Key Gemini, giới hạn lượt gọi và kiểm duyệt', url: '/admin/ai', isAi: true },
      ],
    },
    TEACHER: {
      label: 'Giáo viên',
      code: 'ROLE_TEACHER',
      badgeClass: 'bg-indigo-50 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400 border-indigo-200/80 dark:border-indigo-800/80',
      homeUrl: '/teacher',
      actionLabel: 'Tổng quan quản lý',
      actionUrl: '/teacher',
      permissions: [
        'Khởi tạo và quản lý toàn diện bộ câu hỏi (Soạn thảo, Xuất bản, Đóng, Nhân bản)',
        'Tái sử dụng câu hỏi và hình ảnh từ Ngân hàng câu hỏi cá nhân',
        'Chấm điểm câu hỏi tự luận theo barem hoặc kích hoạt AI chấm tự động',
        'Giám sát làm bài thời gian thực và xuất báo cáo kết quả ra bảng tính Excel',
      ],
      quickLinksTitle: 'Các khu vực chính dành cho giáo viên',
      quickLinks: [
        { title: 'Quản lý bộ câu hỏi', desc: 'Tạo bộ câu hỏi, cấu trúc câu hỏi, giám sát và xuất bản', url: '/teacher/exams', isExam: true },
        { title: 'Chấm điểm & Đánh giá', desc: 'Chấm bài thủ công theo barem hoặc AI tự động', url: '/teacher/grading', isGrading: true },
      ],
    },
    STUDENT: {
      label: 'Người học / Làm bài',
      code: 'ROLE_STUDENT',
      badgeClass: 'bg-emerald-50 dark:bg-emerald-950/70 text-emerald-600 dark:text-emerald-400 border-emerald-200/80 dark:border-emerald-800/80',
      homeUrl: '/student',
      actionLabel: 'Bộ câu hỏi của tôi',
      actionUrl: '/student',
      permissions: [
        'Tham gia làm bài trực tuyến theo mã tham gia được cung cấp',
        'Tự động lưu tiến trình làm bài, đếm ngược thời gian và nộp bài an toàn',
        'Xem lại lịch sử làm bài và tra cứu điểm số chi tiết các lượt làm bài',
        'Nhận kết quả chấm điểm tự luận và nhận xét chi tiết từ giảng viên / AI',
      ],
      quickLinksTitle: 'Các khu vực dành cho người học',
      quickLinks: [
        { title: 'Cổng học tập & làm bài', desc: 'Xem danh sách bộ câu hỏi và thông báo mới', url: '/student', isExam: true },
        { title: 'Lịch sử làm bài', desc: 'Tra cứu bài làm, điểm số và chi tiết nhận xét', url: '/student/history', isHistory: true },
      ],
    },
  };

  const currentRoleConfig = roleMeta[roleName] || roleMeta.STUDENT;

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12">
      {/* Breadcrumb Strip */}
      <div className="flex items-center gap-2 text-xs text-zinc-500">
        <Link href={currentRoleConfig.homeUrl} className="hover:text-zinc-900 dark:hover:text-zinc-200 transition-colors">
          Trang chủ
        </Link>
        <ChevronRight className="w-3.5 h-3.5 text-zinc-400" />
        <span className="font-semibold text-zinc-900 dark:text-zinc-100">
          Thông tin cá nhân
        </span>
      </div>

      {/* Hero Profile Card (Double-Bezel Architecture) */}
      <div className="p-1.5 rounded-[2rem] bg-gradient-to-b from-indigo-500/10 via-zinc-100 to-zinc-100 dark:from-indigo-500/20 dark:via-zinc-900 dark:to-zinc-900 border border-zinc-200/80 dark:border-zinc-800">
        <div className="p-6 sm:p-8 rounded-[calc(2rem-0.375rem)] bg-white dark:bg-zinc-900/90 shadow-sm">
          <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
            <div className="flex items-center gap-5">
              {/* Avatar Circle */}
              <div className="relative">
                <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-gradient-to-tr from-indigo-600 via-indigo-500 to-purple-600 text-white flex items-center justify-center font-black text-2xl sm:text-3xl shadow-lg shadow-indigo-500/25">
                  {displayName.charAt(0).toUpperCase()}
                </div>
                <div className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-emerald-500 border-2 border-white dark:border-zinc-900 flex items-center justify-center" title="Trạng thái: Đang hoạt động">
                  <CheckCircle2 className="w-3.5 h-3.5 text-white" />
                </div>
              </div>

              {/* User Identity Info */}
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="text-xl sm:text-2xl font-bold text-zinc-900 dark:text-zinc-100 tracking-tight">
                    {displayName}
                  </h1>
                  <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${currentRoleConfig.badgeClass}`}>
                    {currentRoleConfig.label}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/70 text-emerald-600 dark:text-emerald-400 border border-emerald-200/80 dark:border-emerald-800/80">
                    Đang hoạt động
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-500 dark:text-zinc-400 font-medium">
                  <span className="flex items-center gap-1.5">
                    <UserIcon className="w-3.5 h-3.5 text-zinc-400" />
                    @{displayUsername}
                  </span>
                  <span>•</span>
                  <span className="flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-zinc-400" />
                    {displayEmail}
                  </span>
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto">
              {/* Edit Profile Button */}
              <Button
                variant="outline"
                size="sm"
                onClick={handleOpenEditProfile}
                leftIcon={<Edit3 className="w-4 h-4 text-indigo-500" />}
              >
                Sửa thông tin
              </Button>

              {/* Password Action Button */}
              <Button
                variant="outline"
                size="sm"
                onClick={handleOpenChangePassword}
                leftIcon={<KeyRound className="w-4 h-4 text-amber-500" />}
              >
                {hasLocalPassword ? 'Đổi mật khẩu' : 'Thiết lập mật khẩu'}
              </Button>

              <Button
                variant="outline"
                size="sm"
                onClick={() => router.push(currentRoleConfig.actionUrl)}
                leftIcon={<BookOpen className="w-4 h-4 text-zinc-500" />}
              >
                {currentRoleConfig.actionLabel}
              </Button>

              <Button
                variant="danger"
                size="sm"
                onClick={handleLogout}
                leftIcon={<LogOut className="w-4 h-4" />}
              >
                Đăng xuất
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Bento Information Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Card 1: Thông tin tài khoản */}
        <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-zinc-100 dark:border-zinc-800">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                <UserIcon className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                  Thông tin tài khoản
                </h3>
                <p className="text-[11px] text-zinc-400">
                  Chi tiết định danh của bạn trên hệ thống QuickTest
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleOpenEditProfile}
              className="text-xs text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 font-semibold flex items-center gap-1 transition-colors"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Chỉnh sửa</span>
            </button>
          </div>

          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between py-1.5 border-b border-zinc-100 dark:border-zinc-800/60">
              <span className="text-zinc-500">Họ và tên:</span>
              <div className="flex items-center gap-2">
                <span className="font-semibold text-zinc-800 dark:text-zinc-200">{displayName}</span>
              </div>
            </div>

            <div className="flex items-center justify-between py-1.5 border-b border-zinc-100 dark:border-zinc-800/60">
              <span className="text-zinc-500">Tên đăng nhập:</span>
              <span className="font-mono font-semibold text-zinc-800 dark:text-zinc-200">{displayUsername}</span>
            </div>

            <div className="flex items-center justify-between py-1.5 border-b border-zinc-100 dark:border-zinc-800/60">
              <span className="text-zinc-500">Email:</span>
              <div className="flex items-center gap-1.5 font-medium text-zinc-800 dark:text-zinc-200">
                <span>{displayEmail}</span>
                <span className="px-1.5 py-0.2 rounded bg-emerald-50 dark:bg-emerald-950 text-emerald-600 text-[10px] font-semibold">
                  Đã xác thực
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 py-1.5 border-b border-zinc-100 dark:border-zinc-800/60">
              <span className="text-zinc-500 shrink-0">Phương thức đăng nhập:</span>
              <div className="flex flex-wrap items-center justify-end gap-1.5">
                {isGoogleLinked && (
                  <span className="px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/60 font-semibold text-[11px]">
                    Google
                  </span>
                )}
                {isLinkedAccount && (
                  <span className="px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200/70 dark:border-indigo-800/60 font-semibold text-[11px]">
                    Tài khoản liên kết
                  </span>
                )}
                {hasLocalPassword && (
                  <span className="px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 font-semibold text-[11px]">
                    Mật khẩu
                  </span>
                )}
                <button
                  type="button"
                  onClick={handleOpenChangePassword}
                  className="text-[11px] text-amber-600 dark:text-amber-400 hover:underline font-semibold flex items-center gap-1 ml-1"
                >
                  <KeyRound className="w-3 h-3" />
                  {hasLocalPassword ? 'Đổi mật khẩu' : 'Thiết lập mật khẩu'}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between py-1.5">
              <span className="text-zinc-500">Mã tài khoản:</span>
              <div className="flex items-center gap-1.5">
                <code className="px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-[11px] font-mono text-zinc-600 dark:text-zinc-300 truncate max-w-[160px] sm:max-w-[200px]">
                  {profile?.id || '—'}
                </code>
                <button
                  type="button"
                  onClick={handleCopyId}
                  className="p-1 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                  title="Sao chép mã tài khoản"
                >
                  {isCopiedId ? (
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Card 2: Quyền hạn & Phân quyền */}
        <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-zinc-100 dark:border-zinc-800">
            <div className="w-8 h-8 rounded-xl bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 flex items-center justify-center">
              <Shield className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                Vai trò & Quyền hạn
              </h3>
              <p className="text-[11px] text-zinc-400">
                Các quyền thao tác được phân quyền cho tài khoản của bạn
              </p>
            </div>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className={`p-3 rounded-xl border flex items-center justify-between ${currentRoleConfig.badgeClass}`}>
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 shrink-0" />
                <span className="font-semibold">
                  Vai trò chính: {currentRoleConfig.label}
                </span>
              </div>
              <span className="text-[11px] font-mono font-bold">
                {currentRoleConfig.code}
              </span>
            </div>

            <div className="space-y-2 pt-1">
              {currentRoleConfig.permissions.map((perm, idx) => (
                <div key={idx} className="flex items-center gap-2 text-zinc-700 dark:text-zinc-300">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span>{perm}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Card 3: Hoạt động & Nhật ký phiên */}
        <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-zinc-100 dark:border-zinc-800">
            <div className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                Nhật ký & Thời gian
              </h3>
              <p className="text-[11px] text-zinc-400">
                Theo dõi mốc thời gian hoạt động tài khoản
              </p>
            </div>
          </div>

          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between py-1.5 border-b border-zinc-100 dark:border-zinc-800/60">
              <span className="text-zinc-500 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-zinc-400" />
                Ngày đăng ký tài khoản:
              </span>
              <span className="font-medium text-zinc-800 dark:text-zinc-200">
                {profile?.createdAt ? formatDateTime(profile.createdAt) : 'Hệ thống khởi tạo'}
              </span>
            </div>

            <div className="flex items-center justify-between py-1.5 border-b border-zinc-100 dark:border-zinc-800/60">
              <span className="text-zinc-500 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-zinc-400" />
                Lần đăng nhập gần nhất:
              </span>
              <span className="font-medium text-zinc-800 dark:text-zinc-200">
                {profile?.lastLoginAt ? formatDateTime(profile.lastLoginAt) : 'Phiên hiện tại'}
              </span>
            </div>

            <div className="flex items-center justify-between py-1.5">
              <span className="text-zinc-500 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-zinc-400" />
                Cơ chế bảo mật:
              </span>
              <span className="px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 font-semibold text-[11px]">
                Phiên đăng nhập mã hóa an toàn
              </span>
            </div>

            <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800 space-y-2.5">
              <p className="text-[11px] text-zinc-500 leading-relaxed">
                Nếu bạn nghi ngờ tài khoản đang mở ở nơi khác, bạn có thể đăng xuất khỏi toàn bộ thiết bị đó.
              </p>
              <Button
                variant="outline"
                size="sm"
                className="w-full justify-center"
                leftIcon={<MonitorOff className="w-3.5 h-3.5" />}
                onClick={handleOpenRevokeSessions}
              >
                Đăng xuất khỏi các thiết bị khác
              </Button>
            </div>
          </div>
        </div>

        {/* Card 4: Điều hướng nhanh */}
        <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-zinc-100 dark:border-zinc-800">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Key className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                Truy cập nhanh
              </h3>
              <p className="text-[11px] text-zinc-400">
                {currentRoleConfig.quickLinksTitle}
              </p>
            </div>
          </div>

          <div className="space-y-2">
            {currentRoleConfig.quickLinks.map((item, idx) => (
              <Link
                key={idx}
                href={item.url}
                className="flex items-center justify-between p-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 hover:border-indigo-500/50 hover:bg-indigo-50/20 dark:hover:bg-indigo-950/20 transition-all text-xs group"
              >
                <div className="flex items-center gap-2.5">
                  {item.isUsers ? (
                    <Users className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                  ) : item.isAi ? (
                    <Shield className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                  ) : item.isGrading ? (
                    <FileCheck className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                  ) : item.isHistory ? (
                    <History className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <BookOpen className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  )}
                  <div>
                    <p className="font-semibold text-zinc-900 dark:text-zinc-100">
                      {item.title}
                    </p>
                    <p className="text-[11px] text-zinc-400">
                      {item.desc}
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-zinc-400 group-hover:text-indigo-600 transition-colors" />
              </Link>
            ))}
          </div>
        </div>
      </div>

      {/* Modal 1: Cập nhật thông tin cá nhân */}
      <Modal
        isOpen={isEditProfileOpen}
        onClose={() => {
          if (!isUpdatingProfile) setIsEditProfileOpen(false);
        }}
        title="Chỉnh sửa thông tin cá nhân"
        description="Cập nhật họ và tên hiển thị trên hệ thống QuickTest"
        size="md"
        footer={
          <div className="flex items-center justify-end gap-3 w-full">
            <Button
              variant="outline"
              size="sm"
              disabled={isUpdatingProfile}
              onClick={() => setIsEditProfileOpen(false)}
            >
              Hủy
            </Button>
            <Button
              variant="primary"
              size="sm"
              isLoading={isUpdatingProfile}
              onClick={handleUpdateProfileSubmit}
            >
              Lưu thay đổi
            </Button>
          </div>
        }
      >
        <form onSubmit={handleUpdateProfileSubmit} className="space-y-4">
          <Input
            label="Họ và tên"
            value={fullNameInput}
            onChange={(e) => setFullNameInput(e.target.value)}
            placeholder="Ví dụ: Nguyễn Văn A"
            autoFocus
            error={profileError || undefined}
            disabled={isUpdatingProfile}
            helperText="Tên này sẽ hiển thị trên các chứng chỉ, bộ câu hỏi và báo cáo chấm điểm"
          />

          <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-800/40 border border-zinc-200 dark:border-zinc-800 space-y-2 text-xs">
            <div className="flex justify-between items-center text-zinc-500">
              <span>Tên đăng nhập:</span>
              <span className="font-mono font-medium text-zinc-700 dark:text-zinc-300">@{displayUsername}</span>
            </div>
            <div className="flex justify-between items-center text-zinc-500">
              <span>Địa chỉ email:</span>
              <span className="font-medium text-zinc-700 dark:text-zinc-300">{displayEmail}</span>
            </div>
            <p className="text-[11px] text-zinc-400 italic pt-1 border-t border-zinc-200/60 dark:border-zinc-800/60">
              * Tên đăng nhập và email được bảo vệ và không thể thay đổi tại màn hình này.
            </p>
          </div>
        </form>
      </Modal>

      {/* Modal 2: Đổi / Thiết lập mật khẩu */}
      <Modal
        isOpen={isChangePasswordOpen}
        onClose={() => {
          if (!isUpdatingPassword) setIsChangePasswordOpen(false);
        }}
        title={hasLocalPassword ? 'Đổi mật khẩu' : 'Thiết lập mật khẩu đăng nhập'}
        description={
          hasLocalPassword
            ? 'Định kỳ thay đổi mật khẩu để nâng cao bảo mật tài khoản'
            : 'Tạo mật khẩu riêng để có thể đăng nhập trực tiếp bằng tên đăng nhập hoặc email'
        }
        size="md"
        footer={
          <div className="flex items-center justify-end gap-3 w-full">
            <Button
              variant="outline"
              size="sm"
              disabled={isUpdatingPassword}
              onClick={() => setIsChangePasswordOpen(false)}
            >
              Hủy
            </Button>
            <Button
              variant="primary"
              size="sm"
              isLoading={isUpdatingPassword}
              onClick={handleUpdatePasswordSubmit}
            >
              {hasLocalPassword ? 'Cập nhật mật khẩu' : 'Lưu mật khẩu'}
            </Button>
          </div>
        }
      >
        <form onSubmit={handleUpdatePasswordSubmit} className="space-y-4">
          {passwordError && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 flex items-center gap-2 text-xs text-red-600 dark:text-red-400 animate-in fade-in">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{passwordError}</span>
            </div>
          )}

          {hasLocalPassword && (
            <Input
              label="Mật khẩu hiện tại"
              type="password"
              showPasswordToggle
              value={oldPassword}
              onChange={(e) => setOldPassword(e.target.value)}
              placeholder="Nhập mật khẩu hiện tại của bạn"
              disabled={isUpdatingPassword}
              autoFocus
            />
          )}

          <Input
            label="Mật khẩu mới"
            type="password"
            showPasswordToggle
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Nhập mật khẩu mới (tối thiểu 6 ký tự)"
            disabled={isUpdatingPassword}
            autoFocus={!hasLocalPassword}
            helperText="Độ dài tối thiểu 6 ký tự"
          />

          <Input
            label="Xác nhận mật khẩu mới"
            type="password"
            showPasswordToggle
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Nhập lại mật khẩu mới"
            disabled={isUpdatingPassword}
          />
        </form>
      </Modal>

      {/* Modal 3: Xác nhận đăng xuất khỏi các thiết bị khác */}
      <Modal
        isOpen={isRevokeSessionsOpen}
        onClose={() => {
          if (!isRevokingSessions) setIsRevokeSessionsOpen(false);
        }}
        title="Đăng xuất khỏi các thiết bị khác"
        description="Tất cả phiên đăng nhập trên trình duyệt hoặc thiết bị khác sẽ bị đăng xuất ngay lập tức. Bạn vẫn tiếp tục sử dụng bình thường trên thiết bị này."
        size="sm"
        footer={
          <div className="flex items-center justify-end gap-3 w-full">
            <Button
              variant="outline"
              size="sm"
              disabled={isRevokingSessions}
              onClick={() => setIsRevokeSessionsOpen(false)}
            >
              Hủy
            </Button>
            <Button
              variant="danger"
              size="sm"
              isLoading={isRevokingSessions}
              onClick={handleRevokeOtherSessions}
            >
              Xác nhận đăng xuất
            </Button>
          </div>
        }
      >
        <div className="space-y-3 text-xs text-zinc-600 dark:text-zinc-300">
          {revokeSessionsError && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 text-red-600 dark:text-red-400 flex items-center gap-2 font-medium">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{revokeSessionsError}</span>
            </div>
          )}
          <p className="leading-relaxed">
            Thao tác này hữu ích khi bạn quên đăng xuất trên máy tính công cộng hoặc muốn bảo vệ tài khoản ngay lập tức.
          </p>
        </div>
      </Modal>
    </div>
  );
}
