'use client';

import React from 'react';
import {
  UserPlus,
  Shield,
  KeyRound,
  Lock,
  Unlock,
  ShieldAlert,
  Eye,
  EyeOff,
  GraduationCap,
  X,
  BookOpen,
  Check,
} from 'lucide-react';
import type { AdminUser, UserRole } from '@/types/admin';
import type { CreateUserFormState } from '@/hooks/useAdminUsers';

interface AdminUsersModalsProps {
  currentAdminId?: string;
  selectedTargetUser: AdminUser | null;
  // Create Modal
  isCreateModalOpen: boolean;
  setIsCreateModalOpen: (open: boolean) => void;
  createForm: CreateUserFormState;
  setCreateForm: React.Dispatch<React.SetStateAction<CreateUserFormState>>;
  showCreatePassword: boolean;
  setShowCreatePassword: (show: boolean) => void;
  isSubmittingCreate: boolean;
  handleCreateUser: (e: React.FormEvent) => Promise<void>;
  // Reset Password Modal
  isResetPasswordModalOpen: boolean;
  setIsResetPasswordModalOpen: (open: boolean) => void;
  newPasswordInput: string;
  setNewPasswordInput: (val: string) => void;
  showResetPassword: boolean;
  setShowResetPassword: (show: boolean) => void;
  isSubmittingReset: boolean;
  handleResetPassword: (e: React.FormEvent) => Promise<void>;
  // Change Role Modal
  isChangeRoleModalOpen: boolean;
  setIsChangeRoleModalOpen: (open: boolean) => void;
  newRoleSelect: UserRole;
  setNewRoleSelect: (role: UserRole) => void;
  isSubmittingRole: boolean;
  handleChangeRole: (e: React.FormEvent) => Promise<void>;
  // Toggle Status Modal
  isToggleStatusModalOpen: boolean;
  setIsToggleStatusModalOpen: (open: boolean) => void;
  isSubmittingToggle: boolean;
  handleToggleStatus: () => Promise<void>;
}

/** Shared mini-banner showing target user identity inside confirmation modals. */
function TargetUserMiniBanner({ user }: { user: AdminUser | null }) {
  return (
    <div className="p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200/60 dark:border-zinc-800 flex items-center gap-2.5">
      <div className="w-7 h-7 rounded-full bg-zinc-200 dark:bg-zinc-700 text-zinc-700 dark:text-zinc-200 font-bold text-xs flex items-center justify-center shrink-0">
        {user?.fullName?.charAt(0).toUpperCase() || 'U'}
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
          {user?.fullName}
        </div>
        <div className="text-[11px] text-zinc-400 font-mono truncate">
          @{user?.username}
        </div>
      </div>
    </div>
  );
}

/**
 * Modals for creating users, resetting passwords, changing roles, and toggling active status.
 */
export function AdminUsersModals({
  currentAdminId,
  selectedTargetUser,
  isCreateModalOpen,
  setIsCreateModalOpen,
  createForm,
  setCreateForm,
  showCreatePassword,
  setShowCreatePassword,
  isSubmittingCreate,
  handleCreateUser,
  isResetPasswordModalOpen,
  setIsResetPasswordModalOpen,
  newPasswordInput,
  setNewPasswordInput,
  showResetPassword,
  setShowResetPassword,
  isSubmittingReset,
  handleResetPassword,
  isChangeRoleModalOpen,
  setIsChangeRoleModalOpen,
  newRoleSelect,
  setNewRoleSelect,
  isSubmittingRole,
  handleChangeRole,
  isToggleStatusModalOpen,
  setIsToggleStatusModalOpen,
  isSubmittingToggle,
  handleToggleStatus,
}: AdminUsersModalsProps) {
  return (
    <>
      {/* MODAL 1: CREATE USER (With Sticky Action Footer) */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-xs">
          <div className="relative w-full max-w-lg bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between p-4 sm:p-5 border-b border-zinc-200 dark:border-zinc-800 shrink-0">
              <h2 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-indigo-600" />
                Tạo tài khoản người dùng
              </h2>
              <button
                type="button"
                onClick={() => setIsCreateModalOpen(false)}
                className="p-1 rounded-lg text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Họ và tên <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ví dụ: Nguyễn Văn A"
                  value={createForm.fullName}
                  onChange={(e) => setCreateForm({ ...createForm, fullName: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/80 text-xs sm:text-sm focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Tên đăng nhập <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ví dụ: nguyenvana"
                  value={createForm.username}
                  onChange={(e) => setCreateForm({ ...createForm, username: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/80 text-xs sm:text-sm focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Địa chỉ Email <span className="text-rose-500">*</span>
                </label>
                <input
                  type="email"
                  required
                  placeholder="nguyenvana@example.com"
                  value={createForm.email}
                  onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/80 text-xs sm:text-sm focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Mật khẩu ban đầu <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type={showCreatePassword ? 'text' : 'password'}
                    required
                    placeholder="Ít nhất 6 ký tự"
                    value={createForm.password}
                    onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
                    className="w-full pl-3.5 pr-10 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/80 text-xs sm:text-sm font-mono focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCreatePassword(!showCreatePassword)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 p-1"
                  >
                    {showCreatePassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Vai trò chỉ định <span className="text-rose-500">*</span>
                </label>
                <select
                  value={createForm.role}
                  onChange={(e) => setCreateForm({ ...createForm, role: e.target.value as UserRole })}
                  className="w-full px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/80 text-xs sm:text-sm text-zinc-800 dark:text-zinc-200 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="STUDENT">Người học (Tham gia làm bài)</option>
                  <option value="TEACHER">Người tạo đề (Soạn bộ câu hỏi & chấm điểm)</option>
                  <option value="ADMIN">Quản trị viên (Toàn quyền)</option>
                </select>
              </div>

              {/* Sticky Action Footer */}
              <div className="sticky bottom-0 bg-white dark:bg-zinc-900 pt-3 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  disabled={isSubmittingCreate}
                  className="px-4 py-2 rounded-xl text-xs font-medium bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingCreate}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm shadow-indigo-600/20 disabled:opacity-50"
                >
                  {isSubmittingCreate ? 'Đang tạo...' : 'Tạo tài khoản'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: RESET PASSWORD */}
      {isResetPasswordModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs">
          <div className="relative w-full max-w-sm bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 shadow-xl overflow-hidden p-5 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100 dark:border-zinc-800">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                  <KeyRound className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                    Đặt lại mật khẩu
                  </h3>
                  <p className="text-[11px] text-zinc-400">Cấp mật khẩu mới trực tiếp</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsResetPasswordModalOpen(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <TargetUserMiniBanner user={selectedTargetUser} />

            <form onSubmit={handleResetPassword} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Mật khẩu mới <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type={showResetPassword ? 'text' : 'password'}
                    required
                    placeholder="Tối thiểu 6 ký tự"
                    value={newPasswordInput}
                    onChange={(e) => setNewPasswordInput(e.target.value)}
                    className="w-full pl-3.5 pr-10 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/80 text-xs sm:text-sm font-mono focus:outline-hidden focus:ring-2 focus:ring-amber-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowResetPassword(!showResetPassword)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 p-1"
                  >
                    {showResetPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsResetPasswordModalOpen(false)}
                  disabled={isSubmittingReset}
                  className="px-4 py-2 rounded-xl text-xs font-medium bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingReset}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-amber-600 hover:bg-amber-500 text-white shadow-sm shadow-amber-600/20 disabled:opacity-50 transition-all"
                >
                  {isSubmittingReset ? 'Đang lưu...' : 'Lưu mật khẩu'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: CHANGE ROLE */}
      {isChangeRoleModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs">
          <div className="relative w-full max-w-sm bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 shadow-xl overflow-hidden p-5 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100 dark:border-zinc-800">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                  <Shield className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                    Phân quyền vai trò
                  </h3>
                  <p className="text-[11px] text-zinc-400">Chọn vai trò hệ thống mới</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsChangeRoleModalOpen(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <TargetUserMiniBanner user={selectedTargetUser} />

            <form onSubmit={handleChangeRole} className="space-y-4">
              {selectedTargetUser?.id === currentAdminId && (
                <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-600 dark:text-rose-400 flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span className="text-[11px] leading-tight">Không thể tự hạ quyền quản trị của chính bạn.</span>
                </div>
              )}

              {/* Linear-style Interactive Role Cards */}
              <div className="space-y-2">
                {(
                  [
                    {
                      role: 'ADMIN' as UserRole,
                      name: 'Quản trị viên',
                      desc: 'Toàn quyền điều hành hệ thống',
                      icon: Shield,
                      activeColor: 'border-rose-500 bg-rose-50/20 dark:bg-rose-950/20 text-rose-600 dark:text-rose-400',
                    },
                    {
                      role: 'TEACHER' as UserRole,
                      name: 'Giáo viên',
                      desc: 'Soạn bộ câu hỏi & chấm điểm',
                      icon: BookOpen,
                      activeColor: 'border-indigo-500 bg-indigo-50/20 dark:bg-indigo-950/20 text-indigo-600 dark:text-indigo-400',
                    },
                    {
                      role: 'STUDENT' as UserRole,
                      name: 'Học sinh',
                      desc: 'Tham gia làm bài & xem kết quả',
                      icon: GraduationCap,
                      activeColor: 'border-emerald-500 bg-emerald-50/20 dark:bg-emerald-950/20 text-emerald-600 dark:text-emerald-400',
                    },
                  ]
                ).map(({ role: r, name, desc, icon: Icon, activeColor }) => {
                  const isSelected = newRoleSelect === r;
                  const isDemotingSelf = selectedTargetUser?.id === currentAdminId && r !== 'ADMIN';

                  return (
                    <button
                      key={r}
                      type="button"
                      disabled={isDemotingSelf}
                      onClick={() => setNewRoleSelect(r)}
                      className={`w-full flex items-center justify-between p-3 rounded-xl border text-left transition-all duration-200 ${
                        isSelected
                          ? `${activeColor} ring-1 ring-current`
                          : 'border-zinc-200/80 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 bg-white dark:bg-zinc-900/60'
                      } ${isDemotingSelf ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'}`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                          isSelected ? 'bg-current/10' : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500'
                        }`}>
                          <Icon className="w-3.5 h-3.5" />
                        </div>
                        <div className="min-w-0">
                          <div className="font-semibold text-xs text-zinc-900 dark:text-zinc-100 truncate">
                            {name}
                          </div>
                          <div className="text-[11px] text-zinc-400 truncate">
                            {desc}
                          </div>
                        </div>
                      </div>

                      {isSelected && (
                        <div className="w-4 h-4 rounded-full bg-current flex items-center justify-center text-white shrink-0 ml-2">
                          <Check className="w-2.5 h-2.5 stroke-[3]" />
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsChangeRoleModalOpen(false)}
                  disabled={isSubmittingRole}
                  className="px-4 py-2 rounded-xl text-xs font-medium bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingRole || newRoleSelect === selectedTargetUser?.role}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm shadow-indigo-600/20 disabled:opacity-50 transition-all"
                >
                  {isSubmittingRole ? 'Đang lưu...' : 'Lưu vai trò'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 4: CONFIRM TOGGLE STATUS */}
      {isToggleStatusModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs">
          <div className="relative w-full max-w-sm bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 shadow-xl overflow-hidden p-5 space-y-4">
            <div className="flex items-center gap-2.5">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  selectedTargetUser?.isActive
                    ? 'bg-rose-500/10 text-rose-600'
                    : 'bg-emerald-500/10 text-emerald-600'
                }`}
              >
                {selectedTargetUser?.isActive ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
              </div>
              <div>
                <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                  {selectedTargetUser?.isActive ? 'Khóa tài khoản' : 'Mở khóa tài khoản'}
                </h3>
                <p className="text-[11px] text-zinc-400">
                  {selectedTargetUser?.isActive ? 'Tạm ngưng quyền truy cập hệ thống' : 'Khôi phục quyền truy cập'}
                </p>
              </div>
            </div>

            <TargetUserMiniBanner user={selectedTargetUser} />

            <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsToggleStatusModalOpen(false)}
                disabled={isSubmittingToggle}
                className="px-4 py-2 rounded-xl text-xs font-medium bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleToggleStatus}
                disabled={isSubmittingToggle}
                className={`px-4 py-2 rounded-xl text-xs font-semibold text-white shadow-sm transition-all disabled:opacity-50 ${
                  selectedTargetUser?.isActive
                    ? 'bg-rose-600 hover:bg-rose-500 shadow-rose-600/20'
                    : 'bg-emerald-600 hover:bg-emerald-500 shadow-emerald-600/20'
                }`}
              >
                {isSubmittingToggle
                  ? 'Đang xử lý...'
                  : selectedTargetUser?.isActive
                  ? 'Khóa tài khoản'
                  : 'Mở khóa'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
