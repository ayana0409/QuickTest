import { apiClient } from '@/lib/axios';
import type { ApiResponse, LoginResponse } from '@/types/auth';

const GOOGLE_GSI_SCRIPT_SRC = 'https://accounts.google.com/gsi/client';

interface GoogleTokenResponse {
  access_token?: string;
  error?: string;
  error_description?: string;
}

interface GoogleTokenClient {
  requestAccessToken: (overrideConfig?: { prompt?: string }) => void;
}

interface GoogleGsiWindow extends Window {
  google?: {
    accounts?: {
      oauth2?: {
        initTokenClient: (config: {
          client_id: string;
          scope: string;
          prompt?: string;
          callback: (response: GoogleTokenResponse) => void;
          error_callback?: (error: { type?: string; message?: string }) => void;
        }) => GoogleTokenClient;
      };
    };
  };
}

let gsiScriptPromise: Promise<void> | null = null;

/**
 * Retrieve Google OAuth2 Client ID strictly from environment variables.
 */
export function getGoogleClientId(): string {
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
  if (!clientId || !clientId.trim()) {
    throw new Error('Missing NEXT_PUBLIC_GOOGLE_CLIENT_ID configuration');
  }
  return clientId.trim();
}

/**
 * Lazy-load Google Identity Services client script once.
 */
function loadGoogleGsiScript(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Google sign-in is only available in the browser'));
  }

  const gsiWindow = window as GoogleGsiWindow;
  if (gsiWindow.google?.accounts?.oauth2) {
    return Promise.resolve();
  }

  if (gsiScriptPromise) {
    return gsiScriptPromise;
  }

  gsiScriptPromise = new Promise<void>((resolve, reject) => {
    const existingScript = document.querySelector<HTMLScriptElement>(
      `script[src="${GOOGLE_GSI_SCRIPT_SRC}"]`
    );

    if (existingScript) {
      existingScript.addEventListener('load', () => resolve(), { once: true });
      existingScript.addEventListener('error', () => {
        gsiScriptPromise = null;
        reject(new Error('Failed to load Google Identity Services'));
      }, { once: true });
      return;
    }

    const script = document.createElement('script');
    script.src = GOOGLE_GSI_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      gsiScriptPromise = null;
      reject(new Error('Failed to load Google Identity Services'));
    };
    document.head.appendChild(script);
  });

  return gsiScriptPromise;
}

export class GoogleSignInCancelledError extends Error {
  constructor() {
    super('Google sign-in cancelled by user');
    this.name = 'GoogleSignInCancelledError';
  }
}

/**
 * Request a Google OAuth2 access token via Google Identity Services popup
 * without requiring a Google Client Secret.
 */
export async function requestGoogleAccessToken(): Promise<string> {
  const clientId = getGoogleClientId();
  await loadGoogleGsiScript();

  const gsiWindow = window as GoogleGsiWindow;
  const oauth2 = gsiWindow.google?.accounts?.oauth2;
  if (!oauth2) {
    throw new Error('Google Identity Services is unavailable');
  }

  return new Promise<string>((resolve, reject) => {
    const tokenClient = oauth2.initTokenClient({
      client_id: clientId,
      scope: 'openid email profile',
      prompt: 'select_account',
      callback: (response: GoogleTokenResponse) => {
        if (response.error === 'access_denied') {
          reject(new GoogleSignInCancelledError());
          return;
        }
        if (response.error || !response.access_token) {
          reject(new Error(response.error_description || response.error || 'Google sign-in failed'));
          return;
        }
        resolve(response.access_token);
      },
      error_callback: (err) => {
        if (err?.type === 'popup_closed') {
          reject(new GoogleSignInCancelledError());
          return;
        }
        reject(new Error(err?.message || 'Google sign-in popup error'));
      },
    });

    tokenClient.requestAccessToken({ prompt: 'select_account' });
  });
}

/**
 * Exchange a Google token for QuickTest JWT credentials via POST /api/auth/google.
 */
export async function authenticateGoogleToken(token: string): Promise<LoginResponse> {
  const response = await apiClient.post<ApiResponse<LoginResponse>>(
    '/auth/google',
    { token: token.trim() },
    {
      showErrorToast: false,
      successMessage: 'Đăng nhập thành công!',
    }
  );

  if (!response.data?.data) {
    throw new Error('Google sign-in failed');
  }

  return response.data.data;
}

/**
 * Complete Google sign-in flow in one step (popup + backend verification).
 */
export async function signInWithGoogle(): Promise<LoginResponse> {
  const googleToken = await requestGoogleAccessToken();
  return authenticateGoogleToken(googleToken);
}
