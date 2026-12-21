import { apiClient } from '@/lib/axios';
import type { ApiResponse, LoginResponse } from '@/types/auth';

/**
 * Get QuickBite Identity Service base URL strictly from environment variables.
 * Throws an explicit error if the required variable is missing.
 */
export function getQuickBiteIdentityUrl(): string {
  const url = process.env.NEXT_PUBLIC_QUICKBITE_IDENTITY_URL;
  if (!url || !url.trim()) {
    throw new Error('Thiếu cấu hình biến môi trường: NEXT_PUBLIC_QUICKBITE_IDENTITY_URL chưa được thiết lập');
  }
  return url.trim();
}

/**
 * Get QuickBite OAuth2 Client ID strictly from environment variables.
 * Throws an explicit error if the required variable is missing.
 */
export function getQuickBiteClientId(): string {
  const clientId = process.env.NEXT_PUBLIC_QUICKBITE_CLIENT_ID;
  if (!clientId || !clientId.trim()) {
    throw new Error('Thiếu cấu hình biến môi trường: NEXT_PUBLIC_QUICKBITE_CLIENT_ID chưa được thiết lập');
  }
  return clientId.trim();
}

/**
 * Get QuickBite OAuth2 Scope strictly from environment variables.
 * Throws an explicit error if the required variable is missing.
 */
export function getQuickBiteScope(): string {
  const scope = process.env.NEXT_PUBLIC_QUICKBITE_SCOPE;
  if (!scope || !scope.trim()) {
    throw new Error('Thiếu cấu hình biến môi trường: NEXT_PUBLIC_QUICKBITE_SCOPE chưa được thiết lập');
  }
  return scope.trim();
}

/**
 * Exchange a QuickBite SSO access token for QuickTest JWT credentials.
 */
export async function authenticateQuickBiteToken(accessToken: string): Promise<LoginResponse> {
  const response = await apiClient.post<ApiResponse<LoginResponse>>(
    '/auth/sso/quickbite',
    { accessToken: accessToken.trim() },
    {
      showErrorToast: false,
      successMessage: 'Đăng nhập thành công!',
    }
  );

  if (!response.data?.data) {
    throw new Error('Đăng nhập không thành công. Vui lòng thử lại!');
  }

  return response.data.data;
}

/**
 * Direct login via QuickBite Identity Service credentials.
 */
export async function loginWithQuickBiteCredentials(
  username: string,
  password: string
): Promise<LoginResponse> {
  const response = await apiClient.post<ApiResponse<LoginResponse>>(
    '/auth/sso/quickbite/login',
    {
      username: username.trim(),
      password,
    },
    {
      showErrorToast: false,
      successMessage: 'Đăng nhập thành công!',
    }
  );

  if (!response.data?.data) {
    throw new Error('Đăng nhập thất bại. Vui lòng kiểm tra lại thông tin!');
  }

  return response.data.data;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function generateCryptoRandomString(byteLength: number = 32): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return toBase64Url(bytes);
}

async function generatePkceChallenge(codeVerifier: string): Promise<string> {
  const data = new TextEncoder().encode(codeVerifier);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return toBase64Url(new Uint8Array(digest));
}

/**
 * Exchange an OAuth2 Authorization Code from QuickBite Identity Service for QuickTest credentials.
 */
export async function authenticateQuickBiteCode(
  code: string,
  redirectUri: string,
  codeVerifier?: string | null
): Promise<LoginResponse> {
  const payload: { code: string; redirectUri: string; codeVerifier?: string } = {
    code: code.trim(),
    redirectUri: redirectUri.trim(),
  };
  if (codeVerifier && codeVerifier.trim()) {
    payload.codeVerifier = codeVerifier.trim();
  }

  const response = await apiClient.post<ApiResponse<LoginResponse>>(
    '/auth/sso/quickbite/code',
    payload,
    {
      showErrorToast: false,
      successMessage: 'Đăng nhập thành công!',
    }
  );

  if (!response.data?.data) {
    throw new Error('Đăng nhập không thành công. Vui lòng thử lại!');
  }

  return response.data.data;
}

/**
 * Redirect browser directly to QuickBite Identity Service authorization endpoint with PKCE & cryptographic state.
 * If user has an existing session at Identity Service, it will auto-redirect back seamlessly.
 */
export async function redirectToQuickBiteLogin(callbackUrl?: string | null): Promise<void> {
  const identityUrl = getQuickBiteIdentityUrl().replace(/\/+$/, '');
  const clientId = getQuickBiteClientId();
  const scope = getQuickBiteScope();
  const redirectUri = `${window.location.origin}/signin-oidc`;

  if (callbackUrl) {
    sessionStorage.setItem('quickbite_sso_callback', callbackUrl);
  } else {
    sessionStorage.removeItem('quickbite_sso_callback');
  }

  const state = generateCryptoRandomString(24);
  sessionStorage.setItem('quickbite_sso_state', state);

  let pkceParams = '';
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const codeVerifier = generateCryptoRandomString(32);
    const codeChallenge = await generatePkceChallenge(codeVerifier);
    sessionStorage.setItem('quickbite_sso_code_verifier', codeVerifier);
    pkceParams = `&code_challenge=${encodeURIComponent(codeChallenge)}&code_challenge_method=S256`;
  } else {
    sessionStorage.removeItem('quickbite_sso_code_verifier');
  }

  const authUrl = `${identityUrl}/connect/authorize?client_id=${encodeURIComponent(
    clientId
  )}&response_type=code&scope=${encodeURIComponent(
    scope
  )}&redirect_uri=${encodeURIComponent(
    redirectUri
  )}&response_mode=query&state=${encodeURIComponent(state)}${pkceParams}`;

  // Redirect directly to external QuickBite Identity Service
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.href = authUrl;
}

