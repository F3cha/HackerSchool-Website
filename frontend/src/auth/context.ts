import { createContext, useContext } from "react";
import type { User } from "../api/types";

export type RegisterInput = { name: string; email: string; password: string; phoneNumber: string | null };

export type AuthContextValue = {
  /** null when logged out */
  user: User | null;
  /** The last session ended on its own (expired or refused by the backend), not by logging out */
  expired: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (input: RegisterInput) => Promise<User>;
  /** From a reset or invite link; logs the user in */
  setPassword: (token: string, password: string) => Promise<User>;
  /** Replaces the saved user after the backend changed it (e.g. a new profile photo), keeping the session */
  updateUser: (user: User) => void;
  logout: () => void;
};

export const AuthContext = createContext<AuthContextValue | null>(null);

/** The logged-in user and the login/logout actions: `const { user, logout } = useAuth()` */
export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside <AuthProvider>");
  return value;
}
