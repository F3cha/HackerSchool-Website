import type { User } from "../api/types";

/**
 * The saved login, the single source of truth for the token: requests read it from here every time,
 * so the token they send can never drift from the logged-in user the page shows.
 * The backend has no refresh tokens: once the token expires (2 hours) the user logs in again.
 */
export type Session = { token: string; expiresAt: number; user: User };

export const SESSION_KEY = "hs-session";

/** The saved session, or null when there is none or it has expired. */
export function readSession(): Session | null {
  try {
    const session = JSON.parse(localStorage.getItem(SESSION_KEY) ?? "null") as Session | null;
    return session && typeof session.token === "string" && session.expiresAt > Date.now() ? session : null;
  } catch {
    return null;
  }
}

export function writeSession(session: Session | null) {
  try {
    if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    else localStorage.removeItem(SESSION_KEY);
  } catch {
    // Storage blocked (private mode): logging in won't stick
  }
}
