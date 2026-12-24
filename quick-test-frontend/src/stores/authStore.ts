import axios from 'axios';
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { ApiResponse, LoginResponse, Role, User } from '@/types/auth';
import { removeLegacyAuthCookies } from '@/lib/cookie';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8080/api';

let initializeInFlight: Promise<void> | null = null;

interface AuthState {
  user: User | null;
  token: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isInitialized: boolean;
  activeRole: string | null;

  // Actions
  login: (token: string, refreshToken: string, user: User) => void;
  logout: () => Promise<void>;
  clearAuthState: () => void;
  setUser: (user: User) => void;
  setToken: (token: string) => void;
  setRefreshToken: (refreshToken: string) => void;
  initializeAuth: () => Promise<void>;
  isLoggedIn: () => boolean;
  hasRole: (role: Role | string) => boolean;
  setActiveRole: (role: string) => void;
  getUserRoles: () => string[];
}

const resolveDefaultRole = (user: User | null): string | null => {
  if (!user) return null;
  const rawRoles: string[] = Array.isArray(user.roles) && user.roles.length > 0
    ? user.roles
    : user.role
    ? [user.role]
    : [];
  const normalized = rawRoles.map((r) => r.replace(/^ROLE_/, '').toUpperCase());
  if (normalized.includes('ADMIN')) return 'ADMIN';
  if (normalized.includes('TEACHER')) return 'TEACHER';
  if (normalized.includes('STUDENT')) return 'STUDENT';
  return normalized[0] || null;
};

const clearLegacyBrowserTokens = () => {
  removeLegacyAuthCookies();
  if (typeof window !== 'undefined') {
    localStorage.removeItem('token');
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('user');
  }
};

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      refreshToken: null,
      isAuthenticated: false,
      isLoading: false,
      isInitialized: false,
      activeRole: null,

      login: (_token: string, _refreshToken: string, user: User) => {
        // Backend issues HttpOnly cookies; clear any legacy browser-readable tokens
        clearLegacyBrowserTokens();
        const activeRole = resolveDefaultRole(user);

        set({
          token: null,
          refreshToken: null,
          user,
          activeRole,
          isAuthenticated: true,
          isLoading: false,
          isInitialized: true,
        });
      },

      clearAuthState: () => {
        clearLegacyBrowserTokens();
        set({
          user: null,
          token: null,
          refreshToken: null,
          activeRole: null,
          isAuthenticated: false,
          isLoading: false,
          isInitialized: true,
        });
      },

      logout: async () => {
        try {
          await axios.post(`${API_BASE_URL}/auth/logout`, {}, { withCredentials: true });
        } catch {
          // Always clear local UI state even if network or cookie revocation fails
        } finally {
          get().clearAuthState();
        }
      },

      setUser: (user: User) => {
        const activeRole = get().activeRole || resolveDefaultRole(user);
        set({ user, activeRole });
      },

      setActiveRole: (role: string) => {
        const normalized = role.replace(/^ROLE_/, '').toUpperCase();
        set({ activeRole: normalized });
      },

      getUserRoles: () => {
        const currentUser = get().user;
        if (!currentUser) return [];

        const rawRoles: string[] = Array.isArray(currentUser.roles) && currentUser.roles.length > 0
          ? currentUser.roles
          : currentUser.role
          ? [currentUser.role]
          : [];

        const roles = rawRoles.map((r) => r.replace(/^ROLE_/, '').toUpperCase());
        // Teachers and Admins are always allowed to access Student features as well
        if ((roles.includes('TEACHER') || roles.includes('ADMIN')) && !roles.includes('STUDENT')) {
          roles.push('STUDENT');
        }
        return roles;
      },

      setToken: (_token: string) => {
        clearLegacyBrowserTokens();
        set({ token: null, isAuthenticated: true });
      },

      setRefreshToken: (_refreshToken: string) => {
        clearLegacyBrowserTokens();
        set({ refreshToken: null });
      },

      initializeAuth: async () => {
        if (typeof window === 'undefined') return;
        clearLegacyBrowserTokens();

        if (get().isInitialized && get().isAuthenticated && get().user) {
          return;
        }

        if (initializeInFlight) {
          return initializeInFlight;
        }

        initializeInFlight = (async () => {
          try {
            const meResponse = await axios.get<ApiResponse<User>>(`${API_BASE_URL}/auth/me`, {
              withCredentials: true,
            });
            const fetchedUser = meResponse.data?.data;
            if (fetchedUser) {
              set({
                user: fetchedUser,
                token: null,
                refreshToken: null,
                activeRole: get().activeRole || resolveDefaultRole(fetchedUser),
                isAuthenticated: true,
                isInitialized: true,
              });
              return;
            }
            get().clearAuthState();
          } catch (err) {
            const status = axios.isAxiosError(err) ? err.response?.status : undefined;
            if (status === 401) {
              try {
                const refreshResponse = await axios.post<ApiResponse<LoginResponse>>(
                  `${API_BASE_URL}/auth/refresh`,
                  {},
                  { withCredentials: true }
                );
                const refreshedUser = refreshResponse.data?.data?.userInfo;
                if (refreshedUser) {
                  set({
                    user: refreshedUser,
                    token: null,
                    refreshToken: null,
                    activeRole: get().activeRole || resolveDefaultRole(refreshedUser),
                    isAuthenticated: true,
                    isInitialized: true,
                  });
                  return;
                }
              } catch {
                // Fall through to clear auth state
              }
              get().clearAuthState();
            } else if (status === 403) {
              get().clearAuthState();
            } else {
              // Preserve cached user info only when backend is temporarily unreachable
              set({ isInitialized: true });
            }
          } finally {
            initializeInFlight = null;
          }
        })();

        return initializeInFlight;
      },

      isLoggedIn: () => {
        return Boolean(get().isAuthenticated && get().user);
      },

      hasRole: (expectedRole: Role | string) => {
        const currentUser = get().user;
        if (!currentUser) return false;

        // Extract list of assigned roles from UserSummaryDto roles array or fallback single role
        const userRoles: string[] = Array.isArray(currentUser.roles) && currentUser.roles.length > 0
          ? currentUser.roles
          : currentUser.role
          ? [currentUser.role]
          : [];

        if (userRoles.length === 0) return false;

        const normalizedRoles = userRoles.map((r) => r.replace(/^ROLE_/, '').toUpperCase());
        const normalizedTarget = expectedRole.replace(/^ROLE_/, '').toUpperCase();

        // ADMIN has super-user access to all views
        if (normalizedRoles.includes('ADMIN')) {
          return true;
        }

        // Teachers also have student permissions to participate in exams
        if (normalizedTarget === 'STUDENT' && normalizedRoles.includes('TEACHER')) {
          return true;
        }

        return normalizedRoles.includes(normalizedTarget);
      },
    }),
    {
      name: 'quicktest_auth_store',
      storage: createJSONStorage(() => (typeof window !== 'undefined' ? localStorage : {
        getItem: () => null,
        setItem: () => {},
        removeItem: () => {},
      })),
      partialize: (state) => ({
        user: state.user,
        activeRole: state.activeRole,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
);
