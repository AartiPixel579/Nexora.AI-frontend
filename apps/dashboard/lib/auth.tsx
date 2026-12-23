"use client";

/**
 * Who is logged in (F02). Wrap the app in <AuthProvider>, then use useAuth() anywhere.
 *
 * Start: ask /api/auth/refresh for an access token (works if the refresh cookie is still
 * valid, e.g. after a page reload), then load the user with GET /v1/auth/me.
 */
import { useQueryClient } from "@tanstack/react-query";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { api, type Me } from "./api";
import { toApiError, unwrap } from "./errors";
import { getAccessToken, onAccessTokenChange, refreshAccessToken, setAccessToken } from "./session";

export type AuthStatus = "loading" | "anonymous" | "authenticated";

export type RegisterInput = {
  company_name: string;
  name: string;
  email: string;
  password: string;
};

type AuthContextValue = {
  status: AuthStatus;
  user: Me | null;
  login: (email: string, password: string) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  logout: () => Promise<void>;
  /** Choose a new password (current one needed); this login stays, the others end. */
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  /** After the profile changed the name. */
  updateUser: (me: Me) => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

/** POST to our own /api/auth/* routes and return the JSON, or throw an ApiError. */
async function postAuth(path: string, body?: unknown): Promise<{ access: string }> {
  const token = getAccessToken();
  const response = await fetch(path, {
    method: "POST",
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) throw toApiError(response.status, data);
  return data as { access: string };
}

async function loadMe(): Promise<Me> {
  return unwrap(await api.GET("/v1/auth/me"));
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [user, setUser] = useState<Me | null>(null);

  const becomeAnonymous = useCallback(() => {
    setUser(null);
    setStatus("anonymous");
    queryClient.clear(); // no data of the previous user stays in the cache
  }, [queryClient]);

  const startSession = useCallback(async (access: string) => {
    setAccessToken(access);
    const me = await loadMe();
    setUser(me);
    setStatus("authenticated");
  }, []);

  // On start: try the refresh cookie
  useEffect(() => {
    let active = true;
    (async () => {
      const access = await refreshAccessToken();
      if (!active) return;
      if (!access) return becomeAnonymous();
      try {
        const me = await loadMe();
        if (active) {
          setUser(me);
          setStatus("authenticated");
        }
      } catch {
        if (active) becomeAnonymous();
      }
    })();
    return () => {
      active = false;
    };
  }, [becomeAnonymous]);

  // Refresh failed somewhere (e.g. the session expired after 7 days): log out here too
  useEffect(
    () =>
      onAccessTokenChange((token) => {
        if (token === null) becomeAnonymous();
      }),
    [becomeAnonymous],
  );

  const login = useCallback(
    async (email: string, password: string) => {
      const { access } = await postAuth("/api/auth/login", { email, password });
      await startSession(access);
    },
    [startSession],
  );

  const register = useCallback(
    async (input: RegisterInput) => {
      const { access } = await postAuth("/api/auth/register", input);
      await startSession(access);
    },
    [startSession],
  );

  const logout = useCallback(async () => {
    const token = getAccessToken();
    await fetch("/api/auth/logout", {
      method: "POST",
      credentials: "same-origin",
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    }).catch(() => undefined);
    setAccessToken(null); // -> becomeAnonymous()
  }, []);

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      const { access } = await postAuth("/api/auth/change-password", {
        current_password: currentPassword,
        new_password: newPassword,
      });
      await startSession(access); // the new token; the user no longer must change it
    },
    [startSession],
  );

  const updateUser = useCallback((me: Me) => setUser(me), []);

  const value = useMemo(
    () => ({ status, user, login, register, logout, changePassword, updateUser }),
    [status, user, login, register, logout, changePassword, updateUser],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth() must be used inside <AuthProvider>");
  return value;
}
