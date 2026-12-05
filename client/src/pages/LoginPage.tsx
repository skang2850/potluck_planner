import { useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router";
import { useAuth } from "../auth/context";
import { authErrorMessage } from "../auth/errors";
import { GoogleButton } from "../auth/GoogleButton";
import { Button } from "../components/Button";
import { CenteredPage } from "../components/CenteredPage";
import { ErrorText } from "../components/ErrorText";
import { Field } from "../components/Field";
import { PasswordField } from "../components/PasswordField";

export function LoginPage() {
  const { firebaseUser, signIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  // The page to go to afterwards, e.g. an invite link.
  const from = (location.state as { from?: string } | null)?.from ?? "/";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Already logged in, or just finished Google sign-in: skip the form.
  if (firebaseUser && !submitting) return <Navigate to={from} replace />;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await signIn(email, password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(authErrorMessage(err));
      setSubmitting(false);
    }
  }

  return (
    <CenteredPage>
      <form className="stack auth-form" onSubmit={handleSubmit}>
        <Field
          label="Email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          autoComplete="email"
        />
        <PasswordField
          label="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          autoComplete="current-password"
        />
        <ErrorText>{error}</ErrorText>
        <Button type="submit" disabled={submitting}>
          {submitting ? "Logging in…" : "Log in"}
        </Button>
        <p className="or-divider">Or</p>
        <GoogleButton />
      </form>
      <p className="muted auth-switch">
        No account yet?{" "}
        <Link to="/signup" state={{ from }}>
          Sign up
        </Link>
      </p>
    </CenteredPage>
  );
}
