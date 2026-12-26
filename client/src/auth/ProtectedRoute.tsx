import { Navigate, Outlet, useLocation } from "react-router";
import { useAuth } from "./context";

// Wrap routes that need login. Logged-out users are sent to /login,
// and come back to the page they wanted after logging in.
export function ProtectedRoute() {
  const { firebaseUser, loading } = useAuth();
  const location = useLocation();

  if (loading) return <p className="page muted">Loading…</p>;
  if (!firebaseUser)
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <Outlet />;
}
