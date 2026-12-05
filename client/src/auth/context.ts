import { createContext, useContext } from "react";
import type { User as FirebaseUser } from "firebase/auth";

export type AuthContextValue = {
  firebaseUser: FirebaseUser | null; // null = logged out
  loading: boolean; // true until Firebase reports the initial login state
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>; // also creates the account the first time
  signOut: () => Promise<void>;
};

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth() must be used inside <AuthProvider>");
  return ctx;
}
