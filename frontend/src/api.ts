import type { Page, Session, User } from './types';

const BASE = (import.meta.env?.VITE_API_BASE_URL || '/api/v1').replace(/\/$/, '');
const REFRESH_KEY = 'jobsmatch.refresh';
let accessToken: string | null = null;
let expiresAt = 0;
let refreshPromise: Promise<Session> | null = null;
let currentUser: User | null = null;
const listeners = new Set<(user: User | null) => void>();

function storedRefresh(): string | null {
  try {
    return sessionStorage.getItem(REFRESH_KEY);
  } catch {
    return null;
  }
}
function emit() {
  listeners.forEach((fn) => fn(currentUser));
}
export function subscribeAuth(fn: (u: User | null) => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
export function getUser() {
  return currentUser;
}
export function clearSession() {
  accessToken = null;
  expiresAt = 0;
  currentUser = null;
  inMemoryRefresh = null;
  try {
    sessionStorage.removeItem(REFRESH_KEY);
  } catch {
    /* private storage unavailable */
  }
  emit();
}
export function setSession(session: Session) {
  accessToken = session.tokens.accessToken;
  expiresAt = Date.now() + session.tokens.expiresIn * 1000;
  currentUser = session.user;
  try {
    sessionStorage.setItem(REFRESH_KEY, session.tokens.refreshToken);
  } catch {
    /* session stays in memory */
  }
  inMemoryRefresh = session.tokens.refreshToken;
  emit();
}
let inMemoryRefresh: string | null = null;

export class ApiError extends Error {
  status: number;
  code: string;
  details: Record<string, unknown> | undefined;
  constructor(
    message: string,
    status = 0,
    code = 'NETWORK_ERROR',
    details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function raw<T>(path: string, options: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${BASE}${path}`, {
      ...options,
      headers: { 'Content-Type': 'application/json', ...options.headers },
    });
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e;
    throw new ApiError(
      'Не удалось связаться с сервером. Проверьте соединение и попробуйте ещё раз.',
    );
  }
  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const message = Array.isArray(data?.message) ? data.message.join('. ') : data?.message;
    throw new ApiError(
      message ||
        (response.status >= 500
          ? 'Сервис временно недоступен. Попробуйте позже.'
          : 'Не удалось выполнить запрос.'),
      response.status,
      data?.code,
      data?.details,
    );
  }
  if (data === null)
    throw new ApiError(
      'Сервер вернул некорректный ответ. Попробуйте ещё раз.',
      response.status,
      'INVALID_RESPONSE',
    );
  return data as T;
}

export function refreshSession(): Promise<Session> {
  if (refreshPromise) return refreshPromise;
  const token = inMemoryRefresh || storedRefresh();
  if (!token) return Promise.reject(new ApiError('Войдите в аккаунт.', 401, 'UNAUTHENTICATED'));
  refreshPromise = raw<Session>('/auth/refresh', {
    method: 'POST',
    body: JSON.stringify({ refreshToken: token }),
  })
    .then((session) => {
      setSession(session);
      return session;
    })
    .catch((e) => {
      if (e instanceof ApiError && [401, 403].includes(e.status)) {
        inMemoryRefresh = null;
        clearSession();
      }
      throw e;
    })
    .finally(() => {
      refreshPromise = null;
    });
  return refreshPromise;
}

export async function api<T>(
  path: string,
  options: RequestInit & { public?: boolean } = {},
): Promise<T> {
  const { public: isPublic, ...request } = options;
  // Optional-auth endpoints silently ignore expired JWTs. Refresh BEFORE sending those requests.
  if (
    !isPublic &&
    (inMemoryRefresh || storedRefresh()) &&
    (!accessToken || Date.now() >= expiresAt - 30000)
  )
    await refreshSession();
  const send = () =>
    raw<T>(path, {
      ...request,
      headers: {
        ...(accessToken && !isPublic ? { Authorization: `Bearer ${accessToken}` } : {}),
        ...request.headers,
      },
    });
  try {
    return await send();
  } catch (e) {
    if (
      !isPublic &&
      e instanceof ApiError &&
      e.status === 401 &&
      (inMemoryRefresh || storedRefresh())
    ) {
      await refreshSession();
      return send();
    }
    throw e;
  }
}
export const post = <T>(path: string, body?: unknown) =>
  api<T>(path, { method: 'POST', ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
export const patch = <T>(path: string, body: unknown) =>
  api<T>(path, { method: 'PATCH', body: JSON.stringify(body) });
export function query(values: Record<string, unknown>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values))
    if (value !== '' && value !== undefined && value !== null && value !== false)
      params.set(key, String(value));
  return params.size ? `?${params.toString()}` : '';
}
export async function allPages<T>(
  path: string,
  values: Record<string, unknown> = {},
  signal?: AbortSignal,
): Promise<T[]> {
  const first = await api<Page<T>>(path + query({ ...values, page: 1, limit: 100 }), { signal });
  const items = [...first.items];
  for (let page = 2; page <= first.meta.pages; page++) {
    const more = await api<Page<T>>(path + query({ ...values, page, limit: 100 }), { signal });
    items.push(...more.items);
  }
  return items;
}
export async function restoreSession() {
  if (storedRefresh() || inMemoryRefresh) await refreshSession();
}
export async function logout() {
  const token = inMemoryRefresh || storedRefresh();
  try {
    if (token)
      await api('/auth/logout', {
        method: 'POST',
        body: JSON.stringify({ refreshToken: token }),
        public: true,
      });
  } finally {
    inMemoryRefresh = null;
    clearSession();
  }
}
export async function reloadUser() {
  currentUser = await api<User>('/auth/me');
  emit();
  return currentUser;
}
