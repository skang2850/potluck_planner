// Firebase client setup. The config comes from client/.env.local (see .env.example).
// These values identify the Firebase project; they are not secrets, but keep them
// in env vars so each teammate (and the deploy workflow) can supply them.
import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { setAuthHeadersProvider } from "./dietary/api";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

if (!firebaseConfig.apiKey) {
  console.error(
    "Missing VITE_FIREBASE_* env vars. Copy client/.env.example to client/.env.local.",
  );
}

export const auth = getAuth(initializeApp(firebaseConfig));

setAuthHeadersProvider(async (): Promise<Record<string, string>> => {
  const user = auth.currentUser;
  if (user) return { Authorization: `Bearer ${await user.getIdToken()}` };

  // Signed out in local dev → act as a seed user (needs DEV_AUTH_BYPASS=true on the server)
  const devUid = import.meta.env.DEV ? import.meta.env.VITE_DEV_UID : undefined;
  return devUid ? { "X-Dev-Uid": devUid } : {};
});
