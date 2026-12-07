import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  getAdditionalUserInfo,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  updateProfile,
  type User as FirebaseUser,
} from "firebase/auth";
import { auth } from "../firebase";
import { AuthContext, type AuthContextValue } from "./context";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [newAccount, setNewAccount] = useState(false);

  // Firebase remembers the login across page reloads; this fires once with the
  // restored user (or null), then again whenever the user logs in or out.
  useEffect(() => {
    return onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setLoading(false);
    });
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      firebaseUser,
      loading,
      signIn: async (email, password) => {
        await signInWithEmailAndPassword(auth, email, password);
      },
      signUp: async (name, email, password) => {
        const { user } = await createUserWithEmailAndPassword(
          auth,
          email,
          password,
        );
        await updateProfile(user, { displayName: name });
        // Force a fresh token so it carries the new name. The server creates the
        // users row on the first API call and takes `name` from the token.
        await user.getIdToken(true);
        setNewAccount(true);
      },
      signInWithGoogle: async () => {
        const result = await signInWithPopup(auth, new GoogleAuthProvider());
        if (getAdditionalUserInfo(result)?.isNewUser) setNewAccount(true);
      },
      signOut: () => firebaseSignOut(auth),
      newAccount,
      clearNewAccount: () => setNewAccount(false),
    }),
    [firebaseUser, loading, newAccount],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}
