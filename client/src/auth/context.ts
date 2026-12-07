import { createContext, useContext } from "react";
import type { User as FirebaseUser } from "firebase/auth";

export type AuthContextValue = {
  firebaseUser: FirebaseUser | null; // null = logged out
  loading: boolean; // true until Firebase reports the initial login state
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>; // also creates the account the first time
  // True right after an account is created (email sign-up, or a first Google
  // sign-in). <Layout> sees it, clears it, and opens the allergy survey.
  newAccount: boolean;
  clearNewAccount: () => void;
  signOut: () => Promise<void>;
};

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth() must be used inside <AuthProvider>");
  return ctx;
}
