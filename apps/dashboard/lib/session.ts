/**
 * The login session in the browser (F02).
 *
 * - The access token (15 minutes) lives only in memory, never in localStorage.
 * - The refresh token is an httpOnly cookie that only /api/auth/* can read; a new access
 *   token comes from POST /api/auth/refresh (after a page reload or when it expired).
 */

type Listener = (accessToken: string | null) => void;

let accessToken: string | null = null;
let refreshing: Promise<string | null> | null = null;
const listeners = new Set<Listener>();

export function getAccessToken(): string | null {
  return accessToken;
}

export function setAccessToken(token: string | null) {
  accessToken = token;
  listeners.forEach((listener) => listener(token));
}

/** Called with the new token whenever it changes (null = logged out). */
export function onAccessTokenChange(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Ask our server for a new access token using the refresh cookie.
 * Several calls at the same time share one request (the backend replaces the refresh
 * token on every use, so two parallel refreshes would log the user out).
 */
export function refreshAccessToken(): Promise<string | null> {
  if (!refreshing) {
    refreshing = (async () => {
      try {
        const response = await fetch("/api/auth/refresh", {
          method: "POST",
          credentials: "same-origin",
        });
        if (response.ok) {
          const { access } = (await response.json()) as { access: string };
          setAccessToken(access);
          return access;
        }
        if (response.status === 401) setAccessToken(null);
        return null;
      } catch {
        return null;
      } finally {
        refreshing = null;
      }
    })();
  }
  return refreshing;
}

/**
 * fetch for backend calls: adds "Authorization: Bearer <access token>"; if the backend
 * answers 401 (token expired), gets a new token once and repeats the call.
 */
export async function authFetch(request: Request): Promise<Response> {
  const retry = request.clone();
  const response = await fetch(withToken(request, accessToken));
  if (response.status !== 401) return response;

  const token = await refreshAccessToken();
  if (!token) return response;
  return fetch(withToken(retry, token));
}

function withToken(request: Request, token: string | null): Request {
  if (!token) return request;
  const headers = new Headers(request.headers);
  headers.set("Authorization", `Bearer ${token}`);
  return new Request(request, { headers });
}
