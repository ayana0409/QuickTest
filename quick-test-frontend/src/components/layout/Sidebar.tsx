'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Users,
  BookOpen,
  FileCheck,
  BarChart3,
  GraduationCap,
  Clock,
  Award,
  Settings,
  LogOut,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  X,
  User as UserIcon,
  ShieldAlert,
  Shield,
  Activity,
  Cpu,
  Sparkles,
  Camera,
} from 'lucide-react';
import { useAuthStore } from '@/stores/authStore';

interface NavItem {
  label: string;
  href: string;
  icon: React.ElementType;
}

const roleNavItems: Record<string, NavItem[]> = {
  ADMIN: [
    { label: 'Tổng quan hệ thống', href: '/admin', icon: LayoutDashboard },
    { label: 'Cấu hình AI', href: '/admin/ai', icon: Cpu },
    { label: 'Quản lý người dùng', href: '/admin/users', icon: Users },
    { label: 'Kiểm duyệt nội dung', href: '/admin/moderation', icon: ShieldAlert },
    { label: 'Giám sát phòng làm bài', href: '/admin/exams', icon: Shield },
    { label: 'Nhật ký hệ thống', href: '/admin/logs', icon: FileCheck },
    { label: 'Ảnh giám sát', href: '/admin/media', icon: Camera },
    { label: 'Tình trạng hệ thống', href: '/admin/health', icon: Activity },
    { label: 'Cài đặt hệ thống', href: '/admin/settings', icon: Settings },
  ],
  TEACHER: [
    { label: 'Tổng quan', href: '/teacher', icon: LayoutDashboard },
    { label: 'Quản lý bộ câu hỏi', href: '/teacher/exams', icon: BookOpen },
    { label: 'Chấm điểm & Đánh giá', href: '/teacher/grading', icon: FileCheck },
    { label: 'Tác vụ tự động', href: '/teacher/ai-tasks', icon: Sparkles },
  ],
  STUDENT: [
    { label: 'Bộ câu hỏi của tôi', href: '/student', icon: GraduationCap },
    { label: 'Lịch sử làm bài', href: '/student/history', icon: Clock },
    { label: 'Kết quả & Chứng chỉ', href: '/student/results', icon: Award },
  ],
};


interface SidebarProps {
  isMobileOpen: boolean;
  onMobileClose: () => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
}

export function Sidebar({
  isMobileOpen,
  onMobileClose,
  isCollapsed,
  onToggleCollapse,
}: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, activeRole, setActiveRole, hasRole, logout } = useAuthStore();

  const [isStudentMenuOpen, setIsStudentMenuOpen] = React.useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return window.location.pathname.startsWith('/student');
    }
    return false;
  });

  const [isTeacherMenuOpen, setIsTeacherMenuOpen] = React.useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return window.location.pathname.startsWith('/teacher');
    }
    return false;
  });

  React.useEffect(() => {
    if (pathname.startsWith('/student')) {
      setIsStudentMenuOpen(true);
    }
    if (pathname.startsWith('/teacher')) {
      setIsTeacherMenuOpen(true);
    }
  }, [pathname]);

  // Dismiss mobile drawer when pressing Escape for keyboard accessibility
  React.useEffect(() => {
    if (!isMobileOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onMobileClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isMobileOpen, onMobileClose]);

  const currentRole = (activeRole || 'STUDENT').toUpperCase();
  const navItems = roleNavItems[currentRole] || roleNavItems.STUDENT;
  const isProfileActive = pathname === '/profile' || pathname.startsWith('/teacher/profile');

  const handleLogout = async () => {
    await logout();
    router.push('/login');
  };

  const NavContent = () => (
    <div className="flex flex-col h-full select-none">
      {/* Brand Header */}
      <div className="h-16 flex items-center justify-between px-4 border-b border-zinc-200 dark:border-zinc-800">
        <Link href="/" className="flex items-center gap-3 overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo.png"
            alt="QuickTest Logo"
            className="w-9 h-9 object-contain rounded-xl shrink-0"
          />
          {!isCollapsed && (
            <div className="flex flex-col">
              <span className="font-bold text-base tracking-tight text-zinc-900 dark:text-zinc-100">
                Quick<span className="text-indigo-600">Test</span>
              </span>
              <span className="text-[10px] font-medium text-zinc-400 uppercase tracking-wider">
                Online Assessment
              </span>
            </div>
          )}
        </Link>

        {/* Mobile close button */}
        <button
          type="button"
          onClick={onMobileClose}
          className="lg:hidden p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
          aria-label="Close sidebar"
        >
          <X className="w-5 h-5" />
        </button>
      </div>


      {/* Navigation Links */}
      <nav aria-label="Điều hướng chính" className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        <div className="space-y-1">
          {navItems.map((item) => {
            const isActive =
              pathname === item.href ||
              (item.href !== '/admin' &&
                item.href !== '/teacher' &&
                item.href !== '/student' &&
                pathname.startsWith(item.href));

            const ItemIcon = item.icon;

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onMobileClose}
                aria-current={isActive ? 'page' : undefined}
                title={isCollapsed ? item.label : undefined}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 ${
                  isActive
                    ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/20 font-semibold'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800/60'
                } ${isCollapsed ? 'justify-center px-2' : ''}`}
              >
                <ItemIcon
                  className={`w-5 h-5 shrink-0 ${
                    isActive ? 'text-white' : 'text-zinc-500 dark:text-zinc-400'
                  }`}
                />
                {!isCollapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </div>

        {/* Teacher Zone Section — visible only when active role is ADMIN */}
        {currentRole === 'ADMIN' && (
          <div className="pt-3 mt-3 border-t border-zinc-200 dark:border-zinc-800">
            {!isCollapsed ? (
              <button
                type="button"
                onClick={() => setIsTeacherMenuOpen((prev) => !prev)}
                className={`w-full flex items-center justify-between px-3 py-2 text-xs font-semibold uppercase tracking-wider rounded-xl transition-all duration-150 cursor-pointer ${
                  isTeacherMenuOpen || pathname.startsWith('/teacher')
                    ? 'text-indigo-700 dark:text-indigo-400 bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200/60 dark:border-indigo-800/40'
                    : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800/60'
                }`}
              >
                <div className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                  <span>Khu vực Người tạo đề</span>
                </div>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-200 ${
                    isTeacherMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
            ) : (
              <div className="flex justify-center py-1">
                <button
                  type="button"
                  onClick={() => setIsTeacherMenuOpen((prev) => !prev)}
                  className={`p-2 rounded-xl transition-colors cursor-pointer ${
                    isTeacherMenuOpen || pathname.startsWith('/teacher')
                      ? 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/40 dark:text-indigo-400'
                      : 'text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                  }`}
                  title="Khu vực Người tạo đề"
                >
                  <BookOpen className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                </button>
              </div>
            )}

            {/* Collapsible Teacher Menu Items */}
            {(isTeacherMenuOpen || isCollapsed) && (
              <div className="mt-1.5 space-y-1">
                {roleNavItems.TEACHER.map((item) => {
                  const isActive =
                    pathname === item.href ||
                    (item.href !== '/teacher' && pathname.startsWith(item.href));

                  const ItemIcon = item.icon;

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={onMobileClose}
                      aria-current={isActive ? 'page' : undefined}
                      title={isCollapsed ? item.label : undefined}
                      className={`flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition-all duration-150 ${
                        isActive
                          ? 'bg-indigo-600 text-white shadow-xs font-semibold'
                          : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800/60'
                      } ${isCollapsed ? 'justify-center px-2' : ''}`}
                    >
                      <ItemIcon
                        className={`w-4 h-4 shrink-0 ${
                          isActive ? 'text-white' : 'text-indigo-500'
                        }`}
                      />
                      {!isCollapsed && (
                        <span className="truncate">{item.label}</span>
                      )}
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Student Zone Section — visible for TEACHER and ADMIN */}
        {(currentRole === 'TEACHER' || currentRole === 'ADMIN') && (
          <div className="pt-3 mt-3 border-t border-zinc-200 dark:border-zinc-800">
            {!isCollapsed ? (
              <button
                type="button"
                onClick={() => setIsStudentMenuOpen((prev) => !prev)}
                className={`w-full flex items-center justify-between px-3 py-2 text-xs font-semibold uppercase tracking-wider rounded-xl transition-all duration-150 cursor-pointer ${
                  isStudentMenuOpen || pathname.startsWith('/student')
                    ? 'text-emerald-700 dark:text-emerald-400 bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200/60 dark:border-emerald-800/40'
                    : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800/60'
                }`}
              >
                <div className="flex items-center gap-2">
                  <GraduationCap className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>Khu vực Người học</span>
                </div>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-200 ${
                    isStudentMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
            ) : (
              <div className="flex justify-center py-1">
                <button
                  type="button"
                  onClick={() => setIsStudentMenuOpen((prev) => !prev)}
                  className={`p-2 rounded-xl transition-colors cursor-pointer ${
                    isStudentMenuOpen || pathname.startsWith('/student')
                      ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400'
                      : 'text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                  }`}
                  title="Khu vực Người học (Làm bài)"
                >
                  <GraduationCap className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                </button>
              </div>
            )}

            {/* Collapsible Student Menu Items */}
            {(isStudentMenuOpen || isCollapsed) && (
              <div className="mt-1.5 space-y-1">
                {roleNavItems.STUDENT.map((item) => {
                  const isActive =
                    pathname === item.href ||
                    (item.href !== '/student' && pathname.startsWith(item.href));

                  const ItemIcon = item.icon;

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={onMobileClose}
                      aria-current={isActive ? 'page' : undefined}
                      title={isCollapsed ? item.label : undefined}
                      className={`flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition-all duration-150 ${
                        isActive
                          ? 'bg-emerald-600 text-white shadow-xs font-semibold'
                          : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800/60'
                      } ${isCollapsed ? 'justify-center px-2' : ''}`}
                    >
                      <ItemIcon
                        className={`w-4 h-4 shrink-0 ${
                          isActive ? 'text-white' : 'text-emerald-500'
                        }`}
                      />
                      {!isCollapsed && (
                        <span className="truncate">{item.label}</span>
                      )}
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Back to Management Workspace when viewing as Student or Teacher */}
        {(currentRole === 'STUDENT' || currentRole === 'TEACHER') && (hasRole('TEACHER') || hasRole('ADMIN')) && (
          <div className="pt-3 mt-3 border-t border-zinc-200 dark:border-zinc-800">
            {!isCollapsed && (
              <div className="px-3 mb-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                  Quay lại Quản trị
                </span>
              </div>
            )}
            <div className="space-y-1">
              {/* Show Teacher button only when in STUDENT view and user has TEACHER role (but not ADMIN, since ADMIN already switches via activeRole) */}
              {currentRole === 'STUDENT' && hasRole('TEACHER') && !hasRole('ADMIN') && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveRole('TEACHER');
                    onMobileClose();
                    router.push('/teacher');
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition-colors cursor-pointer ${
                    isCollapsed ? 'justify-center px-2' : ''
                  }`}
                  title="Giao diện Giáo viên"
                >
                  <BookOpen className="w-4 h-4 shrink-0" />
                  {!isCollapsed && <span>Giao diện Giáo viên</span>}
                </button>
              )}
              {/* Show Admin button when in STUDENT or TEACHER view and user has ADMIN role */}
              {hasRole('ADMIN') && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveRole('ADMIN');
                    onMobileClose();
                    router.push('/admin');
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer ${
                    isCollapsed ? 'justify-center px-2' : ''
                  }`}
                  title="Giao diện Admin"
                >
                  <Shield className="w-4 h-4 shrink-0" />
                  {!isCollapsed && <span>Giao diện Admin</span>}
                </button>
              )}
            </div>
          </div>
        )}
      </nav>

      {/* User Info & Actions at Bottom */}
      <div className="p-3 border-t border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
        {/* Profile Navigation Link - Shared for all 3 roles */}
        <div className="mb-2">
          <Link
            href="/profile"
            onClick={onMobileClose}
            aria-current={isProfileActive ? 'page' : undefined}
            title={isCollapsed ? 'Thông tin cá nhân' : undefined}
            className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 ${
              isProfileActive
                ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/20 font-semibold'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800/60'
            } ${isCollapsed ? 'justify-center px-2' : ''}`}
          >
            <UserIcon
              className={`w-5 h-5 shrink-0 ${
                isProfileActive ? 'text-white' : 'text-zinc-500 dark:text-zinc-400'
              }`}
            />
            {!isCollapsed && <span className="truncate">Thông tin cá nhân</span>}
          </Link>
        </div>

        {!isCollapsed ? (
          <div className="space-y-1.5 pt-2 border-t border-zinc-100 dark:border-zinc-800/60">
            <Link
              href="/profile"
              onClick={onMobileClose}
              className="flex items-center gap-3 px-2 py-1.5 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer group"
              title="Xem thông tin cá nhân"
            >
              <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-indigo-500 to-purple-600 text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-xs group-hover:scale-105 transition-transform">
                {user?.fullName ? user.fullName.charAt(0).toUpperCase() : 'U'}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                  {user?.fullName || 'User Account'}
                </p>
                <p className="text-[11px] text-zinc-500 truncate">
                  {user?.email || 'user@quicktest.com'}
                </p>
              </div>
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span>Log out</span>
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800/60">
            <Link
              href="/profile"
              className="w-8 h-8 rounded-full bg-gradient-to-tr from-indigo-500 to-purple-600 text-white flex items-center justify-center font-bold text-xs hover:scale-105 transition-transform shadow-xs"
              title={user?.fullName || 'Xem thông tin cá nhân'}
            >
              {user?.fullName ? user.fullName.charAt(0).toUpperCase() : 'U'}
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="p-2 rounded-lg text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
              title="Log out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Desktop Collapse Toggle */}
        <div className="hidden lg:block pt-2">
          <button
            type="button"
            onClick={onToggleCollapse}
            className="w-full flex items-center justify-center p-1.5 rounded-lg text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {isCollapsed ? (
              <ChevronRight className="w-4 h-4" />
            ) : (
              <div className="flex items-center gap-2 text-xs font-medium">
                <ChevronLeft className="w-4 h-4" />
                <span>Collapse menu</span>
              </div>
            )}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile Drawer Overlay */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-xs lg:hidden transition-opacity"
          onClick={onMobileClose}
        />
      )}

      {/* Mobile Offcanvas Drawer */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-72 bg-white dark:bg-zinc-900 border-r border-zinc-200 dark:border-zinc-800 shadow-2xl lg:hidden transform transition-transform duration-300 ease-in-out ${
          isMobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <NavContent />
      </aside>

      {/* Desktop Persistent Sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 border-r border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 sticky top-0 h-screen transition-all duration-300 ease-in-out ${
          isCollapsed ? 'w-20' : 'w-64'
        }`}
      >
        <NavContent />
      </aside>
    </>
  );
}
