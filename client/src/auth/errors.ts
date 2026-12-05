import { FirebaseError } from "firebase/app";

// Turns Firebase error codes into messages a user can act on.
export function authErrorMessage(err: unknown): string {
  if (!(err instanceof FirebaseError))
    return "Something went wrong. Please try again.";
  switch (err.code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Incorrect email or password.";
    case "auth/email-already-in-use":
      return "An account with this email already exists.";
    case "auth/invalid-email":
      return "Please enter a valid email address.";
    case "auth/weak-password":
      return "Password must be at least 6 characters.";
    case "auth/too-many-requests":
      return "Too many attempts. Please wait a moment and try again.";
    case "auth/popup-closed-by-user":
    case "auth/cancelled-popup-request":
      return "Google sign-in was cancelled.";
    case "auth/popup-blocked":
      return "Your browser blocked the Google window. Allow pop-ups and try again.";
    case "auth/operation-not-allowed":
      return "This sign-in method isn't turned on in the Firebase console.";
    case "auth/unauthorized-domain":
      return "This site isn't on Firebase's list of authorized domains.";
    case "auth/network-request-failed":
      return "Can't reach the sign-in service. Check your connection.";
    default:
      return err.message;
  }
}
