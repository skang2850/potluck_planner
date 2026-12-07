// Firebase client setup.
// This config identifies the Firebase project and is public by design: it ships in the
// JS bundle either way. Access is protected by Firebase Auth's authorized domains and by
// the server verifying ID tokens, not by hiding these values.
// Source: Firebase console → Project settings → General → Your apps → Web app → Config.
import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { setAuthHeadersProvider } from "./dietary/api";

const firebaseConfig = {
  apiKey: "AIzaSyDVrSgazcW4IyVy_qw77-Jd3nJfdwowwzc",
  authDomain: "potluck-planner-c8be0.firebaseapp.com",
  projectId: "potluck-planner-c8be0",
  storageBucket: "potluck-planner-c8be0.firebasestorage.app",
  messagingSenderId: "857221350005",
  appId: "1:857221350005:web:a8c9ef7fb516424aa32e3c",
  measurementId: "G-P785JE8N4M",
};

export const auth = getAuth(initializeApp(firebaseConfig));

setAuthHeadersProvider(async (): Promise<Record<string, string>> => {
  const user = auth.currentUser;
  if (user) return { Authorization: `Bearer ${await user.getIdToken()}` };

  // Signed out in local dev → act as a seed user (needs DEV_AUTH_BYPASS=true on the server)
  const devUid = import.meta.env.DEV ? import.meta.env.VITE_DEV_UID : undefined;
  return devUid ? { "X-Dev-Uid": devUid } : {};
});
