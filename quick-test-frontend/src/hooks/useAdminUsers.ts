import { useState, useCallback, useEffect } from 'react';
import toast from 'react-hot-toast';
import { adminService } from '@/services/admin.service';
import { useAuthStore } from '@/stores/authStore';
import type { PageResponse } from '@/types/exam';
import type { AdminUser, UserRole } from '@/types/admin';

export interface CreateUserFormState {
  username: string;
  email: string;
  fullName: string;
  password: string;
  role: UserRole;
}

/**
 * Custom hook encapsulating state, pagination, filters, and CRUD handlers
 * for the Admin Users management page.
 */
export function useAdminUsers() {
  const { user: currentAdmin, isAuthenticated, isLoggedIn } = useAuthStore();

  // User list & pagination
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [currentPage, setCurrentPage] = useState(0);
  const [pageSize] = useState(10);
  const [isLoading, setIsLoading] = useState(true);

  // Filters
  const [searchKeyword, setSearchKeyword] = useState('');
  const [selectedRole, setSelectedRole] = useState<string>('ALL');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');

  // Modals visibility
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isResetPasswordModalOpen, setIsResetPasswordModalOpen] = useState(false);
  const [isChangeRoleModalOpen, setIsChangeRoleModalOpen] = useState(false);
  const [isToggleStatusModalOpen, setIsToggleStatusModalOpen] = useState(false);

  // Selected target user for modal actions
  const [selectedTargetUser, setSelectedTargetUser] = useState<AdminUser | null>(null);

  // Form inputs
  const [createForm, setCreateForm] = useState<CreateUserFormState>({
    username: '',
    email: '',
    fullName: '',
    password: '',
    role: 'STUDENT',
  });
  const [showCreatePassword, setShowCreatePassword] = useState(false);
  const [isSubmittingCreate, setIsSubmittingCreate] = useState(false);

  const [newPasswordInput, setNewPasswordInput] = useState('');
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [isSubmittingReset, setIsSubmittingReset] = useState(false);

  const [newRoleSelect, setNewRoleSelect] = useState<UserRole>('STUDENT');
  const [isSubmittingRole, setIsSubmittingRole] = useState(false);

  const [isSubmittingToggle, setIsSubmittingToggle] = useState(false);

  // Fetch paginated users
  const fetchUsers = useCallback(async () => {
    setIsLoading(true);
    try {
      const activeParam =
        selectedStatus === 'ACTIVE' ? true : selectedStatus === 'INACTIVE' ? false : undefined;
      const roleParam = selectedRole === 'ALL' ? undefined : (selectedRole as UserRole);

      const data: PageResponse<AdminUser> = await adminService.listUsers({
        page: currentPage,
        size: pageSize,
        search: searchKeyword,
        role: roleParam,
        isActive: activeParam,
        sort: 'createdAt,desc',
      });

      setUsers(data.content || []);
      setTotalPages(data.totalPages || 0);
      setTotalElements(data.totalElements || 0);
    } catch (error) {
      console.error('Failed to fetch user list:', error);
    } finally {
      setIsLoading(false);
    }
  }, [currentPage, pageSize, searchKeyword, selectedRole, selectedStatus]);

  useEffect(() => {
    if (isAuthenticated || isLoggedIn()) {
      fetchUsers();
    }
  }, [isAuthenticated, isLoggedIn, fetchUsers]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setCurrentPage(0);
    fetchUsers();
  };

  const handleResetFilters = () => {
    setSearchKeyword('');
    setSelectedRole('ALL');
    setSelectedStatus('ALL');
    setCurrentPage(0);
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !createForm.username.trim() ||
      !createForm.email.trim() ||
      !createForm.password.trim() ||
      !createForm.fullName.trim()
    ) {
      toast.error('Vui lòng điền đầy đủ các thông tin bắt buộc');
      return;
    }
    if (createForm.password.length < 6) {
      toast.error('Mật khẩu phải có ít nhất 6 ký tự');
      return;
    }

    setIsSubmittingCreate(true);
    try {
      await adminService.createUser({
        username: createForm.username.trim(),
        email: createForm.email.trim(),
        fullName: createForm.fullName.trim(),
        password: createForm.password,
        role: createForm.role,
      });

      toast.success('Đã tạo tài khoản người dùng thành công!');
      setIsCreateModalOpen(false);
      setCreateForm({
        username: '',
        email: '',
        fullName: '',
        password: '',
        role: 'STUDENT',
      });
      fetchUsers();
    } catch {
      // Error handled by global axios interceptor
    } finally {
      setIsSubmittingCreate(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTargetUser) return;
    if (newPasswordInput.length < 6) {
      toast.error('Mật khẩu mới phải có ít nhất 6 ký tự');
      return;
    }

    setIsSubmittingReset(true);
    try {
      await adminService.resetUserPassword(selectedTargetUser.id, {
        newPassword: newPasswordInput,
      });
      toast.success('Đã đặt lại mật khẩu mới thành công!');
      setIsResetPasswordModalOpen(false);
      setNewPasswordInput('');
    } catch {
      // Error handled by global axios interceptor
    } finally {
      setIsSubmittingReset(false);
    }
  };

  const handleChangeRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTargetUser) return;

    if (selectedTargetUser.id === currentAdmin?.id && newRoleSelect !== 'ADMIN') {
      toast.error('Bạn không thể tự gỡ quyền Quản trị viên của chính mình');
      return;
    }

    setIsSubmittingRole(true);
    try {
      await adminService.updateUserRole(selectedTargetUser.id, newRoleSelect);
      toast.success('Đã cập nhật vai trò người dùng thành công!');
      setIsChangeRoleModalOpen(false);
      fetchUsers();
    } catch {
      // Error handled by global axios interceptor
    } finally {
      setIsSubmittingRole(false);
    }
  };

  const handleToggleStatus = async () => {
    if (!selectedTargetUser) return;

    if (selectedTargetUser.id === currentAdmin?.id) {
      toast.error('Bạn không thể tự khóa tài khoản của chính mình');
      return;
    }

    setIsSubmittingToggle(true);
    try {
      await adminService.toggleUserStatus(selectedTargetUser.id);
      toast.success(
        selectedTargetUser.isActive
          ? 'Đã khóa tài khoản thành công!'
          : 'Đã mở khóa tài khoản thành công!'
      );
      setIsToggleStatusModalOpen(false);
      fetchUsers();
    } catch {
      // Error handled by global axios interceptor
    } finally {
      setIsSubmittingToggle(false);
    }
  };

  const isFiltered = Boolean(searchKeyword || selectedRole !== 'ALL' || selectedStatus !== 'ALL');

  return {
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
  };
}
