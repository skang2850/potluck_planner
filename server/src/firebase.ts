import { initializeApp, cert } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT;
if (!serviceAccountJson) {
  throw new Error("FIREBASE_SERVICE_ACCOUNT environment variable is not set");
}

const app = initializeApp({
  credential: cert(JSON.parse(serviceAccountJson)),
});

export const auth = getAuth(app);
