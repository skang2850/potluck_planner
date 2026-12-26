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

export function SignupPage() {
  const { firebaseUser, signUp } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? "/";

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // While submitting, firebaseUser becomes non-null before the name is saved,
  // so only redirect here when the user is already fully logged in.
  if (firebaseUser && !submitting) return <Navigate to={from} replace />;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await signUp(name.trim(), email, password);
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
          label="Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          autoComplete="name"
        />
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
          minLength={6}
          autoComplete="new-password"
        />
        <ErrorText>{error}</ErrorText>
        <Button type="submit" disabled={submitting}>
          {submitting ? "Creating account…" : "Sign up"}
        </Button>
        <p className="or-divider">Or</p>
        <GoogleButton />
      </form>
      <p className="muted auth-switch">
        Already have an account?{" "}
        <Link to="/login" state={{ from }}>
          Log in
        </Link>
      </p>
    </CenteredPage>
  );
}
