import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { apiGet, apiPost, setUnauthorizedHandler } from "../api/client";
import type { AuthResponse, User } from "../api/types";
import { AuthContext, type RegisterInput } from "./context";
import { readSession, SESSION_KEY, writeSession, type Session } from "./session";

export default function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(readSession);
  // True when the login ended on its own (token expired or refused), so the login page can say why
  const [expired, setExpired] = useState(false);

  // Storage first, then state: requests read the token from storage (session.ts)
  const apply = useCallback((next: Session | null) => {
    writeSession(next);
    setSession(next);
  }, []);

  const logout = useCallback(() => {
    setExpired(false);
    apply(null);
  }, [apply]);

  const expire = useCallback(() => {
    setExpired(true);
    apply(null);
  }, [apply]);

  const start = useCallback(
    (response: AuthResponse) => {
      setExpired(false);
      apply({ token: response.accessToken, expiresAt: Date.now() + response.expiresInSeconds * 1000, user: response.user });
      return response.user;
    },
    [apply],
  );

  // Any request whose token is refused (expired, or the user was deleted) ends the session
  useEffect(() => {
    setUnauthorizedHandler(expire);
    return () => setUnauthorizedHandler(null);
  }, [expire]);

  // Only for the same user: a response arriving after logging in as someone else is ignored
  const updateUser = useCallback(
    (user: User) => {
      const current = readSession();
      if (current && current.user.id === user.id) apply({ ...current, user });
    },
    [apply],
  );

  // On load, refresh the saved user (name may have changed). A 401 ends the session through the handler above.
  useEffect(() => {
    if (!readSession()) return;
    apiGet<User>("/api/auth/me")
      .then(updateUser)
      .catch(() => {
        // Backend unreachable: keep the saved session and try again on the next load
      });
  }, [updateUser]);

  // End the session the moment the token expires, instead of waiting for a request to fail
  useEffect(() => {
    if (!session) return;
    const timer = window.setTimeout(expire, session.expiresAt - Date.now());
    return () => window.clearTimeout(timer);
  }, [session, expire]);

  // Logging in or out in another tab does the same here
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === SESSION_KEY) setSession(readSession());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const value = useMemo(
    () => ({
      user: session?.user ?? null,
      expired,
      login: (email: string, password: string) => apiPost<AuthResponse>("/api/auth/login", { email, password }).then(start),
      register: (input: RegisterInput) => apiPost<AuthResponse>("/api/auth/register", input).then(start),
      setPassword: (token: string, password: string) => apiPost<AuthResponse>("/api/auth/set-password", { token, password }).then(start),
      updateUser,
      logout,
    }),
    [session, expired, start, updateUser, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
