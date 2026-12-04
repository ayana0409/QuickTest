'use client';

import Link from 'next/link';
import {
  Users,
  UserPlus,
  Shield,
  KeyRound,
  Lock,
  Unlock,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Eye,
  UserCheck,
  GraduationCap,
} from 'lucide-react';
import type { UserRole } from '@/types/admin';
import { useAdminUsers } from '@/hooks/useAdminUsers';
import { AdminUsersKpiAndFilters } from '@/components/admin/users/AdminUsersKpiAndFilters';
import { AdminUsersModals } from '@/components/admin/users/AdminUsersModals';

/** Render role badge variant with icon. */
function getRoleBadge(role: UserRole) {
  switch (role) {
    case 'ADMIN':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 whitespace-nowrap">
          <Shield className="w-3 h-3" />
          Quản trị viên
        </span>
      );
    case 'TEACHER':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 whitespace-nowrap">
          <UserCheck className="w-3 h-3" />
          Giáo viên
        </span>
      );
    case 'STUDENT':
    default:
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 whitespace-nowrap">
          <GraduationCap className="w-3 h-3" />
          Học sinh
        </span>
      );
  }
}

export default function AdminUsersPage() {
  const {
    currentAdmin,
    users,
    totalPages,
    totalElements,
    currentPage,
    setCurrentPage,
    isLoading,
    searchKeyword,
    setSearchKeyword,
    selectedRole,
    setSelectedRole,
    selectedStatus,
    setSelectedStatus,
    isCreateModalOpen,
    setIsCreateModalOpen,
    isResetPasswordModalOpen,
    setIsResetPasswordModalOpen,
    isChangeRoleModalOpen,
    setIsChangeRoleModalOpen,
    isToggleStatusModalOpen,
    setIsToggleStatusModalOpen,
    selectedTargetUser,
    setSelectedTargetUser,
    createForm,
    setCreateForm,
    showCreatePassword,
    setShowCreatePassword,
    isSubmittingCreate,
    newPasswordInput,
    setNewPasswordInput,
    showResetPassword,
    setShowResetPassword,
    isSubmittingReset,
    newRoleSelect,
    setNewRoleSelect,
    isSubmittingRole,
    isSubmittingToggle,
    isFiltered,
    fetchUsers,
    handleSearchSubmit,
    handleResetFilters,
    handleCreateUser,
    handleResetPassword,
    handleChangeRole,
    handleToggleStatus,
  } = useAdminUsers();

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-16 font-sans">
      {/* Top Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-200/80 dark:border-zinc-800 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
              Quản lý Người dùng
            </h1>
            <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 whitespace-nowrap">
              {totalElements} tài khoản
            </span>
          </div>
          <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            Quản lý tài khoản người dùng, phân quyền vai trò và điều phối truy cập
          </p>
        </div>

        {/* Header Action Buttons */}
        <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
          <button
            type="button"
            onClick={fetchUsers}
            disabled={isLoading}
            className="p-2 sm:px-3 sm:py-2 rounded-xl text-xs font-medium border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 transition-colors shadow-2xs flex items-center gap-1.5 whitespace-nowrap"
            title="Làm mới danh sách"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-zinc-500 ${isLoading ? 'animate-spin text-indigo-600' : ''}`} />
            <span className="hidden md:inline">Làm mới</span>
          </button>

          <button
            type="button"
            onClick={() => setIsCreateModalOpen(true)}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm shadow-indigo-600/20 active:scale-95 transition-all flex items-center gap-1.5 whitespace-nowrap"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Thêm người dùng</span>
          </button>
        </div>
      </div>

      {/* Role KPI Cards & Search/Filter Bar */}
      <AdminUsersKpiAndFilters
        totalElements={totalElements}
        selectedRole={selectedRole}
        setSelectedRole={setSelectedRole}
        searchKeyword={searchKeyword}
        setSearchKeyword={setSearchKeyword}
        selectedStatus={selectedStatus}
        setSelectedStatus={setSelectedStatus}
        setCurrentPage={setCurrentPage}
        isFiltered={isFiltered}
        handleSearchSubmit={handleSearchSubmit}
        handleResetFilters={handleResetFilters}
      />

      {/* Main Content: Desktop Table + Mobile Card List */}
      {isLoading ? (
        <div className="py-20 text-center rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 shadow-2xs">
          <RefreshCw className="w-7 h-7 animate-spin mx-auto text-indigo-600 dark:text-indigo-400 mb-2" />
          <p className="text-xs sm:text-sm font-medium text-zinc-500 dark:text-zinc-400">
            Đang tải danh sách người dùng...
          </p>
        </div>
      ) : users.length === 0 ? (
        <div className="py-16 text-center rounded-2xl bg-white dark:bg-zinc-900 border border-dashed border-zinc-300 dark:border-zinc-800 p-6 space-y-3">
          <div className="w-10 h-10 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-400 mx-auto flex items-center justify-center">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-zinc-100">
              Không tìm thấy tài khoản nào
            </h3>
            <p className="text-xs text-zinc-500 max-w-sm mx-auto mt-1">
              Không có người dùng nào khớp với bộ lọc tìm kiếm hiện tại.
            </p>
          </div>
          {isFiltered && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 transition-colors"
            >
              Đặt lại bộ lọc
            </button>
          )}
        </div>
      ) : (
        <>
          {/* 1. Desktop Table View */}
          <div className="hidden md:block overflow-hidden rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-2xs">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="border-b border-zinc-100 dark:border-zinc-800/80 bg-zinc-50/70 dark:bg-zinc-900/80 text-xs font-semibold text-zinc-400 uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-5">Người dùng</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">Vai trò</th>
                  <th className="py-3 px-4">Trạng thái</th>
                  <th className="py-3 px-4">Ngày tạo</th>
                  <th className="py-3 px-5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                {users.map((u) => {
                  const isCurrentAdmin = u.id === currentAdmin?.id;
                  const isSsoUser = Boolean(u.authProvider && u.authProvider !== 'LOCAL');

                  return (
                    <tr
                      key={u.id}
                      className="hover:bg-zinc-50/60 dark:hover:bg-zinc-800/30 transition-colors"
                    >
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 border border-zinc-200/60 dark:border-zinc-700/60 shrink-0">
                            {u.fullName ? u.fullName.charAt(0).toUpperCase() : u.username.charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 truncate">
                              <span className="font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                                {u.fullName}
                              </span>
                              {isCurrentAdmin && (
                                <span className="text-[10px] px-1.5 py-0.2 rounded font-medium bg-zinc-100 dark:bg-zinc-800 text-zinc-500 whitespace-nowrap">
                                  Bạn
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-zinc-400 font-mono">
                              @{u.username}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="text-zinc-700 dark:text-zinc-300 text-xs truncate max-w-[200px]">
                          {u.email}
                        </div>
                        {isSsoUser && (
                          <span className="text-[10px] px-1.5 py-0.2 rounded font-medium bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 whitespace-nowrap mt-0.5 inline-block">
                            SSO ({u.authProvider})
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4">{getRoleBadge(u.role)}</td>

                      <td className="py-3.5 px-4">
                        {u.isActive ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                            Hoạt động
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 whitespace-nowrap">
                            <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                            Đã khóa
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-xs text-zinc-400 whitespace-nowrap">
                        {u.createdAt ? new Date(u.createdAt).toLocaleDateString('vi-VN') : '—'}
                      </td>

                      <td className="py-3.5 px-5 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Link href={`/admin/users/${u.id}`}>
                            <button
                              type="button"
                              className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                              title="Xem chi tiết"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                          </Link>

                          <button
                            type="button"
                            onClick={() => {
                              setSelectedTargetUser(u);
                              setNewRoleSelect(u.role);
                              setIsChangeRoleModalOpen(true);
                            }}
                            className="p-1.5 rounded-lg text-zinc-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition-colors"
                            title="Phân quyền vai trò"
                          >
                            <Shield className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            disabled={isSsoUser}
                            onClick={() => {
                              setSelectedTargetUser(u);
                              setNewPasswordInput('');
                              setIsResetPasswordModalOpen(true);
                            }}
                            className={`p-1.5 rounded-lg transition-colors ${isSsoUser
                                ? 'text-zinc-200 dark:text-zinc-800 cursor-not-allowed'
                                : 'text-zinc-400 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40'
                              }`}
                            title={isSsoUser ? 'Không hỗ trợ đổi mật khẩu SSO' : 'Đặt lại mật khẩu'}
                          >
                            <KeyRound className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            disabled={isCurrentAdmin}
                            onClick={() => {
                              setSelectedTargetUser(u);
                              setIsToggleStatusModalOpen(true);
                            }}
                            className={`p-1.5 rounded-lg transition-colors ${isCurrentAdmin
                                ? 'text-zinc-200 dark:text-zinc-800 cursor-not-allowed'
                                : u.isActive
                                  ? 'text-zinc-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40'
                                  : 'text-zinc-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                              }`}
                            title={
                              isCurrentAdmin
                                ? 'Không thể tự khóa tài khoản của bạn'
                                : u.isActive
                                  ? 'Khóa tài khoản'
                                  : 'Mở khóa tài khoản'
                            }
                          >
                            {u.isActive ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* 2. Mobile Responsive Card List */}
          <div className="md:hidden space-y-3">
            {users.map((u) => {
              const isCurrentAdmin = u.id === currentAdmin?.id;
              const isSsoUser = Boolean(u.authProvider && u.authProvider !== 'LOCAL');

              return (
                <div
                  key={u.id}
                  className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 shadow-2xs space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 border border-zinc-200/60 dark:border-zinc-700/60 shrink-0">
                        {u.fullName ? u.fullName.charAt(0).toUpperCase() : u.username.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 truncate">
                          <span className="font-semibold text-zinc-900 dark:text-zinc-100 text-sm truncate">
                            {u.fullName}
                          </span>
                          {isCurrentAdmin && (
                            <span className="text-[10px] px-1.5 py-0.2 rounded font-medium bg-zinc-100 dark:bg-zinc-800 text-zinc-500 whitespace-nowrap">
                              Bạn
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-zinc-400 font-mono truncate">
                          @{u.username}
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0 flex items-center gap-1.5">
                      {getRoleBadge(u.role)}
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs text-zinc-500 pt-1 border-t border-zinc-100 dark:border-zinc-800/80 gap-2">
                    <span className="truncate max-w-[200px]">{u.email}</span>
                    {u.isActive ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400 shrink-0">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        Hoạt động
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-600 dark:text-rose-400 shrink-0">
                        <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                        Đã khóa
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-zinc-100 dark:border-zinc-800/80">
                    <span className="text-[11px] text-zinc-400">
                      {u.createdAt ? new Date(u.createdAt).toLocaleDateString('vi-VN') : '—'}
                    </span>

                    <div className="flex items-center gap-1">
                      <Link href={`/admin/users/${u.id}`}>
                        <button
                          type="button"
                          className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                          title="Xem chi tiết"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      </Link>

                      <button
                        type="button"
                        onClick={() => {
                          setSelectedTargetUser(u);
                          setNewRoleSelect(u.role);
                          setIsChangeRoleModalOpen(true);
                        }}
                        className="p-1.5 rounded-lg text-zinc-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition-colors"
                        title="Phân quyền vai trò"
                      >
                        <Shield className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        disabled={isSsoUser}
                        onClick={() => {
                          setSelectedTargetUser(u);
                          setNewPasswordInput('');
                          setIsResetPasswordModalOpen(true);
                        }}
                        className={`p-1.5 rounded-lg transition-colors ${isSsoUser
                            ? 'text-zinc-200 dark:text-zinc-800 cursor-not-allowed'
                            : 'text-zinc-400 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40'
                          }`}
                        title={isSsoUser ? 'Không hỗ trợ tài khoản SSO' : 'Đặt lại mật khẩu'}
                      >
                        <KeyRound className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        disabled={isCurrentAdmin}
                        onClick={() => {
                          setSelectedTargetUser(u);
                          setIsToggleStatusModalOpen(true);
                        }}
                        className={`p-1.5 rounded-lg transition-colors ${isCurrentAdmin
                            ? 'text-zinc-200 dark:text-zinc-800 cursor-not-allowed'
                            : u.isActive
                              ? 'text-zinc-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40'
                              : 'text-zinc-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                          }`}
                        title={u.isActive ? 'Khóa' : 'Mở khóa'}
                      >
                        {u.isActive ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Pagination Bar */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between gap-4 pt-4 border-t border-zinc-200/80 dark:border-zinc-800 flex-wrap">
          <div className="text-xs text-zinc-400">
            Trang <strong className="text-zinc-800 dark:text-zinc-200">{currentPage + 1}</strong> / {totalPages} ({totalElements} tài khoản)
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setCurrentPage((p) => Math.max(p - 1, 0))}
              disabled={currentPage === 0 || isLoading}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 disabled:opacity-40 transition-colors shadow-2xs"
            >
              <ChevronLeft className="w-4 h-4" /> Trước
            </button>
            <button
              onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages - 1))}
              disabled={currentPage >= totalPages - 1 || isLoading}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 disabled:opacity-40 transition-colors shadow-2xs"
            >
              Sau <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Modals */}
      <AdminUsersModals
        currentAdminId={currentAdmin?.id}
        selectedTargetUser={selectedTargetUser}
        isCreateModalOpen={isCreateModalOpen}
        setIsCreateModalOpen={setIsCreateModalOpen}
        createForm={createForm}
        setCreateForm={setCreateForm}
        showCreatePassword={showCreatePassword}
        setShowCreatePassword={setShowCreatePassword}
        isSubmittingCreate={isSubmittingCreate}
        handleCreateUser={handleCreateUser}
        isResetPasswordModalOpen={isResetPasswordModalOpen}
        setIsResetPasswordModalOpen={setIsResetPasswordModalOpen}
        newPasswordInput={newPasswordInput}
        setNewPasswordInput={setNewPasswordInput}
        showResetPassword={showResetPassword}
        setShowResetPassword={setShowResetPassword}
        isSubmittingReset={isSubmittingReset}
        handleResetPassword={handleResetPassword}
        isChangeRoleModalOpen={isChangeRoleModalOpen}
        setIsChangeRoleModalOpen={setIsChangeRoleModalOpen}
        newRoleSelect={newRoleSelect}
        setNewRoleSelect={setNewRoleSelect}
        isSubmittingRole={isSubmittingRole}
        handleChangeRole={handleChangeRole}
        isToggleStatusModalOpen={isToggleStatusModalOpen}
        setIsToggleStatusModalOpen={setIsToggleStatusModalOpen}
        isSubmittingToggle={isSubmittingToggle}
        handleToggleStatus={handleToggleStatus}
      />
    </div>
  );
}
