import axios, { AxiosInstance, AxiosResponse, AxiosError, InternalAxiosRequestConfig } from 'axios';
import i18n from '@/lib/i18n/config';
import {
  DEFAULT_LANGUAGE,
  LANGUAGE_ACTIVE_STORAGE_KEY,
  LANGUAGE_MANUAL_STORAGE_KEY,
  LANGUAGE_MODE_STORAGE_KEY,
  normalizeLocaleCode,
} from '@/lib/i18n/languages';

/**
 * Determine the appropriate API base URL:
 * - On the client (browser): use NEXT_PUBLIC_API_URL or relative '/api/v1' (resolved by Nginx)
 * - On the server (SSR in Node.js): use INTERNAL_API_URL or local loopback 'http://127.0.0.1:8000/api/v1'
 */
const isServer = typeof window === 'undefined';
const getBaseURL = (): string => {
  if (isServer) {
    return process.env.INTERNAL_API_URL ||
           process.env.BACKEND_API_URL?.replace('/api/:path*', '/api/v1') ||
           'http://nginx/api/v1';
  }
  return process.env.NEXT_PUBLIC_API_URL || '/api/v1';
};

const baseURL = getBaseURL();

export interface ApiErrorResponse {
  success?: boolean;
  message?: string;
  errors?: Record<string, string[]>;
}

export interface CacheEntry<T = any> {
  data: T;
  timestamp: number;
  ttl: number;
}

// In-memory cache map: key -> { data, timestamp, ttl }
const apiCache = new Map<string, CacheEntry>();

// In-flight request deduplication map: key -> Promise
const inFlightRequests = new Map<string, Promise<any>>();

/**
 * Get synchronously cached data for an endpoint if still valid.
 */
export function getCachedData<T = any>(url: string, params?: Record<string, any>): T | null {
  const key = buildCacheKey(url, params);
  const entry = apiCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.timestamp > entry.ttl) {
    apiCache.delete(key);
    return null;
  }
  return entry.data as T;
}

/**
 * Store data into the client-side API cache.
 */
function setCachedData<T = any>(url: string, data: T, ttlMs = 45000, params?: Record<string, any>): void {
  const key = buildCacheKey(url, params);
  apiCache.set(key, { data, timestamp: Date.now(), ttl: ttlMs });
}

/**
 * Invalidate cached endpoints by string prefix or RegExp.
 */
export function invalidateApiCache(urlPattern?: string | RegExp): void {
  if (!urlPattern) {
    apiCache.clear();
    return;
  }
  for (const key of apiCache.keys()) {
    if (typeof urlPattern === 'string' ? key.includes(urlPattern) : urlPattern.test(key)) {
      apiCache.delete(key);
    }
  }
}

export interface CurrentUser {
  id?: number;
  name: string;
  email: string;
  avatar?: string | null;
}

/**
 * Clear all API caches and active in-flight request promises.
 * Must be invoked on user logout, account switch, or 401 unauthenticated state.
 */
export function clearApiCache(): void {
  apiCache.clear();
  inFlightRequests.clear();
}

export async function logoutSession(redirect?: (path: string) => void): Promise<void> {
  try {
    await api.post('/auth/logout');
  } catch {
    // Best-effort revoke; always clear local credentials
  } finally {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('tuntas_token');
      localStorage.removeItem('tuntas_user');
      localStorage.removeItem(LANGUAGE_MODE_STORAGE_KEY);
      localStorage.removeItem(LANGUAGE_MANUAL_STORAGE_KEY);
      localStorage.removeItem(LANGUAGE_ACTIVE_STORAGE_KEY);
      try { sessionStorage.removeItem('tuntas_language_guest_changed'); } catch {}
      window.dispatchEvent(new CustomEvent('tuntas:auth-changed'));
    }
    clearApiCache();
    redirect?.('/login');
  }
}

/**
 * Retrieve current authentication scope hash to isolate cache entries between user accounts.
 */
function getAuthScope(): string {
  if (typeof window === 'undefined') return 'ssr';
  const token = localStorage.getItem('tuntas_token');
  return token ? token.slice(-12) : 'anon';
}

function buildCacheKey(url: string, params?: Record<string, any>): string {
  const scope = getAuthScope();
  const query = params && Object.keys(params).length > 0
    ? `?${new URLSearchParams(params as any).toString()}`
    : '';
  return `${scope}:${url}${query}`;
}

export const api: AxiosInstance = axios.create({
  baseURL,
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  },
  timeout: 15000,
});

api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const url = config.url || '';
  const isPublicAuthEndpoint =
    url.includes('/auth/login') ||
    url.includes('/auth/register') ||
    url.includes('/auth/forgot-password') ||
    url.includes('/auth/reset-password') ||
    url.includes('/health');

  if (typeof window !== 'undefined') {
    if (config.headers) {
      const activeLang =
        normalizeLocaleCode(localStorage.getItem(LANGUAGE_ACTIVE_STORAGE_KEY)) ||
        normalizeLocaleCode(document.documentElement.lang) ||
        DEFAULT_LANGUAGE;
      config.headers['Accept-Language'] = activeLang;
      if (!isPublicAuthEndpoint) {
        const token = localStorage.getItem('tuntas_token');
        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }
      }
    }
  }
  return config;
});

api.interceptors.response.use(
  (response: AxiosResponse) => {
    // Invalidate related caches on mutating operations (BUG-08)
    const method = response.config.method?.toLowerCase();
    const url = response.config.url || '';

    if (method && ['post', 'put', 'patch', 'delete'].includes(method)) {
      if (url.includes('/tasks') || url.includes('/subtasks')) {
        invalidateApiCache('/tasks');
        invalidateApiCache('/projects');
        invalidateApiCache('/dashboard');
        invalidateApiCache('/analytics');
        invalidateApiCache('/calendar');
        invalidateApiCache('/activity');
      } else if (url.includes('/notes')) {
        invalidateApiCache('/notes');
        invalidateApiCache('/projects');
        invalidateApiCache('/tasks');
        invalidateApiCache('/activity');
        invalidateApiCache('/dashboard');
        invalidateApiCache('/mentions');
      } else if (url.includes('/reports')) {
        invalidateApiCache('/reports');
        invalidateApiCache('/tasks');
        invalidateApiCache('/projects');
        invalidateApiCache('/activity');
        invalidateApiCache('/dashboard');
      } else if (url.includes('/members') || url.includes('/invitations')) {
        invalidateApiCache('/members');
        invalidateApiCache('/projects');
        invalidateApiCache('/roles');
        invalidateApiCache('/mentions');
        invalidateApiCache('/activity');
      } else if (url.includes('/roles')) {
        invalidateApiCache('/roles');
        invalidateApiCache('/projects');
        invalidateApiCache('/members');
        invalidateApiCache('/mentions');
        invalidateApiCache('/activity');
      } else if (url.includes('/mentions')) {
        invalidateApiCache('/mentions');
        invalidateApiCache('/notifications');
      } else if (url.includes('/habits')) {
        invalidateApiCache('/habits');
        invalidateApiCache('/dashboard');
        invalidateApiCache('/analytics');
        invalidateApiCache('/calendar');
        invalidateApiCache('/activity');
      } else if (url.includes('/projects')) {
        invalidateApiCache('/projects');
        invalidateApiCache('/tasks');
        invalidateApiCache('/dashboard');
        invalidateApiCache('/analytics');
        invalidateApiCache('/calendar');
        invalidateApiCache('/activity');
      } else if (url.includes('/goals') || url.includes('/milestones')) {
        invalidateApiCache('/goals');
        invalidateApiCache('/milestones');
        invalidateApiCache('/dashboard');
        invalidateApiCache('/analytics');
        invalidateApiCache('/activity');
      } else if (
        url.includes('/courses') ||
        url.includes('/modules') ||
        url.includes('/lessons') ||
        url.includes('/learning-sessions')
      ) {
        invalidateApiCache('/courses');
        invalidateApiCache('/modules');
        invalidateApiCache('/lessons');
        invalidateApiCache('/learning-sessions');
        invalidateApiCache('/learning-analytics');
        invalidateApiCache('/analytics');
        invalidateApiCache('/dashboard');
        invalidateApiCache('/calendar');
        invalidateApiCache('/activity');
      } else if (
        url.includes('/exam') ||
        url.includes('/question-bank') ||
        url.includes('/examinations')
      ) {
        invalidateApiCache('/examinations');
        invalidateApiCache('/exam-blueprints');
        invalidateApiCache('/exam-attempts');
        invalidateApiCache('/exam-grading');
        invalidateApiCache('/question-banks');
        invalidateApiCache('/learning-analytics');
        invalidateApiCache('/analytics');
        invalidateApiCache('/dashboard');
        invalidateApiCache('/calendar');
        invalidateApiCache('/activity');
      } else if (url.includes('/notifications')) {
        invalidateApiCache('/notifications');
        invalidateApiCache('/dashboard');
      } else if (url.includes('/categories') || url.includes('/tags')) {
        invalidateApiCache('/categories');
        invalidateApiCache('/tags');
        invalidateApiCache('/tasks');
        invalidateApiCache('/projects');
        invalidateApiCache('/goals');
        invalidateApiCache('/courses');
        invalidateApiCache('/examinations');
        invalidateApiCache('/dashboard');
      } else if (url.includes('/settings') || url.includes('/profile')) {
        invalidateApiCache('/settings');
        invalidateApiCache('/auth/me');
        invalidateApiCache('/dashboard');
      } else if (url.includes('/auth')) {
        clearApiCache();
      }
    }

    return response;
  },
  (error: AxiosError<ApiErrorResponse>) => {
    if (typeof window !== 'undefined' && error.response?.status === 401) {
      localStorage.removeItem('tuntas_token');
      localStorage.removeItem('tuntas_user');
      clearApiCache();
      const pathname = window.location.pathname;
      const isAuthPage =
        pathname.startsWith('/login') ||
        pathname.startsWith('/register') ||
        pathname.startsWith('/forgot-password') ||
        pathname.startsWith('/reset-password') ||
        pathname.startsWith('/invite');
      if (!isAuthPage) {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

// Intercept api.get to implement in-flight deduplication and cache population
const rawGet = api.get.bind(api);
(api as any).get = function <T = any, R = AxiosResponse<T>>(
  url: string,
  config?: any
): Promise<R> {
  const cacheKey = buildCacheKey(url, config?.params);

  // If identical request is already currently in flight, reuse the active promise
  if (inFlightRequests.has(cacheKey)) {
    return inFlightRequests.get(cacheKey) as Promise<R>;
  }

  const promise = (rawGet as any)(url, config)
    .then((res: any) => {
      // Auto cache successful GET response data for 45 seconds
      if (res?.data && res.data.success !== false) {
        setCachedData(url, res.data.data ?? res.data, 45000, config?.params);
      }
      return res;
    })
    .finally(() => {
      inFlightRequests.delete(cacheKey);
    });

  inFlightRequests.set(cacheKey, promise);
  return promise as Promise<R>;
};

const SERVER_MESSAGE_KEY_MAP: Record<string, string> = {
  'this email is not registered yet. please create an account first.': 'serverMessages.emailNotRegistered',
  'the password you entered is incorrect. please try again.': 'serverMessages.wrongPassword',
  'settings saved successfully.': 'serverMessages.settingsSaved',
};

export function localizeServerMessage(message: string): string {
  if (!message) return message;
  const key = SERVER_MESSAGE_KEY_MAP[message.trim().toLowerCase()];
  if (key && i18n.isInitialized) {
    const translated = i18n.t(key);
    if (translated && translated !== key) {
      return translated;
    }
  }
  return message;
}

/**
 * Extract a human-readable error message from an API error response.
 */
export function extractApiErrorMessage(err: unknown, fallback?: string): string {
  const defaultFallback = fallback || (i18n.isInitialized ? i18n.t('common.unexpectedError') : 'An unexpected error occurred.');
  if (!err) return defaultFallback;
  const axiosErr = err as AxiosError<ApiErrorResponse>;

  if (axiosErr.response?.data?.errors) {
    const errMap = axiosErr.response.data.errors;
    const firstKey = Object.keys(errMap)[0];
    if (firstKey && errMap[firstKey]?.[0]) {
      return localizeServerMessage(errMap[firstKey][0]);
    }
  }

  if (axiosErr.response?.data?.message) {
    return localizeServerMessage(axiosErr.response.data.message);
  }

  if (axiosErr.message === 'Network Error') {
    return i18n.isInitialized
      ? i18n.t('common.networkError')
      : 'Unable to connect to the server. Please check your network connection.';
  }

  if (axiosErr.code === 'ECONNABORTED') {
    return i18n.isInitialized
      ? i18n.t('common.timeoutError')
      : 'The server request timed out. Please try again.';
  }

  if (axiosErr.response?.status === 403) {
    return i18n.isInitialized
      ? i18n.t('common.forbiddenError')
      : 'You do not have permission to perform this action.';
  }

  if (axiosErr.response?.status === 404) {
    return i18n.isInitialized
      ? i18n.t('common.notFoundError')
      : 'The requested resource was not found.';
  }

  if (axiosErr.response?.status === 429) {
    return i18n.isInitialized
      ? i18n.t('common.rateLimitError')
      : 'Too many requests. Please wait a moment and try again.';
  }

  if (axiosErr.response && axiosErr.response.status >= 500) {
    return i18n.isInitialized
      ? i18n.t('common.serverError')
      : 'The server encountered an internal error. Please try again later.';
  }

  return axiosErr.message || defaultFallback;
}

/**
 * Extract field-specific validation errors from an AxiosError.
 */
export function getApiValidationErrors(err: unknown): Record<string, string[]> | null {
  const axiosErr = err as AxiosError<ApiErrorResponse>;
  return axiosErr.response?.data?.errors || null;
}

export default api;
